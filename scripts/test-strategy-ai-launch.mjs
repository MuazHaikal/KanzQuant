import test from "node:test";
import assert from "node:assert/strict";
import {strategyChatUrl,strategyStarterPrompt} from "../src/lib/strategies/ai-launch.ts";
test("strategy launch uses a public ChatGPT link with a safe starter prompt",()=>{
 const url=new URL(strategyChatUrl);
 assert.equal(url.origin,"https://chatgpt.com");
 assert.equal(url.pathname,"/");
 assert.equal(url.searchParams.get("q"),strategyStarterPrompt);
 assert.deepEqual([...url.searchParams.keys()],["q"]);
 assert.match(strategyStarterPrompt,/after I confirm/);
 assert.match(strategyStarterPrompt,/\/strategies\/settings/);
 assert.match(strategyStarterPrompt,/Do not invent results/);
});
