import {test} from "node:test";
import assert from "node:assert/strict";
import marketOpportunity from "../data/market-opportunity-2026-12-24.json" with {type:"json"};
import {tamCagr, formatTam, formatTamYear, formatTamCagr, sortOpportunities} from "../src/lib/market-opportunity.ts";
const rows = marketOpportunity.records;
test("verified snapshot has unique listings and valid estimates", () => {
  assert.equal(rows.length, 30);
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
  assert.equal(rows.filter(r=>tamCagr(r)!==null).length,12);
  assert.ok(Math.abs(tamCagr(rows.find(r=>r.ticker==="CRWD"))-((565/260)**0.2-1)*100)<1e-9);
  assert.ok(Math.abs(tamCagr(rows.find(r=>r.ticker==="PANW"))-((340/200)**0.2-1)*100)<1e-9);
  assert.equal(tamCagr(rows.find(r=>r.ticker==="MRVL")),45);
  assert.equal(tamCagr(rows.find(r=>r.ticker==="SNPS")),null);
  assert.equal(rows.find(r=>r.ticker==="SNPS").tamYear,2023);
  assert.equal(rows.find(r=>r.ticker==="ADSK").yearBasis,"fiscal");
});
test("keep forecast and lower bounds explicit",()=>{
  assert.equal(formatTam(rows.find(r=>r.ticker==="AMD")),"$2T");
  assert.equal(formatTam(rows.find(r=>r.ticker==="ANET")),"$100B+");
  assert.equal(rows.find(r=>r.ticker==="INTU").tamYear,null);
});
test("share measures have explicit scopes and do not conflate penetration",()=>{
  assert.equal(rows.find(r=>r.ticker==="ANET").share.kind,"market share");
  assert.equal(rows.find(r=>r.ticker==="INTU").share.kind,"TAM penetration");
  assert.equal(rows.find(r=>r.ticker==="AMD").share,null);
});
test("sort direction and missing-last",()=>{
  assert.equal(sortOpportunities(rows,"tam",true)[0].ticker,"SPCX");
  assert.equal(sortOpportunities(rows,"tam",false)[0].ticker,"SNPS");
  assert.equal(sortOpportunities(rows,"growth",true)[0].ticker,"MRVL");
  assert.equal(sortOpportunities(rows,"growth",false)[0].ticker,"CSCO");
  for(const direction of [true,false]) assert.equal(tamCagr(sortOpportunities(rows,"growth",direction).at(-1)),null);
});

test("new Economic Moat coverage preserves source scope and estimate years",()=>{
  for(const ticker of ["HD","MU","NOW","OKTA","TSM"]) assert.ok(rows.some(r=>r.ticker===ticker));
  const hd=rows.find(r=>r.ticker==="HD");
  assert.equal(hd.tamUsdB,1200); assert.equal(hd.share.scope,"2025 TAM ($1.1T)");
  const mu=rows.find(r=>r.ticker==="MU");
  assert.equal(mu.tamUsdB,200); assert.equal(mu.tamYear,2027);
  const now=rows.find(r=>r.ticker==="NOW");
  assert.equal(now.tamUsdB,600); assert.equal(now.tamYear,2028);
  assert.equal(rows.find(r=>r.ticker==="OKTA").tamYear,null);
  const tsm=rows.find(r=>r.ticker==="TSM");
  assert.equal(tsm.tamYear,2025); assert.equal(tsm.status,"disclosed"); assert.equal(tsm.share.percent,38);
  for(const ticker of ["HD","MU","NOW","OKTA","TSM"]) assert.equal(tamCagr(rows.find(r=>r.ticker===ticker)),null);
});

test("second Economic Moat batch retains distinct market scopes",()=>{
  const byTicker=Object.fromEntries(rows.map(r=>[r.ticker,r]));
  assert.equal(formatTam(byTicker.ABT),"$60B+");
  assert.equal(byTicker.ABT.market,"US cancer diagnostics (Exact Sciences)");
  assert.equal(tamCagr(byTicker.CSCO),9); assert.equal(byTicker.CSCO.baseYear,2025);
  assert.equal(byTicker.IBM.tamYear,2025); assert.equal(tamCagr(byTicker.IBM),null);
  assert.equal(formatTam(byTicker.SPCX),"$28.5T"); assert.equal(byTicker.SPCX.tamYear,null);
  assert.equal(byTicker.WM.tamUsdB,130); assert.equal(byTicker.WM.share,null);
});

test("third moat batch preserves market scope, provenance and year",()=>{
  const byTicker=Object.fromEntries(rows.map(r=>[r.ticker,r]));
  assert.equal(byTicker.AAPL.tamUsdB,Math.round(982*685/1000));
  assert.equal(byTicker.AAPL.share.percent,50);
  assert.equal(tamCagr(byTicker.CRM),13);
  assert.equal(formatTam(byTicker.CRM),"$290B+");
  assert.ok(Math.abs(tamCagr(byTicker.ORCL)-((287/222)-1)*100)<1e-9);
  assert.equal(byTicker.TSLA.status,"disclosed");
  assert.equal(byTicker.TSLA.tamYear,2025);
  assert.equal(formatTam(byTicker.TXN),"$100B+");
  assert.equal(tamCagr(byTicker.TXN),null);
});
test("compact display omits approximation symbols and fiscal prefixes",()=>{
  for(const row of rows){
    assert.ok(!formatTam(row).includes("≈"));
    assert.ok(!formatTamYear(row).includes("FY"));
    const cagr=tamCagr(row);
    if(cagr!==null) assert.ok(!formatTamCagr(row,cagr).includes("≈"));
  }
  assert.equal(formatTamYear(rows.find(r=>r.ticker==="ADSK")),"2029 est.");
  assert.equal(formatTamCagr(rows.find(r=>r.ticker==="CSCO"),9),"9%");
});

test("fourth moat batch uses consistently scoped market forecasts",()=>{
  const expected = [["ASML",47.63,2031,30.44,2026],["ISRG",59.36,2034,18.36,2026],["LIN",296.2,2035,135.4,2027],["LLY",190,2035,79,2025],["NVDA",621.7,2031,288.4,2026]];
  for(const [ticker,tam,year,base,baseYear] of expected){
    const r=rows.find(r=>r.ticker===ticker);
    assert.ok(r); assert.equal(r.tamUsdB,tam); assert.equal(r.tamYear,year);
    assert.equal(r.baseUsdB,base); assert.equal(r.baseYear,baseYear);
    assert.equal(r.share,null); assert.equal(r.status,"forecast");
    assert.ok(Math.abs(tamCagr(r)-((tam/base)**(1/(year-baseYear))-1)*100)<1e-9);
  }
});
