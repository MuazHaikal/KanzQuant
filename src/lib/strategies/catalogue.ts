import { dataset, Invalid, validate } from "./spec.ts";
import { db, listings, uuid } from "./store.ts";
import { accessUnavailable, commercialUnavailable, sandboxAccessEnabled, publicScope } from "./access-policy.ts";

export async function catalogue() {
  const rows = await listings();
  // Preserve cohorts and the existing public metric definitions. Do not create
  // an official ranking or sort across incompatible cohorts on the server.
  return { scope: publicScope, strategies: rows.map(r => ({
    id: r.id, name: r.name, start: r.start, end: r.end, universe: r.universe,
    finished: r.finished, cohort: r.cohort, stage: r.stage,
    metrics: { cagr: r.metrics.cagr, mdd: r.metrics.mdd, sharpe: r.metrics.sharpe },
  })) };
}
export async function strategyAccess(owner: string | null) {
  if (!owner || !sandboxAccessEnabled()) return false;
  const [grant] = await db()`select 1 from strategy.access_grants where owner=${owner} and revoked_at is null and expires_at>now()`;
  return !!grant;
}
export async function canReuse(owner: string | null, id: string) {
  if (!owner || !uuid(id) || !sandboxAccessEnabled()) return false;
  const [row] = await db()`select 1 from strategy.jobs j
  join strategy.evaluations e on e.job=j.id
  join strategy.reuse_clearances c on c.job=j.id
  join strategy.access_grants a on a.owner=${owner}
  where j.id=${id} and j.status='completed' and j.review='approved' and j.consent_at is not null
  and e.rights_confirmed and (j.stage='exploratory' or e.eligible) and j.cohort is not null
  and c.revoked_at is null and a.revoked_at is null and a.expires_at>now() and j.dataset=${dataset}`;
  return !!row;
}
export async function reusePublished(owner: string, source: string, id: string, session: string) {
  if (!uuid(source) || !uuid(id) || !uuid(session) || source === id) throw new Invalid("Invalid research IDs.");
  if (!await strategyAccess(owner)) throw new Invalid(accessUnavailable);
  if (!await canReuse(owner, source)) throw new Invalid(commercialUnavailable);
  // Select the approved stored specification, never trust a client-supplied plan.
  const sql = db();
  const [original] = await sql`select plan from strategy.jobs where id=${source}`;
  const plan = validate(original?.plan);
  // Validate and bind the exact plan on admission; repeat all authorization and
  // source checks inside the write transaction, including revocation and expiry.
  const results = await sql.transaction([
    sql`select pg_advisory_xact_lock(1717712)`,
    sql`insert into strategy.jobs (id,owner,session,prompt,provider,plan,spec,dataset,family,status,events,source_job)
    select ${id},${owner},${session},'Reuse published strategy','External agent',j.plan,j.spec,j.dataset,j.family,'queued',
      jsonb_build_array('Published strategy reuse · queued'),j.id from strategy.jobs j
    join strategy.evaluations e on e.job=j.id
    join strategy.reuse_clearances c on c.job=j.id
    join strategy.access_grants a on a.owner=${owner}
    where j.id=${source} and j.plan=${JSON.stringify(plan)}::jsonb and j.dataset=${dataset}
    and j.status='completed' and j.review='approved' and j.consent_at is not null and e.rights_confirmed
    and (j.stage='exploratory' or e.eligible) and j.cohort is not null
    and c.revoked_at is null and a.revoked_at is null and a.expires_at>now()
    and pg_total_relation_size('strategy.jobs')<33554432
    and (select count(*) from strategy.jobs where created>now()-interval '24 hours')<80
    and (select count(*) from strategy.jobs where owner=${owner} and created>now()-interval '24 hours')<8
    and (select count(*) from strategy.jobs where owner=${owner} and session=${session})<6
    and not exists(select from strategy.jobs where owner=${owner} and status in ('queued','running'))
    on conflict do nothing returning id`,
    sql`select id from strategy.jobs where owner=${owner} and id=${id} and session=${session} and source_job=${source}`,
  ]);
  if (!results.at(-1)?.length) throw new Invalid("Strategy unavailable or research budget reached.");
  return { id, session, plan };
}
