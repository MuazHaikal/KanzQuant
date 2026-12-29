// Synthetic automation only: no real tickers, market data, orders or strategy inventory.
export const demoVersion = "synthetic-daily-v1";
const assets = ["DEMO-A", "DEMO-B", "DEMO-C"] as const;
type Asset = typeof assets[number];
export type Fill = { day: string; asset: Asset; side: "buy" | "sell"; qty: number; price: number; fee: number };
export type PaperState = { initial: number; cash: number; holding: { asset: Asset; qty: number } | null; nav: number; peak: number; last: string | null; fills: Fill[]; fillCount: number };
export const utcDay = (d = new Date()) => d.toISOString().slice(0,10);
export function nextDay(day: string) {
  return utcDay(new Date(Date.parse(day + "T00:00:00Z") + 86400000));
}
export function initialState(dollars: number): PaperState {
  if (!Number.isSafeInteger(dollars) || dollars < 100 || dollars > 100000) throw Error("Capital must be a whole USD amount from 100 to 100,000.");
  const cents = dollars * 100;
  return { initial: cents, cash: cents, holding: null, nav: cents, peak: cents, last: null, fills: [], fillCount: 0 };
}
// Deterministic bounded synthetic price in cents, unrelated to any real instrument.
function price(asset: Asset, session: number) {
  const n = assets.indexOf(asset);
  return Math.round(5000 + n * 1700 + 1300 * Math.sin(session * .24 + n * 2.1) + 500 * Math.sin(session * .53 + n));
}
function fee(value: number) { return 100 + Math.ceil(value * .0005); }
export function stepPaper(state: PaperState, day: string): PaperState {
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || utcDay(new Date(day + "T00:00:00Z")) !== day) throw Error("Invalid demo day");
  if (state.last && day <= state.last) return state;
  const session = Date.parse(day + "T00:00:00Z") / 86400000;
  const next: PaperState = { ...state, holding: state.holding && {...state.holding}, fills: [...state.fills], last: day };
  // Rank by synthetic five-day return ending yesterday, then fill at today's synthetic price.
  const ranked = assets.map(asset => ({asset, score: price(asset,session-1)/price(asset,session-6)-1}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score || a.asset.localeCompare(b.asset));
  const winner = ranked[0]?.asset;
  function record(asset: Asset, side: Fill["side"], qty: number, px: number, charge: number) {
    next.fills.push({day,asset,side,qty,price:px,fee:charge});
    next.fillCount++;
  }
  if (next.holding && next.holding.asset !== winner) {
    const {asset,qty} = next.holding, px=price(asset,session), cost=fee(px*qty);
    next.cash += px*qty-cost; record(asset,"sell",qty,px,cost); next.holding=null;
  }
  if (!next.holding && winner) {
    const px=price(winner,session);
    let qty=Math.max(0, Math.floor((next.cash-100)/(px*1.0005)));
    while(qty>0 && px*qty+fee(px*qty)>next.cash) qty--;
    if(qty>0) { const cost=fee(px*qty); next.cash-=px*qty+cost; next.holding={asset:winner,qty}; record(winner,"buy",qty,px,cost); }
  }
  next.nav=next.cash+(next.holding?next.holding.qty*price(next.holding.asset,session):0);
  next.peak=Math.max(next.peak,next.nav);
  next.fills=next.fills.slice(-30);
  return next;
}
export function dollars(cents: number) { return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100); }
