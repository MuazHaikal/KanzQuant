import { db, uuid } from "./store.ts";
import { dataset, engine, methodology } from "./spec.ts";
import { model } from "./cost.ts";
import { clearance, MIN_SHARPE, MIN_SESSIONS, MIN_TRADES, VALIDATION_FROM, VALIDATION_TO } from "./publication.ts";

// Trusted server/worker function. Never accept a clearance reference from a public client.
export async function publishQualified(id: string, approvedRecord?: string) {
  if (!uuid(id)) return false;
  const config = clearance(process.env.KQ_AUTO_PUBLICATION_CLEARANCE);
  if (!approvedRecord?.trim() && (!config || config.dataset !== dataset)) return false;
  const reference = approvedRecord?.trim() || config!.reviewReference;
  const digest = approvedRecord?.trim() ? null : config!.digest;
  const sql = db();
  // Serialize all releases to avoid duplicate publication races.
  const result = await sql.transaction([
    sql`select pg_advisory_xact_lock(1717713)`,
    sql`with candidate as (
      select j.id from strategy.jobs j join strategy.datasets d on d.id=j.dataset
      where j.id=${id} and j.dataset=${dataset} and (${digest}::text is null or d.digest=${digest})
        and j.report->>'engine'=${engine} and j.report->>'methodology'=${methodology} and j.report->'model'->>'id'=${model.id}
        and j.review='requested' and j.consent_at is not null and j.status='completed' and j.stage='exploratory'
        and (j.robustness->'test'->>'sharpe')::numeric > ${MIN_SHARPE}
        and (j.robustness->'test'->>'n')::int >= ${MIN_SESSIONS}
        and (j.robustness->>'trades')::int >= ${MIN_TRADES}
        and j.robustness->'test'->>'from' <= ${VALIDATION_FROM}
        and j.robustness->'test'->>'to' >= ${VALIDATION_TO}
        and not exists(select from strategy.jobs other where other.id<>j.id and other.review='approved'
          and other.consent_at is not null and other.plan=j.plan and other.dataset=j.dataset)
      for update of j
    ), reviewed as (
      insert into strategy.evaluations(job,methodology,notes,rights_confirmed,eligible)
      select id,${methodology},${reference},true,false from candidate
      on conflict(job) do update set notes=excluded.notes,evaluated=now(),rights_confirmed=true,eligible=false returning job
    )
    update strategy.jobs j set review='approved',approved_at=now(),cohort=j.dataset||' / '||(j.report->>'engine')||' / '||(j.report->'model'->>'id')
      where j.id in(select job from reviewed) and j.review='requested' and j.consent_at is not null returning j.id`,
  ]);
  return !!result[1]?.length;
}
export async function releasePending() {
  const config = clearance(process.env.KQ_AUTO_PUBLICATION_CLEARANCE);
  if (!config || config.dataset !== dataset) return 0;
  const rows = await db()`select j.id from strategy.jobs j join strategy.datasets d on d.id=j.dataset
    where j.review='requested' and j.consent_at is not null and j.status='completed' and j.dataset=${dataset} and d.digest=${config.digest}
    and j.report->>'engine'=${engine} and j.report->>'methodology'=${methodology} and j.report->'model'->>'id'=${model.id}
    and (j.robustness->'test'->>'sharpe')::numeric > ${MIN_SHARPE}
    and (j.robustness->'test'->>'n')::int >= ${MIN_SESSIONS}
    and (j.robustness->>'trades')::int >= ${MIN_TRADES}
    and j.robustness->'test'->>'from' <= ${VALIDATION_FROM}
    and j.robustness->'test'->>'to' >= ${VALIDATION_TO}
    and not exists(select from strategy.jobs other where other.id<>j.id and other.review='approved'
      and other.consent_at is not null and other.plan=j.plan and other.dataset=j.dataset)
    order by j.created limit 20`;
  let count = 0;
  for (const { id } of rows) if (await publishQualified(id)) count++;
  return count;
}
