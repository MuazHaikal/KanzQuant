// Trusted operator only. This path cannot grant official rank or approve the use of data.
import { db, uuid } from "../src/lib/strategies/store.ts";
import { dataset, methodology } from "../src/lib/strategies/spec.ts";
const [id, flag, record] = process.argv.slice(2);
if (!uuid(id) || flag !== "--rights-and-research-reviewed" || !record?.trim())
  throw Error("Require job ID, explicit review and external rights record reference.");
const sql = db();
const [approved] = await sql`with candidate as (
 select * from strategy.jobs where id=${id} and dataset=${dataset} and review='requested' and consent_at is not null and status='completed' and stage='exploratory'
 and not exists(select from strategy.jobs other where other.review='approved' and other.plan=strategy.jobs.plan and other.dataset=strategy.jobs.dataset)
 for update
 ), reviewed as (
 insert into strategy.evaluations(job,methodology,notes,rights_confirmed,eligible)
 select id,${methodology},${record},true,false from candidate
 on conflict(job) do update set notes=excluded.notes,evaluated=now(),rights_confirmed=true,eligible=false returning job
 )
 update strategy.jobs set review='approved',approved_at=now(),cohort=dataset||' / '||(report->>'engine')||' / '||(report->'model'->>'id')
 where id in(select job from reviewed) and review='requested' and consent_at is not null returning id`;
if (!approved) throw Error("Ineligible, duplicate or missing consent");
console.log("Anonymous exploratory report released", approved.id);
