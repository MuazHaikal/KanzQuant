// https://www.moomoo.com/my/support/topic9_136 (MY, US NMS shares, April 2026 SEC rate)
// Per-order charges once per trading day. Regulatory and duty charges per execution.
export const model = {
  id: "moomoo-my-us-2026.04-v1",
  myr: 4.5,
  bps: 5,
  source: "https://www.moomoo.com/my/support/topic9_136",
};
export type Fill = { price: number; qty: number };
export const empty = () => ({
  commission: 0,
  platform: 0,
  duty: 0,
  settlement: 0,
  sec: 0,
  taf: 0,
  cat: 0,
  slippage: 0,
});
export type Costs = ReturnType<typeof empty>;
export const total = (c: Costs) => Object.values(c).reduce((a, b) => a + b, 0);
const ceil = (x: number) => Math.ceil(x * 100 - 1e-9) / 100;
export function combine(...items: Costs[]) {
  const c = empty();
  for (const item of items) for (const k of Object.keys(c) as (keyof Costs)[]) c[k] += item[k];
  return c;
}
export function fees(side: "buy" | "sell", fills: Fill[], bps = model.bps, fx = model.myr) {
  if (
    !fills.length ||
    !Number.isFinite(fx) ||
    fx <= 0 ||
    !Number.isFinite(bps) ||
    bps < 0 ||
    fills.some((f) => !(f.price > 0 && f.qty > 0 && Number.isFinite(f.price * f.qty)))
  )
    throw Error("Invalid execution");
  const c = empty(),
    amount = fills.reduce((s, f) => s + f.price * f.qty, 0),
    fraction = fills.reduce((s, f) => s + f.qty, 0) < 1;
  c.commission = fraction ? 0 : ceil(amount * 0.0003);
  c.platform = fraction ? Math.min(0.99, ceil(amount * 0.0099)) : 0.99;
  for (const { price, qty } of fills) {
    const x = price * qty;
    c.duty += ceil(Math.min(1000, Math.ceil((x * fx) / 1000 - 1e-10)) / fx);
    c.cat += ceil(qty * 0.000003);
    if (!fraction) {
      c.settlement += ceil(Math.min(qty * 0.003, x * 0.01));
      if (side === "sell") {
        c.sec += Math.max(0.01, ceil(x * 0.0000206));
        c.taf += Math.min(9.79, Math.max(0.01, ceil(qty * 0.000195)));
      }
    }
  }
  c.slippage = (amount * bps) / 10000;
  return c;
}
