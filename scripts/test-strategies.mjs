import { normalizeContributorName } from "../src/lib/strategies/contributor.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { fees, total } from "../src/lib/strategies/cost.ts";
import { validate, interpret, guard, symbols } from "../src/lib/strategies/spec.ts";
import { simulate, statistics, csv } from "../src/lib/strategies/engine.ts";
import { evaluate } from "../src/lib/strategies/evaluation.ts";
import { researchResultStatus, scopeResult } from "../src/lib/strategies/mcp-tools.ts";
import { qualification, clearance } from "../src/lib/strategies/publication.ts";
import { dataset, engine, methodology } from "../src/lib/strategies/spec.ts";
import { model } from "../src/lib/strategies/cost.ts";
import { checkPaperIntent } from "../src/lib/strategies/broker.ts";
const plan = interpret("63-day momentum, top 3, monthly");
test("closed plan grammar and follow-up", () => {
  assert.deepEqual(interpret("Reduce turnover", plan), { ...plan, interval: 63 });
  for (const p of [
    { ...plan, positions: 6 },
    { ...plan, code: "run()" },
    { ...plan, mdd: 0 },
    { ...plan, signal: "__proto__" },
    { ...plan, lookback: NaN },
  ])
    assert.throws(() => validate(p));
  for (const t of [
    "Shariah momentum",
    "momentum with RSI",
    "momentum with stop loss",
    "buy gold",
    "short trend",
    "trade 2025",
    "monthly reversal top 8",
    "trend and momentum",
    "momentum 30-day 50-day",
  ])
    assert.throws(() => interpret(t));
});
test("MCP research prompts distinguish short-term horizons and CAGR goals from unsupported orders", () => {
  for (const prompt of [
    "Private short-term momentum research targeting 40% CAGR: top 3 stocks, weekly.",
    "Private 30-day momentum search aiming for 40% historical CAGR.",
    "Short term trend strategy with 25% annualized return goal.",
  ]) assert.doesNotThrow(() => guard(prompt));
  for (const prompt of [
    "Short 3 stocks with leverage.",
    "Buy SPY options with a 40% profit target.",
    "Use a 5% stop loss.",
    "Intraday momentum strategy.",
  ]) assert.throws(() => guard(prompt));
});
test("fees distinguish order from trade, direction, caps, fractions and FX", () => {
  const sell = fees("sell", [{ qty: 10, price: 100 }]);
  assert.deepEqual(sell, {
    commission: 0.3,
    platform: 0.99,
    duty: 1.12,
    settlement: 0.03,
    sec: 0.03,
    taf: 0.01,
    cat: 0.01,
    slippage: 0.5,
  });
  const split = fees("buy", [
    { qty: 5, price: 100 },
    { qty: 5, price: 100 },
  ]);
  assert.equal(split.platform, 0.99);
  assert.equal(split.commission, 0.3);
  assert.equal(split.duty, 1.34);
  assert.equal(split.sec, 0);
  const small = fees("sell", [{ qty: 0.25, price: 10 }]);
  assert.equal(small.platform, 0.03);
  assert.equal(small.commission + small.sec + small.taf + small.settlement, 0);
  const big = fees("sell", [{ qty: 100000, price: 10 }]);
  assert.equal(big.taf, 9.79);
  assert.equal(big.duty, 222.23);
  assert.throws(() => fees("buy", []));
});
// Synthetic unit-test fixtures only, never loaded by the service.
const bars = [];
for (let t = Date.UTC(2017, 0, 1); t < Date.UTC(2025, 0, 1); t += 86400000) {
  const d = new Date(t);
  if ([0, 6].includes(d.getUTCDay())) continue;
  const i = bars.length;
  bars.push({
    d: d.toISOString().slice(0, 10),
    spx: 100 + i / 40,
    quotes: Object.fromEntries(
      symbols.map((s, j) => {
        const p = 100 + 15 * Math.sin(i / 23 + j) + i * 0.01;
        return [s, [p, p + 1, p - 1, p, 1e6]];
      }),
    ),
  });
}
const run = simulate(plan, bars);
test("timing, no future leakage, costs, cash, ledger, CSV and missing bars", () => {
  const { curve, trades, costs } = run.report;
  assert.ok(trades.length > 10);
  assert.equal(csv(trades).split("\r\n").length, trades.length + 1);
  for (const k of ["net", "gross", "benchmark"]) assert.equal(curve[0][k], 10000);
  assert.ok(Math.abs(curve.at(-1).gross - curve.at(-1).net - total(costs)) < 1e-7);
  let cash = 10000;
  for (const f of run.ledger.fills) {
    const o = run.ledger.orders[f.orderId - 1];
    assert.ok(o.signal < f.time.slice(0, 10));
    cash += f.qty * f.price * (o.side === "buy" ? -1 : 1) - total(f.costs);
    assert.ok(Math.abs(cash - f.cash) < 1e-6 && f.cash >= 0);
  }
  const short = simulate(plan, bars.slice(0, -200));
  assert.deepEqual(curve.slice(0, -200), short.report.curve);
  const bad = structuredClone(bars);
  delete bad[500].quotes.AAPL;
  assert.throws(() => simulate(plan, bad));
});
test("reproducibility, split, paired uncertainty and zero-variance handling", () => {
  assert.deepEqual(run, simulate(plan, bars));
  const v = evaluate(plan, bars, run.report);
  assert.equal(v.train.to, v.test.from);
  assert.equal(
    v.test.n,
    v.years.reduce((s, y) => s + y.n, 0),
  );
  assert.deepEqual(evaluate(plan, bars, run.report), v);
  assert.ok(v.interval[0] <= v.interval[1] && !v.eligible);
  assert.equal(statistics(run.report.curve.map((p) => ({ ...p, net: 10000 }))).sharpe, null);
});
test("paper risk gate fails closed", () => {
  const order = { id: "test", symbol: "AAPL", qty: 1, side: "buy", estimatedDebit: 100 };
  const gate = {
    authorized: true,
    activated: true,
    halted: false,
    marketOpen: true,
    maxQty: 10,
    maxPositions: 1,
    symbols,
  };
  const account = { cash: 100, positions: {} };
  checkPaperIntent(order, gate, account, account);
  for (const change of [
    { activated: false },
    { marketOpen: false },
    { halted: true },
    { authorized: false },
    { maxQty: 0 },
    { maxPositions: 0 },
  ])
    assert.throws(() => checkPaperIntent(order, { ...gate, ...change }, account, account));
  assert.throws(() => checkPaperIntent(order, gate, account, { ...account, cash: 99 }));
});

test("unscreened exploratory research publication is separate from ranking and live orders", () => {
  const v = evaluate(plan, bars, run.report);
  for (const review of [null, "requested", "approved", "withdrawn"]) {
    const status = researchResultStatus(v, review, "exploratory");
    assert.equal(status.officialRanking.eligible, false);
    assert.equal(status.researchPublication.shariahScreeningRequired, false);
    assert.equal(status.researchPublication.reviewStatus, review);
    assert.match(status.researchPublication.policy, /anonymous aggregate statistics.*automatically/);
    assert.equal(status.execution.available, false);
    assert.equal(status.execution.shariahScreeningRequired, true);
    assert.equal("eligible" in status.robustness, false);
    assert.deepEqual(status.robustness.test, v.test);
  }
  assert.equal(scopeResult.publication.shariahScreeningRequiredForResearchPublication, false);
  assert.equal(scopeResult.publication.shariahScreeningRequiredBeforeLiveOrders, true);
});

test("historical leaderboard requires strict validation Sharpe, complete window and closed trades", () => {
  const e = { test: { sharpe: 1.0001, n: 720, from: "2021-12-31", to: "2024-12-31" }, trades: 30 };
  assert.equal(qualification(e).qualifies, true);
  for (const sharpe of [1, 0.99, null, NaN, Infinity]) assert.equal(qualification({...e,test:{...e.test,sharpe}}).qualifies,false);
  assert.equal(qualification({...e,trades:29}).qualifies,false);
  for (const test of [{...e.test,n:719},{...e.test,from:"2022-01-03"},{...e.test,to:"2024-12-30"}]) assert.equal(qualification({...e,test}).qualifies,false);
  const v={...e,eligible:false};
  assert.equal(researchResultStatus(v,null,"exploratory").researchPublication.status,"private");
  assert.equal(researchResultStatus(v,"requested","exploratory").researchPublication.status,"not_listed_duplicate_or_prior_private_policy");
  assert.equal(researchResultStatus(v,"requested","exploratory",true).researchPublication.status,"published");
  assert.equal(researchResultStatus({...v,trades:23},"requested","exploratory").researchPublication.status,"not_qualified");
});
test("automation clearance fails closed without an exact reviewed version", () => {
  const conf={dataset,digest:"a".repeat(64),engine,methodology,costModel:model.id,reviewReference:"synthetic-test-only"};
  for (const raw of [undefined,"","{}", "invalid", JSON.stringify({...conf,digest:"bad"}),JSON.stringify({...conf,reviewReference:" "}),JSON.stringify({...conf,engine:"other"})]) assert.equal(clearance(raw),null);
  assert.equal(clearance(JSON.stringify(conf)).digest,conf.digest);
});

test("calendar-year winner: exact completed-year returns, next-open orders and fixed annual cadence", () => {
  const annual = interpret("previous year winner top 1");
  assert.deepEqual(annual, {signal:"annual_winner",lookback:252,positions:1,interval:252});
  assert.equal(interpret("annual winner top 3").positions,3);
  assert.equal(interpret("previous calendar year winner top 5").positions,5);
  for(const p of [{...annual,interval:63},{...annual,lookback:200},{...plan,lookback:252}]) assert.throws(()=>validate(p));
  // All invented prices. Winner is AAPL in 2018, AMZN in 2019; 2020 all lose.
  const f=structuredClone(bars);
  const end = {2017:100,2018:200,2019:100,2020:80,2021:100,2022:110,2023:120,2024:130};
  for(const b of f) {
    const y=+b.d.slice(0,4);
    for(const s of symbols) {
      const p=s==="AAPL" ? end[y] : s==="AMZN" ? (y===2017?100:y===2018?120:y===2019?240:y===2020?180:200) : 100;
      b.quotes[s]=[p,p+1,p-1,p,1e6];
    }
  }
  const a=simulate(annual,f);
  assert.equal(a.report.engine,"calendar-1.0");
  assert.equal(a.report.curve[0].date,f.filter(b=>b.d.startsWith("2018")).at(-1).d);
  assert.equal(a.ledger.orders[0].ticker,"AAPL");
  assert.equal(a.ledger.orders[0].signal,a.report.curve[0].date);
  assert.equal(a.ledger.fills[0].time.slice(0,10),f.find(b=>b.d.startsWith("2019")).d);
  const second=a.ledger.orders.find(o=>o.side==="buy"&&o.signal.startsWith("2019"));
  assert.equal(second.ticker,"AMZN");
  for(const o of a.ledger.orders) assert.equal(o.signal,f.filter(b=>b.d.startsWith(o.signal.slice(0,4))).at(-1).d);
  for(const fill of a.ledger.fills) assert.ok(fill.cash>=0&&Number.isInteger(fill.qty));
  const truncated=simulate(annual,f.slice(0,-200));
  assert.deepEqual(truncated.report.curve,a.report.curve.slice(0,-200));
  const v=evaluate(annual,f,a.report);
  assert.equal(v.sensitivity.length,0);
  assert.equal(qualification(v).qualifies,false);
  assert.equal(a.report.spec.name,"Previous-year winner · Top 1");
});

import { annualPaperReplay, annualPaperArguments } from "../src/lib/strategies/annual-paper.ts";
test("annual paper replay preserves annual end equity and fees with sparse bars", () => {
  const sparse = bars.filter((b,i) => i===0 || i===bars.length-1 || b.d.slice(0,4)!==bars[i-1].d.slice(0,4) || b.d.slice(0,4)!==bars[i+1].d.slice(0,4));
  for (const capital of [100,1000,10000,100000]) for (const positions of [1,3,5]) {
    const full = simulate({signal:"annual_winner",lookback:252,interval:252,positions},bars,model.bps,capital);
    const replay=annualPaperReplay(sparse,{capitalUsd:capital,positions});
    assert.equal(replay.finalEquityUsd, Math.round(full.report.curve.at(-1).net * 100)/100);
    assert.equal(replay.costsUsd, Math.round(total(full.report.costs)*100)/100);
    assert.deepEqual(replay.yearEnds.map(p=>p.equityUsd), full.report.curve.filter((p,i,a)=>i===a.length-1 || p.date.slice(0,4)!==a[i+1].date.slice(0,4)).map(p=>Math.round(p.net*100)/100));
    assert.equal(replay.simulatedFills, full.ledger.fills.length);
    assert.equal("sharpe" in replay, false);
  }
  assert.throws(()=>annualPaperArguments({capitalUsd:0}));
  assert.throws(()=>annualPaperArguments({positions:6}));
  assert.throws(()=>annualPaperArguments({broker:"live"}));
  assert.throws(()=>annualPaperReplay(sparse.slice(1),{}));
});

test("public contributor pseudonyms are normalised and constrained", () => {
  assert.equal(normalizeContributorName(" Azkal "), "azkal");
  for (const invalid of [null, 123, "", "ab", "a".repeat(25), "name@example.com", "<script>", "hello world", "admin", "Anonymous"]) assert.equal(normalizeContributorName(invalid), null);
});

test("public report rebases validation only and excludes private fields", async () => {
  const {publicPerformance}=await import("../src/lib/strategies/public-performance.ts");
  const points=Array.from({length:37},(_,i)=>{
    const date=new Date(Date.UTC(2022, i, 0)).toISOString().slice(0,10);
    return {date,net:20000+i*1000,benchmark:15000+i*500,ticker:"PRIVATE",gross:999999};
  });
  const input={points,startCosts:200,endCosts:600};
  const summary=publicPerformance(input,"2021-12-31","2024-12-31");
  assert.ok(summary);
  assert.equal(summary.curve.length,37);
  assert.deepEqual(summary.curve[0],{date:"2021-12-31",net:10000,benchmark:10000});
  assert.equal(summary.curve.at(-1).net,28000);
  assert.equal(summary.costs,200);
  assert.deepEqual(summary.annual.map(a=>a.year),["2022","2023","2024"]);
  assert.ok(Math.abs(summary.annual[0].net-.6)<1e-10);
  assert.ok(Math.abs(summary.annual.reduce((v,a)=>v*(1+a.net),1)-1-summary.totalReturn)<1e-10);
  assert.ok(!JSON.stringify(summary).includes("PRIVATE"));
  assert.equal(publicPerformance({...input,points:points.slice(1)},"2021-12-31","2024-12-31"),null);
  assert.equal(publicPerformance({...input,endCosts:null},"2021-12-31","2024-12-31"),null);
});
