import { browserOwner, customerCookie } from "@/lib/strategies/customer";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { cookieName, loadReport, loadReuseSummary, listings } from "@/lib/strategies/store";
import { num, pct } from "@/lib/strategies/spec";
import { total } from "@/lib/strategies/cost";
import { MetricsRow, title, cadence, tone } from "../../display";
import { ArrowLeft } from "lucide-react";
import { canReuse } from "@/lib/strategies/catalogue";
import { ReuseStrategy } from "./reuse";
import { Chart } from "../../[id]/chart";
import { Trades } from "../../[id]/trades";
export const metadata = { title: "Strategy report | KanzQuant", robots: { index: false } };
export default async function Strategy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await browserOwner((await cookies()).get(customerCookie)?.value, (await cookies()).get(cookieName)?.value);
  const row = await loadReport(id, owner);
  if (!row) {
    const reuse = await loadReuseSummary(id, owner);
    if (reuse?.metrics) return <article className="kq-report">
      <nav className="kq-secondary" aria-label="Strategy navigation"><Link href="/strategies/history"><ArrowLeft size={15}/> History</Link></nav>
      <PageHeader title="Protected strategy" updatedAt={reuse.finished}/>
      <MetricsRow m={reuse.metrics} full/>
      <p>Retrospective research · US 10 · Strategy rules and individual trades remain private.</p>
    </article>;
    const publicRow = (await listings()).find(r => r.id === id);
    if (!publicRow) notFound();
    return <article className="kq-report">
      <nav className="kq-secondary" aria-label="Strategy navigation"><Link href="/strategies/leaderboard"><ArrowLeft size={15}/> Leaderboard</Link></nav>
      <PageHeader title={publicRow.name} updatedAt={publicRow.finished}/>
      <p>{publicRow.start}–{publicRow.end} · {publicRow.universe} · {publicRow.stage} · {publicRow.cohort}</p>
      <MetricsRow m={publicRow.metrics}/>
      <ReuseStrategy source={id} allowed={await canReuse(owner, id)}/>
      <p>Subscribers can run cleared strategies; strategy rules and individual trades remain private. This retrospective research does not establish future returns or Shariah compliance.</p>
    </article>;
  }
  const reuseAllowed = await canReuse(owner, id);
  const { report: r, metrics: m, robustness: v } = row;
  if (!m) notFound();
  const { curve, spec: s, model } = r;
  const years = [...new Set(curve.map((p) => p.date.slice(0, 4)))];
  const annual = years.map((year) => {
    const first = curve[Math.max(0, curve.findIndex((p) => p.date.startsWith(year)) - 1)];
    const last = curve.filter((p) => p.date.startsWith(year)).at(-1)!;
    return {
      year,
      gross: last.gross / first.gross - 1,
      net: last.net / first.net - 1,
      benchmark: last.benchmark / first.benchmark - 1,
    };
  });
  const c=r.costs, sum=total(c);
  const breakdown: [string,number][] = [["Stamp duty",c.duty],["Slippage",c.slippage],["Broker & settlement fees",c.platform+c.commission+c.settlement],["Regulatory fees",c.sec+c.cat+c.taf]];
  return <article className="kq-report">
    <nav className="kq-secondary" aria-label="Strategy navigation">
      <Link href="/strategies"><ArrowLeft size={15}/> Chat</Link><Link className="kq-end" href="/strategies/leaderboard">Leaderboard</Link>
    </nav>
    <PageHeader title={title(s)} updatedAt={row.finished}/>
    <p>{years[0]}–{years.at(-1)} · US 10 (retrospective) · Price returns · {cadence(s.interval)} · Top {s.positions}</p>
    <MetricsRow m={m} full/>
    {reuseAllowed && <ReuseStrategy source={id} allowed/>}
    <Chart curve={curve}/>
    <div className="kq-columns">
      <section><h2>Annual returns</h2>
        <table><thead><tr><th>Year</th><th>After fees</th><th>S&amp;P 500</th></tr></thead>
        <tbody>{annual.map(a=><tr key={a.year}><td>{a.year}</td><td className={tone(a.net)}>{pct(a.net)}</td><td className={tone(a.benchmark)}>{pct(a.benchmark)}</td></tr>)}</tbody></table>
      </section>
      <section><h2>Strategy rules</h2>
        <table className="kq-pairs"><tbody>{[
          ["Signal",s.signal],["Lookback",s.lookback+" sessions"],["Selection","Top "+s.positions+" positive scores"],["Review","Every "+s.interval+" sessions"],
          ["New positions","1/"+s.positions+" of equity"],["Execution","Next open · whole shares"],["Exit","Outside selection"],["Initial capital","USD "+s.capital.toLocaleString("en-US")]
        ].map(([k,val])=><tr key={k}><th>{k}</th><td>{val}</td></tr>)}</tbody></table>
      </section>
      <section><div className="kq-line"><h2>Validation · 2022–24</h2><span>{v.eligible ? "Eligible" : "Unranked"}</span></div>
        <MetricsRow m={v.test}/>
        <table><thead><tr><th>Scenario</th><th>CAGR</th></tr></thead><tbody>
          {[...v.sensitivity,{lookback:s.lookback,cagr:v.test.cagr}].sort((a,b)=>a.lookback-b.lookback).map(a=><tr key={a.lookback}><td>{a.lookback}-day {s.signal}</td><td>{pct(a.cagr)}</td></tr>)}
          <tr><td>Double slippage</td><td>{pct(v.stress.cagr)}</td></tr>
        </tbody></table>
      </section>
      <section><div className="kq-line"><h2>Transaction costs</h2><b>${sum.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>
        {breakdown.map(([label,n])=><div className="kq-fee" key={label}><div className="kq-line"><span>{label}</span><span>${num(n)}</span></div>
        <div><i style={{width:(sum?n/sum*100:0)+"%"}}/></div></div>)}
        <a href={model.source}>Moomoo MY</a>
      </section>
    </div>
    <Trades trades={r.trades} id={id}/>
  </article>;
}
