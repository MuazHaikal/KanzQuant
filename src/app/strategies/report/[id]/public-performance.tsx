import { num, pct } from "@/lib/strategies/spec";
import type { publicPerformance } from "@/lib/strategies/public-performance";
import { tone } from "../../display";

export function PublicPerformance({performance:p}:{performance:NonNullable<ReturnType<typeof publicPerformance>>}) {
  const {curve,annual,costs,totalReturn}=p;
  const low=Math.min(...curve.flatMap(v=>[v.net,v.benchmark]));
  const high=Math.max(...curve.flatMap(v=>[v.net,v.benchmark]));
  const range=high-low||1, h=220;
  const start=Date.parse(curve[0].date), end=Date.parse(curve.at(-1)!.date);
  const x=(date:string)=>1000*(Date.parse(date)-start)/(end-start);
  const y=(value:number)=>h*(high-value)/range;
  const usd=(n:number)=>n.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
  return <>
    <div className="kq-line"><h2>Portfolio performance</h2></div>
    <div className="kq-balance">{usd(curve.at(-1)!.net)} <span className={tone(totalReturn)}>{totalReturn>0?"+":""}{pct(totalReturn)}</span></div>
    <div className="kq-tools kq-legend"><b style={{color:"var(--site-link)"}}>After fees {usd(curve.at(-1)!.net)}</b><span>S&amp;P 500 {usd(curve.at(-1)!.benchmark)}</span></div>
    <div className="kq-plot" style={{height:h}}>
      {[0,.5,1].map(t=><small key={t} style={{top:t*100+"%"}}>{usd(high-t*range)}</small>)}
      <svg role="img" aria-label="Month-end hypothetical portfolio value after fees compared with the S&P 500 price index, both starting at $10,000" viewBox={`0 0 1000 ${h}`} preserveAspectRatio="none">
        {[0,h/2,h].map(t=><line key={t} x2={1000} y1={t} y2={t} stroke="var(--line)"/>)}
        <polyline points={curve.map(v=>x(v.date)+","+y(v.benchmark)).join(" ")} stroke="var(--muted)" strokeDasharray="4 3" strokeWidth="1.5" vectorEffect="non-scaling-stroke" fill="none"/>
        <polyline points={curve.map(v=>x(v.date)+","+y(v.net)).join(" ")} stroke="var(--site-link)" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none"/>
      </svg>
    </div>
    <div className="kq-axis"><span>{curve[0].date.slice(0,4)} year-end</span>{annual.map(a=><span key={a.year}>{a.year}</span>)}</div>
    <p>Month-end values · Normalized to $10,000 at validation start · Price returns</p>
    <div className="kq-columns">
      <section><h2>Annual returns</h2>
        <table><thead><tr><th>Year</th><th>After fees</th><th>S&amp;P 500</th></tr></thead>
        <tbody>{annual.map(a=><tr key={a.year}><td>{a.year}</td><td className={tone(a.net)}>{pct(a.net)}</td><td className={tone(a.benchmark)}>{pct(a.benchmark)}</td></tr>)}</tbody></table>
      </section>
      <section><h2>Transaction costs</h2>
        <div className="kq-balance">${num(costs)}</div>
        <p>Estimated fees and slippage during validation, scaled to $10,000 starting equity. Already deducted from returns.</p>
      </section>
    </div>
  </>;
}
