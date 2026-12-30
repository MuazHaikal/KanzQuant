import { scope, limits, engine, methodology } from "@/lib/strategies/spec";
import { model } from "@/lib/strategies/cost";
import Link from "next/link";
export default function Methodology(){
  return <article className="kq-report kq-method">
    <Link className="kq-quiet" href="/strategies">Chat</Link>
    <h1>Strategy Methodology</h1>
    <h2>Data and scope</h2><p>{limits} {scope} Yahoo price history excludes dividends. The benchmark is the S&amp;P 500 price index.</p>
    <h2>Selection and execution</h2><p>Rank positive scores at the close. Review every 5, 21 or 63 trading sessions. Execute whole shares at the next open. Retained holdings keep their share counts. Cash earns zero.</p>
    <h2>Research limits</h2><p>Up to eight submissions per owner per day. Anonymous browser workspaces use a 180-day browser cookie for access; research remains owner-scoped.</p>
    <h2>Costs</h2><p><a href={model.source}>Moomoo Malaysia US fees</a> are estimated retrospectively. Slippage is {model.bps} basis points per side.</p>
    <h2>Validation</h2><p>Development covers 2018–21 and validation covers 2022–24. Repeated trials and survivor selection limit interpretation. Official ranking is closed. The historical leaderboard admits anonymous derived performance summaries automatically for public-summary submissions when validation Sharpe exceeds 1.0, the full 2022–24 window has at least 720 daily returns, at least 30 validation trades were closed, and the strategy is not an exact duplicate. Public reports show month-end equity and benchmark values and annual returns for validation, plus modeled costs normalized to a $10,000 starting portfolio. Daily charts, exact rules and individual trades remain private. No Shariah screening is required for publication.</p>
    <p>{engine} · {methodology} · {model.id}</p>
  </article>;
}