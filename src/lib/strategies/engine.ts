import { combine, empty, fees, model, total, type Costs } from "./cost.ts";
import { symbols, engine, calendarEngine, methodology, specification, type Plan, type Metrics } from "./spec.ts";
export type Bar = {
  d: string;
  spx: number;
  quotes: Record<string, [number, number, number, number, number]>;
};
export type Point = { date: string; net: number; gross: number; benchmark: number; drawdown: number };
type Order = {
  id: number;
  ticker: string;
  side: "buy" | "sell";
  signal: string;
  qty: number;
  reason: string;
  status: "filled" | "rejected";
};
type Execution = { orderId: number; time: string; qty: number; price: number; costs: Costs; cash: number };
type Trade = {
  ticker: string;
  entry: string;
  exit: string;
  buy: number;
  sell: number;
  qty: number;
  sessions: number;
  gross: number;
  costs: Costs;
  net: number;
  entryReason: string;
  exitReason: string;
};
type Lot = { fill: Execution; index: number; reason: string };
export function score(bars: Bar[], i: number, s: string, p: Plan) {
  const close = (j: number) => bars[j].quotes[s][3];
  if (p.signal === "annual_winner") {
    const year = Number(bars[i].d.slice(0, 4));
    let j = i - 1;
    while (j >= 0 && Number(bars[j].d.slice(0, 4)) === year) j--;
    if (j < 0 || Number(bars[j].d.slice(0, 4)) !== year - 1) throw Error("Missing previous year-end");
    const end = close(i), beginning = close(j);
    if (!Number.isFinite(end) || end <= 0 || !Number.isFinite(beginning) || beginning <= 0) throw Error("Invalid year-end price");
    return end / beginning - 1;
  }
  if (p.signal === "trend") {
    let sum = 0;
    for (let j = i - p.lookback + 1; j <= i; j++) sum += close(j);
    return close(i) / (sum / p.lookback) - 1;
  }
  return (p.signal === "momentum" ? 1 : -1) * (close(i) / close(i - p.lookback) - 1);
}
export function statistics(curve: Point[]) {
  const r = curve.slice(1).map((p, i) => p.net / curve[i].net - 1);
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1));
  const first = curve[0],
    last = curve.at(-1)!;
  const years = (Date.parse(last.date) - Date.parse(first.date)) / 31557600000;
  return {
    cagr: (last.net / first.net) ** (1 / years) - 1,
    mdd: Math.min(...curve.map((p) => p.drawdown)),
    sharpe: sd > 1e-12 ? (mean / sd) * Math.sqrt(252) : null,
  };
}
export function simulate(plan: Plan, bars: Bar[], bps = model.bps, capital = 10000) {
  if (!Number.isInteger(capital) || capital < 100 || capital > 100000) throw Error("Invalid virtual capital");
  const p = { ...specification(plan), capital };
  const annual = p.signal === "annual_winner";
  // 2017 is the first available year-end; 2018 return can first be traded in 2019.
  const start = annual ? bars.findIndex((b) => b.d >= "2019-01-01") - 1 : bars.findIndex((b) => b.d >= "2018-01-01");
  if (start < (annual ? 1 : p.lookback) || bars.length <= start + 2 || bars.length > 2200 || bars.at(-1)!.d > "2024-12-31")
    throw Error("Invalid sample");
  const orders: Order[] = [],
    fills: Execution[] = [],
    trades: Trade[] = [],
    curve: Point[] = [];
  const book = new Map<string, Lot>();
  let cash = p.capital,
    peak = cash,
    costs = empty();
  const equity = (i: number) =>
    [...book].reduce((v, [s, lot]) => v + lot.fill.qty * bars[i].quotes[s][3], cash);
  for (let i = start; i < bars.length; i++) {
    const day = bars[i];
    if (
      !day.spx ||
      day.d <= bars[i - 1].d ||
      symbols.some((s) => !day.quotes[s] || day.quotes[s].some((x) => !Number.isFinite(x) || x <= 0))
    )
      throw Error("Missing market data");
    // Daily models use fixed prior-close share quantities; calendar model uses a cash-target order.
    if (i > start && (annual ? day.d.slice(0,4) !== bars[i-1].d.slice(0,4) : (i - start - 1) % p.interval === 0)) {
      const prior = bars[i - 1],
        budget = equity(i - 1) / p.positions;
      const ranked = symbols
        .map((s) => ({ s, value: score(bars, i - 1, s, p) }))
        .filter((x) => annual || x.value > 0)
        .sort((a, b) => b.value - a.value || symbols.indexOf(a.s) - symbols.indexOf(b.s))
        .slice(0, p.positions)
        .map((x) => x.s);
      const removed = [...book.keys()].filter((s) => !ranked.includes(s));
      for (const s of [...removed, ...ranked.filter((s) => !book.has(s))]) {
        const lot = book.get(s),
          side = lot ? "sell" : "buy",
          capacity = Math.floor(prior.quotes[s][4] * 0.001);
        const price = day.quotes[s][0];
        let qty = lot ? lot.fill.qty : Math.min(capacity, Math.floor(budget / (annual ? price : prior.quotes[s][3])));
        if (annual && !lot) {
          // Cash-target market order, with fee-aware whole-share sizing at execution.
          qty = Math.min(qty, Math.floor(cash / price));
          while (qty > 0 && price * qty + total(fees("buy", [{price, qty}], bps)) > cash) qty--;
        }
        const reason = lot ? "Left selection" : p.signal + " rank " + (ranked.indexOf(s) + 1);
        const order: Order = {
          id: orders.length + 1,
          ticker: s,
          side,
          signal: prior.d,
          qty,
          reason,
          status: "rejected",
        };
        orders.push(order);
        if (qty <= 0 || qty > capacity || (!lot && book.size >= p.positions)) continue;
        const charges = fees(side, [{ price, qty }], bps);
        const next = cash + (lot ? 1 : -1) * price * qty - total(charges);
        if (next < 0) continue;
        cash = next;
        order.status = "filled";
        const fill = { orderId: order.id, time: day.d + " 09:30 ET", qty, price, costs: charges, cash };
        fills.push(fill);
        costs = combine(costs, charges);
        if (lot) {
          const gross = (price - lot.fill.price) * qty,
            expense = combine(lot.fill.costs, charges);
          trades.push({
            ticker: s,
            entry: lot.fill.time,
            exit: fill.time,
            buy: lot.fill.price,
            sell: price,
            qty,
            sessions: i - lot.index,
            gross,
            costs: expense,
            net: gross - total(expense),
            entryReason: lot.reason,
            exitReason: reason,
          });
          book.delete(s);
        } else book.set(s, { fill, index: i, reason });
      }
    }
    const net = equity(i);
    peak = Math.max(peak, net);
    curve.push({
      date: day.d,
      net,
      gross: net + total(costs),
      benchmark: (p.capital * day.spx) / bars[start].spx,
      drawdown: net / peak - 1,
    });
  }
  const winners = trades.filter((t) => t.net > 0);
  const loss = -trades.reduce((a, t) => a + Math.min(0, t.net), 0);
  const metrics: Metrics = {
    ...statistics(curve),
    count: trades.length,
    win: trades.length ? winners.length / trades.length : null,
    factor: loss ? winners.reduce((a, t) => a + t.net, 0) / loss : null,
  };
  return {
    metrics,
    ledger: { orders, fills, open: Object.fromEntries(book), cash },
    report: {
      curve,
      trades,
      costs,
      model: { ...model, bps },
      engine: annual ? calendarEngine : engine,
      methodology,
      spec: p,
      rejected: orders.filter((o) => o.status === "rejected").length,
      open: book.size,
    },
  };
}
export type Report = ReturnType<typeof simulate>["report"];
export function csv(trades: Trade[]) {
  const rows = trades.map(({ costs, ...t }) => ({ ...t, ...costs, totalCost: total(costs) }));
  const keys = [
    "ticker",
    "entry",
    "exit",
    "buy",
    "sell",
    "qty",
    "sessions",
    "gross",
    "net",
    "entryReason",
    "exitReason",
    ...Object.keys(empty()),
    "totalCost",
  ] as (keyof (typeof rows)[number])[];
  return [keys.join(","), ...rows.map((row) => keys.map((k) => JSON.stringify(row[k])).join(","))].join(
    "\r\n",
  );
}
