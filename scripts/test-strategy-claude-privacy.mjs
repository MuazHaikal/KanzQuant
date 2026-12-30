import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../src/app/strategies/research/workspace.tsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/app/mcp/route.ts",import.meta.url),"utf8");
test("New anonymous browser can opt out before first backtest",()=>{
 assert.match(s,/kq-publication-v1:new/);
 assert.match(s,/publicationPreference !== false/);
 assert.doesNotMatch(s,/disabled=\{busy \|\| !publicationProfile/);
});
test("Claude is a permitted MCP origin while others remain blocked",()=>{
 assert.match(route,/origin !== "https:\/\/claude.ai"/);
 assert.match(route,/Invalid origin/);
});
