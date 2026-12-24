import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { primaryNavigation, navigationGroups, isPrimaryActive } from "../src/lib/site-navigation.ts";

test("primary tabs and active detail routes", () => {
  assert.deepEqual(primaryNavigation.map(x=>x.label), ["Industry Overview","Market Opportunity","Economic Moat"]);
  assert.equal(isPrimaryActive("/economic-moat/AAPL","/economic-moat"),true);
  assert.equal(isPrimaryActive("/market-opportunity/methodology","/market-opportunity"),true);
  assert.equal(isPrimaryActive("/equities","/economic-moat"),false);
});
test("footer preserves all existing main destinations and has no duplicates", () => {
  const hrefs = navigationGroups.flatMap(group=>group.links.map(x=>x.href));
  assert.equal(new Set(hrefs).size,hrefs.length);
  for(const route of ["/chart","/data","/economic-moat","/equities","/equities/screener","/evidence","/experiments","/focus/market","/focus/regime","/guide","/industry-overview","/macro","/market-opportunity/methodology","/market-opportunity","/","/regimes","/research/forecast","/similarity"]) assert.ok(hrefs.includes(route), route);
  for(const href of hrefs) {
    const path = href.replace(/\/focus\/factor\/[^/]+$/, "/focus/factor/[factor]").replace(/\/focus\/returns\/[^/]+$/, "/focus/returns/[horizon]");
    assert.ok(existsSync("src/app"+(path==="/"?"":path)+"/page.tsx"), href);
  }
});
