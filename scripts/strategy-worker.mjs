import { db } from "../src/lib/strategies/store.ts";
import { work } from "../src/lib/strategies/worker.ts";
const rows =
  await db()`select id from strategy.jobs where status='queued' or (status='running' and expires<now()) order by created limit 20`;
for (const { id } of rows) await work(id);
console.log("Checked", rows.length, "pending research jobs");
