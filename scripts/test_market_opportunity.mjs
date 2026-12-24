import {test} from "node:test";
import assert from "node:assert/strict";
import marketOpportunity from "../data/market-opportunity-2026-12-24.json" with {type:"json"};
import {tamCagr, formatTam, sortOpportunities} from "../src/lib/market-opportunity.ts";
const rows = marketOpportunity.records;
test("verified snapshot has unique listings and valid estimates", () => {
  assert.equal(rows.length, 5);
  assert.equal(new Set(rows.map(r=>r.ticker)).size, rows.length);
  assert.equal(marketOpportunity.researchDate,"2026-12-24");
  for(const row of rows){
    assert.ok(row.tamUsdB>0 && Number.isFinite(row.tamUsdB));
    assert.equal(new URL(row.sourceUrl).protocol,"https:");
    if(row.status==="forecast") assert.ok(row.tamYear>=row.reportedYear);
    if(row.share) assert.ok(row.share.percent>=0 && row.share.percent<=100 && row.share.scope && row.share.sourceUrl);
  }
});
test("calculate CAGR only from matching endpoints",()=>{
  const adobe=rows.find(r=>r.ticker==="ADBE");
  assert.ok(Math.abs(tamCagr(adobe)-12.643098)<0.00001);
  assert.equal(rows.filter(r=>tamCagr(r)!==null).length,1);
});
test("keep forecast and lower bounds explicit",()=>{
  assert.equal(formatTam(rows.find(r=>r.ticker==="AMD")),"≈$2T");
  assert.equal(formatTam(rows.find(r=>r.ticker==="ANET")),"$100B+");
  assert.equal(rows.find(r=>r.ticker==="INTU").tamYear,null);
});
test("share measures have explicit scopes and do not conflate penetration",()=>{
  assert.equal(rows.find(r=>r.ticker==="ANET").share.kind,"market share");
  assert.equal(rows.find(r=>r.ticker==="INTU").share.kind,"TAM penetration");
  assert.equal(rows.find(r=>r.ticker==="AMD").share,null);
});
test("sort direction and missing-last",()=>{
  assert.equal(sortOpportunities(rows,"tam",true)[0].ticker,"AMD");
  assert.equal(sortOpportunities(rows,"tam",false)[0].ticker,"ANET");
  for(const direction of [true,false]) assert.equal(sortOpportunities(rows,"growth",direction)[0].ticker,"ADBE");
});
