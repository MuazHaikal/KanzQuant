import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const workspace=read("src/app/strategies/research/workspace.tsx");
const start=workspace.indexOf('view === "Settings" ? <section');
const split=workspace.indexOf('view === "Advanced setup" ? <section',start);
const end=workspace.indexOf('</section> : <>',split);
const settings=workspace.slice(start,split), advanced=workspace.slice(split,end);
test("settings has two sections and no advanced controls",()=>{
 assert.ok(start>=0&&split>start&&end>split);
 assert.equal((settings.match(/className="kq-settings-section"/g)||[]).length,2);
 assert.match(settings,/Connect ChatGPT/);
 assert.match(settings,/Disconnect/);
 assert.match(settings,/role="switch"/);
 assert.match(settings,/checked=\{publicationPreference === true\}/);
 assert.match(settings,/savePublicationPreference\(publicationProfile,e.target.checked\)/);
 assert.match(settings,/!publicationProfile/);
 assert.match(settings,/ChatGPT's publication preference is set when connecting/);
 for(const label of ["Issue token","Replace token","Research mode","Copy starter prompt","Test with AI","Backtest assumptions","Private agent token"]) assert.ok(!settings.includes(label),label);
});
test("advanced setup preserves tools, routing and token cleanup",()=>{
 for(const label of ["Copy starter prompt","Research mode","Issue token","Replace token","Private agent token","Reconnect ChatGPT"]) assert.ok(advanced.includes(label),label);
 assert.match(workspace,/path.endsWith\("\/advanced"\) \? "Advanced setup"/);
 assert.match(workspace,/if \(view !== "Advanced setup"\)/);
 assert.match(read("src/lib/site-navigation.ts"),/label: "Advanced setup", href: "\/strategies\/advanced"/);
 assert.match(read("src/app/strategies/(chat)/advanced/page.tsx"),/Advanced setup/);
});
