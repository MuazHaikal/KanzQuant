import { pct, num, type Plan, type Metrics } from "@/lib/strategies/spec";
export const title = (p: Plan) => p.signal === "annual_winner" ? "Previous-Year Winner" : p.lookback + "-Day " + p.signal[0].toUpperCase() + p.signal.slice(1);
export const cadence = (n:number) => n === 252 ? "Annual" : n === 21 ? "Monthly" : n === 5 ? "Weekly" : "Quarterly";
export const tone = (n:number) => n > 0 ? "kq-gain" : n < 0 ? "kq-loss" : "";
export function MetricsRow({m, full=false}: {m: Pick<Metrics,"cagr"|"mdd"|"sharpe"> & Partial<Metrics>; full?:boolean}) {
  return <dl className="kq-stats">
    <div><dt title="Annualised compound return after fees">CAGR</dt><dd className={tone(m.cagr)}>{pct(m.cagr)}</dd></div>
    <div><dt title="Maximum peak-to-trough loss after fees">Drawdown</dt><dd className={tone(m.mdd)}>{pct(m.mdd)}</dd></div>
    <div><dt title="Annualised Sharpe ratio after fees">Sharpe</dt><dd>{num(m.sharpe)}</dd></div>
    {full && <><div><dt>Win rate</dt><dd>{pct(m.win ?? null)}</dd></div>
    <div><dt>Closed trades</dt><dd>{m.count}</dd></div>
    <div><dt>Profit factor</dt><dd>{num(m.factor ?? null)}</dd></div></>}
  </dl>;
}

