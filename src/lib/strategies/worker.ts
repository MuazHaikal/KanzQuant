import { db, uuid } from "./store.ts";
import { simulate } from "./engine.ts";
import { evaluate } from "./evaluation.ts";
import { qualification } from "./publication.ts";
import { publishQualified } from "./publication-store.ts";
import { dataset, validate } from "./spec.ts";
import { frozenBars } from "./dataset.ts";
import { randomUUID } from "node:crypto";

// Fencing tokens protect every checkpoint, including writes after cancellation or lease loss.
export async function work(id: string, loadBars = frozenBars) {
  if (!uuid(id)) return;
  const sql = db();
  for (let attempt = 0; attempt < 3; attempt++) {
    const lease = randomUUID();
    const [job] =
      await sql`update strategy.jobs set lease=${lease}, expires=now()+interval '60 seconds',attempts=attempts+1,status='running',
 events=events||jsonb_build_array(case when step=0 then 'Loading frozen OHLCV and SPX sessions' else 'Resuming sensitivity checks' end)
 where id=${id} and (status='queued' or (status='running' and expires<now())) and attempts<3
 returning plan,step,dataset,case when step>0 then report end as report`;
    if (!job) {
      await sql`update strategy.jobs set status='failed',events=events||'["Retry budget exhausted"]'::jsonb where id=${id} and status in ('queued','running') and attempts>=3 and (expires is null or expires<now())`;
      return;
    }
    try {
      if (job.dataset !== dataset) throw Error("Unknown dataset");
      const plan = validate(job.plan);
      const bars = await loadBars();
      let report = job.report;
      if (job.step === 0) {
        const run = simulate(plan, bars);
        report = run.report;
        const [ok] =
          await sql`update strategy.jobs set step=1,report=${JSON.stringify(report)}::jsonb,ledger=${JSON.stringify(run.ledger)}::jsonb,metrics=${JSON.stringify(run.metrics)}::jsonb,
 events=events||jsonb_build_array(${report.curve.length + " sessions simulated · " + run.metrics.count + " closed trades"}::text,'Testing chronological split, lookbacks and doubled slippage')
 where id=${id} and lease=${lease} and expires>now() returning id`;
        if (!ok) return;
      }
      const evaluation = evaluate(plan, bars, report);
      const [completed] = await sql`update strategy.jobs set step=2,robustness=${JSON.stringify(evaluation)}::jsonb,status='completed',stage='exploratory',finished=now(),lease=null,
 events=events||jsonb_build_array(${evaluation.test.n + " validation returns · " + evaluation.sensitivity.length + " lookback variants · report ready"}::text)
 where id=${id} and lease=${lease} and expires>now() returning id`;
      if (completed && qualification(evaluation).qualifies) await publishQualified(id).catch(() => false);
      return;
    } catch {
      const [retry] =
        await sql`update strategy.jobs set lease=null,expires=null,status=case when attempts>=3 then 'failed' else 'queued' end,
 events=events||jsonb_build_array(case when attempts>=3 then 'Worker failed after three claims' else 'Interrupted · queued for retry' end) where id=${id} and lease=${lease} returning status`;
      if (retry?.status !== "queued") return;
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
}
