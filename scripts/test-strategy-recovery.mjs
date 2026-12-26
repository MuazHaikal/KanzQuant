// Integration test against a configured local server. Creates two private jobs.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, enqueue, hash, token, loadReport } from "../src/lib/strategies/store.ts";
import { work } from "../src/lib/strategies/worker.ts";
const secret = token(),
  owner = hash(secret),
  id = randomUUID(),
  second = randomUUID();
const sql = db(),
  origin = "http://127.0.0.1:3347";
const submit = (id) =>
  enqueue(owner, id, id, "Monthly trend", "Rules", {
    signal: "trend",
    interval: 21,
    positions: 3,
    lookback: 63,
  });
async function control(action, job) {
  const r = await fetch(origin + "/api/strategies", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      cookie: "kq-strategy=" + secret,
      "x-kq-research": "1",
    },
    body: JSON.stringify({ action, id: job }),
  });
  assert.equal(r.status, 200);
}
const state = async (id) =>
  (await sql`select status,attempts from strategy.jobs where owner=${owner} and id=${id}`)[0];
await submit(id);
await control("pause", id);
await work(id);
assert.equal((await state(id)).status, "paused");
await control("cancel", id);
await work(id);
assert.equal((await state(id)).status, "cancelled");
await submit(second);
await control("pause", second);
await control("resume", second);
for (let i = 0; i < 20 && !(await loadReport(second, owner)); i++)
  await new Promise((r) => setTimeout(r, 800));
assert.equal((await state(second)).status, "completed");
// Recreate an expired lease at the persisted checkpoint on this test owner's run only.
await sql`update strategy.jobs set status='running',step=1,finished=null,robustness=null,lease=gen_random_uuid(),expires=now()-interval '1 minute' where owner=${owner} and id=${second} and status='completed'`;
await Promise.all([work(second), work(second)]);
assert.deepEqual(await state(second), { status: "completed", attempts: 2 });
assert.ok((await loadReport(second, owner)).robustness.test.n > 0);
assert.ok(!(await loadReport(second, hash(token()))));
console.log("Pause, cancellation, resume, expired checkpoint, concurrent claims and privacy passed");
