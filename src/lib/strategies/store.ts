import { neon } from "@neondatabase/serverless";
import { createHash, randomBytes } from "node:crypto";
import { dataset, Invalid, specification, type Job, type Plan } from "./spec.ts";
import type { Report } from "./engine.ts";
import { publicPerformance, type PublicPerformanceInput } from "./public-performance.ts";
import type { Evaluation } from "./evaluation.ts";
import { customerSessionOwner } from "./google-account.ts";
import { MIN_SHARPE, MIN_TRADES, MIN_SESSIONS, VALIDATION_FROM, VALIDATION_TO, AGGREGATE_PUBLICATION_FROM } from "./publication.ts";
export const db = (timeoutMs?: number) => neon(process.env.DATABASE_URL!, timeoutMs ? { fetchOptions: { signal: AbortSignal.timeout(timeoutMs) } } : {});
export const token = () => randomBytes(32).toString("hex");
export const hash = (t: string) => createHash("sha256").update(t).digest("hex");
export const cookieName = process.env.VERCEL ? "__Host-kq-strategy" : "kq-strategy";
export const ownerOf = (t?: string) => (t && /^[a-f0-9]{64}$/.test(t) ? hash(t) : null);
export async function browserOwner(customer?: string, legacy?: string) {
  return (await customerSessionOwner(customer)) ?? ownerOf(legacy);
}
export const uuid = (t: unknown): t is string =>
  typeof t === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(t);
export async function agentOwner(auth: string) {
  const digest = ownerOf(auth.startsWith("Bearer ") ? auth.slice(7) : "");
  if (!digest) return null;
  const [row] = await db()`select id from strategy.owners where agent_hash=${digest} and agent_until>now()`;
  return row?.id as string | undefined;
}
export async function history(owner: string, limit = 100) {
  return (await db()`select id,session,prompt,provider,status,created,finished,step,events,plan,metrics,review,robustness->'test' as validation,robustness->'trades' as validation_trades from strategy.jobs where owner=${owner} order by created desc limit ${limit}`) as Job[];
}
export async function enqueue(
  owner: string,
  id: string,
  session: string,
  prompt: string,
  provider: string,
  plan: Plan,
  publishIfQualified?: boolean,
) {
  const spec = specification(plan);
  const sql = db();
  // Single database transaction. Serialize admission to protect the global and per-owner bounds.
  const results = await sql.transaction([
    sql`select pg_advisory_xact_lock(1717712)`,
    sql`insert into strategy.owners(id) select ${owner} where (select count(*) from strategy.owners where created>now()-interval '24 hours')<200 on conflict do nothing`,
    sql`insert into strategy.jobs (id,owner,session,prompt,provider,plan,spec,dataset,family,status,events,review,consent_at)
 select ${id},${owner},${session},${prompt},${provider},${JSON.stringify(plan)}::jsonb,${JSON.stringify(spec)}::jsonb,${dataset},${plan.signal + ":" + plan.interval},'queued',jsonb_build_array('Validated '||${spec.name}::text||' · queued'),
 case when coalesce(${publishIfQualified ?? null}::boolean, (select inbox->'publishIfQualified'='true'::jsonb from strategy.owners where id=${owner} and inbox->>'id'=${id} and inbox->>'session'=${session} and inbox->>'prompt'=${prompt}), false) then 'requested' end,
 case when coalesce(${publishIfQualified ?? null}::boolean, (select inbox->'publishIfQualified'='true'::jsonb from strategy.owners where id=${owner} and inbox->>'id'=${id} and inbox->>'session'=${session} and inbox->>'prompt'=${prompt}), false) then now() end
 where pg_total_relation_size('strategy.jobs') < 33554432 and exists(select from strategy.owners where id=${owner}) and (select count(*) from strategy.jobs where created>now()-interval '24 hours')<80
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
  if (!uuid(id) || !owner) return null;
  const [row] =
    await db()`select j.id,j.finished::text,j.provider,j.review,j.metrics,j.report,j.robustness,j.stage,d.digest,d.updated,
 (select count(*)::int from strategy.jobs k where k.owner=j.owner and k.created<=j.created and k.step>=1) trials,
 (select count(*)::int from strategy.jobs k where k.owner=j.owner and k.created<j.created and k.family=j.family and k.step>=1) similar,
 (select count(*)::int from strategy.jobs k where k.owner=j.owner and k.created<j.created and k.plan=j.plan and k.step>=1) duplicate
 from strategy.jobs j join strategy.datasets d on d.id=j.dataset where j.id=${id} and j.status='completed' and
 j.owner=${owner}`;
  return row as Saved | undefined;
}
export type Listing = {
  id: string; name: string; contributor: string; start: string; end: string; universe: string; finished: string;
  metrics: Pick<NonNullable<Job["metrics"]>, "cagr" | "mdd" | "sharpe">;
  closedTrades: number; sessions: number; cohort: string; stage: string;
};
async function publishedSummaries(id: string | null = null, withPerformance = false) {
  if (!process.env.DATABASE_URL) return [];
  // Public, derived research statistics only. This is not a rights or commercial clearance record.
  // Select one release per exact plan; previously private studies are excluded.
  return await db()`select id,name,contributor,start,"end",universe,finished,metrics,"closedTrades",sessions,cohort,stage,
    case when ${withPerformance}::boolean then (
      select jsonb_build_object(
        'points',jsonb_agg(jsonb_build_object('date',p.day,'net',p.net,'benchmark',p.benchmark) order by p.day),
        'startCosts',max(p.costs) filter(where p.day=released.start),
        'endCosts',max(p.costs) filter(where p.day=released."end"))
      from (
        select distinct on (left(v->>'date',7)) v->>'date' as day,
          (v->>'net')::numeric as net,(v->>'benchmark')::numeric as benchmark,
          (v->>'gross')::numeric-(v->>'net')::numeric as costs
        from strategy.jobs a cross join lateral jsonb_array_elements(a.report->'curve') v
        where a.id=released.id and v->>'date' between released.start and released."end"
        order by left(v->>'date',7),v->>'date' desc
      ) p
    ) end as performance
    from (
      select distinct on (j.dataset,j.plan)
        j.id,case when j.plan->>'signal'='annual_winner' then 'Annual Winners'
          else (case j.plan->>'interval' when '5' then 'Weekly ' when '21' then 'Monthly ' when '63' then 'Quarterly ' else '' end)
            || (case j.plan->>'signal' when 'momentum' then 'Momentum' when 'trend' then 'Trend' when 'reversal' then 'Reversal' else 'Strategy' end) end as name,
        coalesce(o.contributor_name,'Anonymous') as contributor,
        j.robustness->'test'->>'from' as start,j.robustness->'test'->>'to' as "end",
        'US 10' as universe,greatest(j.finished,j.consent_at,j.approved_at)::text as finished,
        jsonb_build_object('cagr',j.robustness->'test'->'cagr','mdd',j.robustness->'test'->'mdd','sharpe',j.robustness->'test'->'sharpe') as metrics,
        (j.robustness->>'trades')::int as "closedTrades",(j.robustness->'test'->>'n')::int as sessions,
        coalesce(j.cohort,j.dataset||' / '||(j.report->>'engine')||' / '||(j.report->'model'->>'id'),j.dataset) as cohort,j.stage
      from strategy.jobs j join strategy.owners o on o.id=j.owner left join strategy.evaluations e on e.job=j.id
      where j.status='completed' and j.stage='exploratory' and j.consent_at is not null
        and j.review in ('requested','approved')
        and ((j.review='approved' and e.rights_confirmed) or j.consent_at >= ${AGGREGATE_PUBLICATION_FROM}::timestamptz)
        and (j.robustness->'test'->>'sharpe')::numeric > ${MIN_SHARPE}
        and (j.robustness->'test'->>'n')::int >= ${MIN_SESSIONS}
        and (j.robustness->>'trades')::int >= ${MIN_TRADES}
        and j.robustness->'test'->>'from' <= ${VALIDATION_FROM}
        and j.robustness->'test'->>'to' >= ${VALIDATION_TO}
      order by j.dataset,j.plan,j.consent_at,j.id
    ) released
    where (${id}::uuid is null or id=${id}::uuid)
    order by (metrics->>'sharpe')::numeric desc,id limit 200` as (Listing & {performance: PublicPerformanceInput | null})[];
}
function summaryOnly(row: Listing & {performance: PublicPerformanceInput | null}): Listing {
  const {performance, ...summary}=row;
  void performance;
  return summary;
}
export async function listings() { return (await publishedSummaries()).map(summaryOnly); }
export async function loadPublishedSummary(id: string) {
  if (!uuid(id)) return null;
  const row=(await publishedSummaries(id))[0];
  return row ? summaryOnly(row) : null;
}
export async function loadPublishedPerformance(id: string) {
  if (!uuid(id)) return null;
  const row=(await publishedSummaries(id,true))[0];
  if (!row) return null;
  return {...summaryOnly(row),performance:publicPerformance(row.performance,row.start,row.end)};
}
