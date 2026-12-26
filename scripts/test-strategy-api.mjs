import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
const base = process.env.KQ_URL || "http://127.0.0.1:3347";
const target = base + "/api/strategies";
let cookie = "",
  token = "";
async function call(body, agent = false, expected = 200) {
  const response = await fetch(target, {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      ...(agent ? { Authorization: "Bearer " + token } : { origin: base, "x-kq-research": "1", cookie }),
    },
    body: JSON.stringify(body),
  });
  if (!agent && response.headers.has("set-cookie")) cookie = response.headers.get("set-cookie").split(";")[0];
  const data = await response.json();
  assert.equal(response.status, expected, data.error);
  return data;
}
token = (await call({ action: "issue" })).key;
assert.ok(token && cookie);
const session = randomUUID(),
  id = randomUUID();
await call({ id, session, action: "route", prompt: "Test monthly trend" });
const { inbox } = await call(undefined, true);
assert.equal(inbox.id, id);
const plan = { signal: "trend", lookback: 100, interval: 21, positions: 3 };
await call({ ...inbox, action: "submit", plan: { ...plan, code: "test" } }, true, 400);
const rpc = [
  { method: "initialize" },
  { method: "tools/list" },
  { method: "tools/call", params: { name: "research_history" } },
  { method: "tools/call", params: { name: "submit_strategy", arguments: { ...inbox, plan } } },
];
const proc = spawnSync(process.execPath, ["scripts/strategy-mcp.mjs"], {
  encoding: "utf8",
  timeout: 45000,
  env: { ...process.env, KQ_TOKEN: token, KQ_URL: base },
  input: rpc.map((m, i) => JSON.stringify({ ...m, id: i + 1, jsonrpc: "2.0" })).join("\n") + "\n",
});
assert.equal(proc.status, 0);
const replies = proc.stdout
  .trim()
  .split("\n")
  .map((s) => JSON.parse(s).result);
assert.equal(replies[1].tools.length, 3);
assert.equal(JSON.parse(replies[2].content[0].text).inbox.id, id);
assert.equal(JSON.parse(replies[3].content[0].text).id, id);
assert.equal((await call(undefined, true)).inbox, null);
await call({ action: "consent", id }, true, 400);
await call({ ...inbox, action: "submit", plan }, true);
for (let i = 0; i < 25; i++) {
  const { jobs } = await call();
  assert.equal(jobs.length, 1);
  if (jobs[0].status === "completed") break;
  assert.notEqual(jobs[0].status, "failed");
  await new Promise((r) => setTimeout(r, 1300));
}
const report = await fetch(target + "/" + id, { headers: { Authorization: "Bearer " + token } });
assert.equal(report.status, 200);
assert.equal((await report.json()).spec.signal, "trend");
await call({ action: "revoke" });
await call(undefined, true, 401);
assert.equal((await fetch(target + "/" + id)).status, 404);
console.log("MCP handoff, validation, idempotency, owner access, revoked token and private report passed");
