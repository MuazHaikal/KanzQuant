import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { cookieName, loadReport, ownerOf } from "@/lib/strategies/store";
import { num, pct } from "@/lib/strategies/spec";
import { total } from "@/lib/strategies/cost";
import { Chart } from "../../[id]/chart";
import { Trades } from "../../[id]/trades";
export const metadata = { title: "Strategy report | KanzQuant", robots: { index: false } };
export default async function Strategy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await loadReport(id, ownerOf((await cookies()).get(cookieName)?.value));
  if (!row) notFound();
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
  const metrics = {
    "Net CAGR": pct(m.cagr),
    "Drawdown": pct(m.mdd),
    Sharpe: num(m.sharpe),
    "Closed trades": m.count,
    "Win rate": pct(m.win),
    "Profit factor": num(m.factor),
  };
  return (
    <article className="kq-report">
      <div className="kq-line">
        <PageHeader title={s.name} updatedAt={row.finished} />
        <div className="kq-tools"><Link href="/strategies">Research</Link><Link href="/strategies/leaderboard">Leaderboard</Link></div>
      </div>
      <strong>
        {curve[0].date} – {curve.at(-1)!.date} · USD {s.capital.toLocaleString("en-US")} · {s.benchmark}
      </strong>
      <p>
        {row.stage} · Anonymous · {s.membership} Yahoo Chart price history in split-normalised units.
        Dividends excluded. Historical lot sizes and fees can differ. Survivorship bias prevents official
        ranking.
      </p>
      <p>
        {s.universe} · Engine {r.engine} · {r.methodology} · {model.id} · Data SHA-256{" "}
        <code title={row.digest}>{row.digest.slice(0, 12)}</code>
      </p>
      <dl>
        {Object.entries(metrics).map(([k, val]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{val}</dd>
          </div>
        ))}
      </dl>
      <p>
        CAGR is compound annual growth. Drawdown is maximum peak-to-trough loss. Sharpe uses daily net returns,
        zero cash rate and 252 sessions per year. Trade statistics exclude {r.open} open positions marked to
        market.
      </p>
      <Chart curve={curve} />
      <h2>Annual returns</h2>
      <table>
        <thead>
          <tr>
            <th>Year</th>
            <th>Gross</th>
            <th>Net</th>
            <th>SPX</th>
          </tr>
        </thead>
        <tbody>
          {annual.map((a) => (
            <tr key={a.year}>
              <td>{a.year}</td>
              <td>{pct(a.gross)}</td>
              <td>{pct(a.net)}</td>
              <td>{pct(a.benchmark)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Robustness</h2>
      <table>
        <thead>
          <tr>
            <th>Window</th>
            <th>Sessions</th>
            <th>Net return</th>
            <th>SPX</th>
            <th>Sharpe</th>
          </tr>
        </thead>
        <tbody>
          {[v.train, v.test, ...v.years].map((w, i) => (
            <tr key={i}>
              <td>{i === 0 ? "In sample · 2018–21" : i === 1 ? "Validation · 2022–24" : w.to.slice(0, 4)}</td>
              <td>{w.n}</td>
              <td>{pct(w.net)}</td>
              <td>{pct(w.benchmark)}</td>
              <td>{num(w.sharpe)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Rules stay fixed across annual forward windows. Validation includes {v.trades} trades opened and
        closed, {v.blocks} full 21-session blocks. The 95% block bootstrap interval for annualised mean excess
        return is {v.interval.map(pct).join(" to ")}. Repeated research can contaminate this split. No
        untouched holdout or significance claim.
      </p>
      <p>
        Validation CAGR {pct(v.test.cagr)} ·{" "}
        {v.sensitivity.map((a) => a.lookback + " days " + pct(a.cagr)).join(" · ")} · 10 bp slippage{" "}
        {pct(v.stress.cagr)}.
      </p>
      <p>
        Average daily net return by prior 63-session SPX direction ·{" "}
        {v.regimes
          .map((a) => a.label + " (" + a.sessions + ") " + pct(a.sessions ? a.sum / a.sessions : null))
          .join(" · ")}
        .
      </p>
      <p>
        {row.trials} candidate runs through this submission, {row.similar} earlier same signal and cadence,{" "}
        {row.duplicate} exact repeats. Each tests up to two additional lookbacks and a slippage stress.
      </p>
      <h2>Strategy rules · v{s.version}</h2>
      <p>
        {s.hypothesis} {s.indicator} over {s.lookback} sessions. {s.entry} {s.exit} Review every {s.interval}{" "}
        sessions, starting on the first close. N = {s.positions} positions. {s.allocation} {s.execution}.{" "}
        {s.risk} {r.rejected} orders rejected. Sales fund purchases immediately.
      </p>
      <h2>Transaction costs · USD {num(total(r.costs))}</h2>
      <dl>
        {Object.entries(r.costs).map(([k, n]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{num(n)}</dd>
          </div>
        ))}
      </dl>
      <p>
        <a href={model.source}>Moomoo Malaysia US schedule</a> applied retrospectively without promotions. USD
        funded, no FX trades, MYR {model.myr} per USD for stamp duty. Estimated {model.bps} bp slippage per
        side charged in cash. Third-party fees rounded up to cents as an estimate. No contingent SST.
      </p>
      <Trades trades={r.trades} id={id} />
      <h2>Automation</h2>
      <p>Research only. Paper and live order routing are disabled.</p>
    </article>
  );
}
