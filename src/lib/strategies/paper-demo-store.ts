import { db } from "./store.ts";
import { demoVersion, initialState, nextDay, stepPaper, utcDay, type PaperState } from "./paper-demo.ts";
export type Demo = { owner: string; version: string; status: "active"|"paused"|"stopped"; state: PaperState; next_day: string; revision: string; updated: string };
// Each mutation is guarded by owner and revision; a pause/stop fences any in-flight calculation.
export async function getDemo(owner: string) {
  const [row]=await db()`select owner,version,status,state,next_day::text,revision::text,updated::text from strategy.paper_demos where owner=${owner}`;
  return row as Demo|undefined;
}
export async function startDemo(owner: string, capital: number) {
  const state=initialState(capital), sql=db(), today=utcDay();
  const results=await sql.transaction([
    sql`select pg_advisory_xact_lock(1717714)`,
    sql`insert into strategy.paper_demos(owner,version,status,state,next_day)
      select ${owner},${demoVersion},'active',${JSON.stringify(state)}::jsonb,${today}::date
      where exists(select from strategy.customer_accounts where owner=${owner} and not risk_blocked)
        and (exists(select from strategy.paper_demos where owner=${owner}) or (select count(*) from strategy.paper_demos)<200)
      on conflict(owner) do update set status='active',state=excluded.state,next_day=excluded.next_day,revision=paper_demos.revision+1,updated=now()
      where paper_demos.status='stopped' and paper_demos.version=${demoVersion} returning owner`
  ]);
  if(!results[1]?.length) return false;
  const row=await getDemo(owner);
  if(row) await advanceDemo(row,today);
  return true;
}
export async function changeDemo(owner: string, action: "pause"|"resume"|"stop") {
  const status=action==="pause"?"paused":action==="resume"?"active":"stopped";
  const [row]=await db()`update strategy.paper_demos set status=${status},revision=revision+1,updated=now(),
    next_day=case when ${action==="resume"} then ${nextDay(utcDay())}::date else next_day end
    where owner=${owner} and ((${action==="resume"} and status='paused' and exists(select from strategy.customer_accounts where owner=${owner} and not risk_blocked))
    or (${action==="pause"} and status='active') or (${action==="stop"} and status in ('active','paused'))) returning owner`;
  return !!row;
}
export async function advanceDemo(row: Demo, today=utcDay()) {
  if(row.version!==demoVersion || row.status!=="active" || row.next_day>today) return false;
  const state=stepPaper(row.state,today);
  const [updated]=await db()`update strategy.paper_demos set state=${JSON.stringify(state)}::jsonb,next_day=${nextDay(today)}::date,revision=revision+1,updated=now()
    where owner=${row.owner} and status='active' and revision=${row.revision}::bigint and version=${demoVersion} and next_day<=${today}::date
      and exists(select from strategy.customer_accounts where owner=${row.owner} and not risk_blocked) returning owner`;
  return !!updated;
}
export async function sweepDemos() {
  const today=utcDay();
  const rows=await db()`select owner,version,status,state,next_day::text,revision::text,updated::text from strategy.paper_demos
    where status='active' and next_day<=${today}::date and exists(select from strategy.customer_accounts a where a.owner=paper_demos.owner and not a.risk_blocked)
    order by next_day,owner limit 60`;
  let count=0;
  for(const row of rows as Demo[]) if(await advanceDemo(row,today)) count++;
  return count;
}
