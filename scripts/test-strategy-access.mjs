import test from "node:test";
import assert from "node:assert/strict";
import { sandboxAccessEnabled } from "../src/lib/strategies/access-policy.ts";
import { researchTools } from "../src/lib/strategies/mcp-tools.ts";
test("sandbox access must never activate in production or without explicit opt-in", () => {
  for (const env of [{}, { KQ_STRATEGY_ACCESS_SANDBOX: "1", VERCEL_ENV: "production", VERCEL: "1" }, { KQ_STRATEGY_ACCESS_SANDBOX: "1", NODE_ENV: "production" }, { VERCEL_ENV: "preview" }, { KQ_STRATEGY_ACCESS_SANDBOX: "1", VERCEL: "1" }]) {
    assert.equal(sandboxAccessEnabled(env), false);
  }
  assert.equal(sandboxAccessEnabled({ KQ_STRATEGY_ACCESS_SANDBOX: "1", VERCEL: "1", VERCEL_ENV: "preview" }), true);
  assert.equal(sandboxAccessEnabled({ KQ_STRATEGY_ACCESS_SANDBOX: "1", NODE_ENV: "development" }), true);
});
test("catalogue and entitlement checks read only; reuse requires OAuth and no order or checkout fields", () => {
  for (const name of ["strategy_catalogue", "strategy_access", "reuse_strategy"]) {
    const tool = researchTools.find(t => t.name === name);
    assert.ok(tool);
    assert.equal(tool.annotations.readOnlyHint, name !== "reuse_strategy");
    assert.deepEqual(tool.securitySchemes, [{ type: "oauth2", scopes: ["research"] }]);
  }
  const reuse = researchTools.find(t => t.name === "reuse_strategy");
  assert.deepEqual(Object.keys(reuse.inputSchema.properties).sort(), ["id", "session", "source"]);
  assert.equal(reuse.inputSchema.additionalProperties, false);
});

test("reuse rejects disabled/anonymous/malformed requests before accessing storage", async () => {
  const { canReuse, strategyAccess, reusePublished } = await import("../src/lib/strategies/catalogue.ts");
  const env = process.env.KQ_STRATEGY_ACCESS_SANDBOX;
  delete process.env.KQ_STRATEGY_ACCESS_SANDBOX;
  try {
    const id = "dbfc4d2c-19ca-47dd-9118-e2e55fe1d4f8";
    const source = "e3e55c53-69af-424d-91ac-3082d35abb64";
    assert.equal(await strategyAccess(null), false);
    assert.equal(await strategyAccess("no-entitlement"), false);
    assert.equal(await canReuse("no-entitlement", source), false);
    await assert.rejects(reusePublished("no-entitlement", source, id, id), /not available/);
    await assert.rejects(reusePublished("no-entitlement", "bad", id, id), /Invalid research IDs/);
  } finally {
    if (env === undefined) delete process.env.KQ_STRATEGY_ACCESS_SANDBOX;
    else process.env.KQ_STRATEGY_ACCESS_SANDBOX = env;
  }
});

test("protected strategy paths use server-side rules and never disclose clone plans", async () => {
  const { readFile } = await import("node:fs/promises");
  const file = p => readFile(new URL("../" + p, import.meta.url), "utf8");
  const [catalogue, store, mcp, api, report, method, detail, workspace] = await Promise.all([
    "src/lib/strategies/catalogue.ts", "src/lib/strategies/store.ts", "src/app/mcp/route.ts",
    "src/app/api/strategies/route.ts", "src/app/strategies/report/[id]/page.tsx",
    "src/app/strategies/report/[id]/methodology/page.tsx", "src/app/api/strategies/[id]/route.ts",
    "src/app/strategies/research/workspace.tsx",
  ].map(file));
  assert.match(catalogue, /return \{ id, session \};/);
  assert.match(store, /case when source_job is null then plan end as plan/);
  assert.match(store, /"j.owner=\$2".*j.source_job is null/);
  assert.match(store, /loadReuseSummary[\s\S]*?select id,finished::text,metrics,robustness->'test' as validation/);
  assert.match(mcp, /if \(!row\) \{\s*const summary = await loadReuseSummary/);
  assert.match(api, /and source_job is null/);
  assert.match(api, /next === "queued".*a.expires_at>now\(\)/);
  assert.match(report, /const reuse = await loadReuseSummary/);
  assert.match(report, /allowed=\{await canReuse\(owner, id\)\}/);
  assert.match(method, /if \(!row\) notFound\(\)/);
  assert.match(detail, /if \(!row\) return new Response\(null, \{ status: 404/);
  assert.match(workspace, /j.plan && <Preview/);
});
