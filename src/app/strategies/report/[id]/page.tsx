import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { cookieName, loadReport, browserOwner, loadPublishedPerformance } from "@/lib/strategies/store";
import { googleCustomerCookie } from "@/lib/strategies/google-account";
import { num, pct } from "@/lib/strategies/spec";
import { total } from "@/lib/strategies/cost";
import { MetricsRow, title, cadence, tone } from "../../display";
import { ArrowLeft } from "lucide-react";
import { Chart } from "../../[id]/chart";
import { PublicPerformance } from "./public-performance";
import { Trades } from "../../[id]/trades";
export const metadata = { title: "Strategy report | KanzQuant", robots: { index: false } };
export default async function Strategy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const jar = await cookies();
  const row = await loadReport(id, await browserOwner(jar.get(googleCustomerCookie)?.value,jar.get(cookieName)?.value));
  if (!row) {
    const summary = await loadPublishedPerformance(id);
    if (!summary) notFound();
    return <article className="kq-report">
      <nav className="kq-secondary" aria-label="Strategy navigation"><Link href="/strategies/leaderboard"><ArrowLeft size={15}/> Leaderboard</Link></nav>
      <PageHeader title={summary.name} updatedAt={summary.finished}/>
      <p>Contributor: {summary.contributor} · 2022–24 validation · US 10 (retrospective) · Historical backtest, after costs</p>
      <MetricsRow m={summary.metrics}/>
      <p>{summary.closedTrades} closed validation trades · {summary.sessions} daily returns</p>
      {summary.performance && <PublicPerformance performance={summary.performance}/> }
      <p>Repeated trials and survivor selection limit interpretation; not independently validated or Shariah-screened.</p>
      <p>Strategy rules and individual trades remain private.</p>
      <Link href="/strategies/methodology">Methodology</Link>
    </article>;
  }
  const { report: r, metrics: m, robustness: v } = row;
  if (!m) notFound();
  const { curve, spec: s, model } = r;
  const years = [...new Set(curve.map((p) => p.date.slice(0, 4)))].filter(y => s.signal !== "annual_winner" || y !== curve[0].date.slice(0,4));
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
    <Chart curve={curve}/>
    <div className="kq-columns">
      <section><h2>Annual returns</h2>
        <table><thead><tr><th>Year</th><th>After fees</th><th>S&amp;P 500</th></tr></thead>
        <tbody>{annual.map(a=><tr key={a.year}><td>{a.year}</td><td className={tone(a.net)}>{pct(a.net)}</td><td className={tone(a.benchmark)}>{pct(a.benchmark)}</td></tr>)}</tbody></table>
      </section>
      <section><h2>Strategy rules</h2>
        <table className="kq-pairs"><tbody>{[
          ["Signal",s.signal],["Lookback",s.signal==="annual_winner"?"Previous calendar year":s.lookback+" sessions"],["Selection","Top "+s.positions+(s.signal==="annual_winner"?" prior-year returns":" positive scores")],["Review",s.signal==="annual_winner"?"First trading session of year":"Every "+s.interval+" sessions"],
          ["New positions","1/"+s.positions+" of equity"],["Execution","Next open · whole shares"],["Exit","Outside selection"],["Initial capital","USD "+s.capital.toLocaleString("en-US")]
        ].map(([k,val])=><tr key={k}><th>{k}</th><td>{val}</td></tr>)}</tbody></table>
      </section>
      <section><div className="kq-line"><h2>Validation · 2022–24</h2><span>{v.eligible ? "Eligible" : "Unranked"}</span></div>
        <MetricsRow m={v.test}/>
        <table><thead><tr><th>Scenario</th><th>CAGR</th></tr></thead><tbody>
          {[...v.sensitivity,{lookback:s.lookback,cagr:v.test.cagr}].sort((a,b)=>a.lookback-b.lookback).map(a=><tr key={a.lookback}><td>{s.signal==="annual_winner"?"Calendar-year winner":a.lookback+"-day "+s.signal}</td><td>{pct(a.cagr)}</td></tr>)}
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

