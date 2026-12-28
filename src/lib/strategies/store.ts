import { neon } from "@neondatabase/serverless";
import { createHash, randomBytes } from "node:crypto";
import { dataset, Invalid, specification, type Job, type Plan } from "./spec.ts";
import type { Report } from "./engine.ts";
import type { Evaluation } from "./evaluation.ts";
import { accessUnavailable, sandboxAccessEnabled } from "./access-policy.ts";
export const db = () => neon(process.env.DATABASE_URL!);
export const token = () => randomBytes(32).toString("hex");
export const hash = (t: string) => createHash("sha256").update(t).digest("hex");
export const cookieName = process.env.VERCEL ? "__Host-kq-strategy" : "kq-strategy";
export const ownerOf = (t?: string) => (t && /^[a-f0-9]{64}$/.test(t) ? hash(t) : null);
export const uuid = (t: unknown): t is string =>
  typeof t === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(t);
export async function agentOwner(auth: string) {
  const digest = ownerOf(auth.startsWith("Bearer ") ? auth.slice(7) : "");
  if (!digest) return null;
  const [row] = await db()`select id from strategy.owners where agent_hash=${digest} and agent_until>now()`;
  return row?.id as string | undefined;
}
export async function history(owner: string, id?: string) {
  const sql = db();
  // Never serialize copied plans or worker diagnostic events into customer history.
  const projection = sandboxAccessEnabled()
    ? "case when source_job is null then events else jsonb_build_array('Protected strategy · '||status) end as events,case when source_job is null then plan end as plan"
    : "events,plan";
  return (await sql.query(`select id,session,prompt,provider,status,created,finished,step,${projection},metrics,review,robustness->'test' as validation from strategy.jobs where owner=$1 and ($2::uuid is null or id=$2::uuid) order by created desc limit 100`, [owner, id ?? null])) as Job[];
}
export async function enqueue(
  owner: string,
  id: string,
  session: string,
  prompt: string,
  provider: string,
  plan: Plan,
) {
  const spec = specification(plan);
  const sql = db();
  const sandbox = sandboxAccessEnabled();
  if (sandbox) {
    const [grant] = await sql`select 1 from strategy.access_grants where owner=${owner} and revoked_at is null and expires_at>now()`;
    if (!grant) throw new Invalid(accessUnavailable);
  }
  // Single database transaction. Serialize admission to protect the global and per-owner bounds.
  const results = await sql.transaction([
    sql`select pg_advisory_xact_lock(1717712)`,
    sql`insert into strategy.owners(id) select ${owner} where (select count(*) from strategy.owners where created>now()-interval '24 hours')<200 on conflict do nothing`,
    sql`insert into strategy.jobs (id,owner,session,prompt,provider,plan,spec,dataset,family,status,events)
 select ${id},${owner},${session},${prompt},${provider},${JSON.stringify(plan)}::jsonb,${JSON.stringify(spec)}::jsonb,${dataset},${plan.signal + ":" + plan.interval},'queued',jsonb_build_array('Validated '||${spec.name}::text||' · queued')
 where pg_total_relation_size('strategy.jobs') < 33554432 and exists(select from strategy.owners where id=${owner} ${sql.unsafe(sandbox ? 'and exists(select from strategy.access_grants a where a.owner=strategy.owners.id and a.revoked_at is null and a.expires_at>now())' : '')}) and (select count(*) from strategy.jobs where created>now()-interval '24 hours')<80
 and (select count(*) from strategy.jobs where owner=${owner} and created>now()-interval '24 hours')<8
 and (select count(*) from strategy.jobs where owner=${owner} and session=${session})<6
 and not exists(select from strategy.jobs where owner=${owner} and status in ('queued','running'))
 on conflict do nothing returning id`,
    sql`update strategy.owners set inbox=null where id=${owner} and inbox->>'id'=${id} and exists(select from strategy.jobs where id=${id} and owner=${owner})`,
    sql`select id from strategy.jobs where owner=${owner} and id=${id} and session=${session} and prompt=${prompt} and plan=${JSON.stringify(plan)}::jsonb`,
  ]);
  if (!results.at(-1)?.length)
    throw new Invalid(
      "Active job, duplicate ID or compute/storage budget reached. Limit of 6 runs per session, 8 per day and 80 site-wide daily.",
    );
}
export type Saved = {
  report: Report;
  robustness: Evaluation;
  digest: string;
  updated: string;
  trials: number;
  similar: number;
  duplicate: number;
  stage: string | null;
  provider: string;
} & Job;
export async function loadReport(id: string, owner: string | null) {
  if (!uuid(id)) return null;
  const sql = db();
  // A subscription grants server-side execution, not the original recipe.
  // Only the author of an original research job may retrieve full details.
  const access = "j.owner=$2" + (sandboxAccessEnabled() ? " and j.source_job is null" : "");
  const [row] = await sql.query(`select j.id,j.finished::text,j.provider,j.review,j.metrics,j.report,j.robustness,j.stage,d.digest,d.updated,
 (select count(*)::int from strategy.jobs k where k.owner=j.owner and k.created<=j.created and k.step>=1) trials,
 (select count(*)::int from strategy.jobs k where k.owner=j.owner and k.created<j.created and k.family=j.family and k.step>=1) similar,
 (select count(*)::int from strategy.jobs k where k.owner=j.owner and k.created<j.created and k.plan=j.plan and k.step>=1) duplicate
 from strategy.jobs j join strategy.datasets d on d.id=j.dataset where j.id=$1 and j.status='completed' and ${access}`, [id, owner]);
  return row as Saved | undefined;
}
// Protected runs expose summary statistics only, not prices, trades, curve or rules.
export async function loadReuseSummary(id: string, owner: string | null) {
  if (!owner || !uuid(id) || !sandboxAccessEnabled()) return null;
  const [row] = await db()`select id,finished::text,metrics,robustness->'test' as validation
    from strategy.jobs where id=${id} and owner=${owner} and source_job is not null and status='completed'`;
  return row ? { id: row.id as string, finished: row.finished as string, metrics: row.metrics as Job["metrics"], validation: row.validation as Job["validation"] } : null;
}
export type Listing = {
  id: string;
  name: string;
  start: string;
  end: string;
  universe: string;
  finished: string;
  metrics: Job["metrics"] & object;
  cohort: string;
  stage: string;
};
export async function listings() {
  if (!process.env.DATABASE_URL) return [];
  const sql = db();
  const name = sandboxAccessEnabled()
    ? "case when exists(select from strategy.reuse_clearances c where c.job=j.id) then 'Strategy '||left(j.id::text,8) else spec->>'name' end"
    : "spec->>'name'";
  return await sql`select j.id,${sql.unsafe(name)} as name,report->'curve'->0->>'date' as start,report->'curve'->-1->>'date' as end_date,
 'US 10' as universe,approved_at::text as finished,metrics,cohort,stage from strategy.jobs j join strategy.evaluations e on e.job=j.id
 where j.status='completed' and j.review='approved' and j.consent_at is not null and e.rights_confirmed and j.cohort is not null and (stage='exploratory' or e.eligible) order by approved_at desc limit 200`.then(
    (rows) => rows.map((r) => ({ ...r, end: r.end_date })) as Listing[],
  );
}
