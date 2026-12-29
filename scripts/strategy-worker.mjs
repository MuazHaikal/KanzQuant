import { db } from "../src/lib/strategies/store.ts";
import { work } from "../src/lib/strategies/worker.ts";
import { releasePending } from "../src/lib/strategies/publication-store.ts";
import { sweepDemos } from "../src/lib/strategies/paper-demo-store.ts";
const rows =
  await db()`select id from strategy.jobs where status='queued' or (status='running' and expires<now()) order by created limit 20`;
for (const { id } of rows) await work(id);
console.log("Checked", rows.length, "pending research jobs");
console.log("Released", await releasePending(), "qualified summaries");

console.log("Advanced", await sweepDemos(), "synthetic paper demos");
