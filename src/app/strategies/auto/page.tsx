import Link from "next/link";
import { cookies } from "next/headers";
import { PageHeader } from "@/components/page-header";
import { customerSessionOwner, googleCustomerCookie, googleAuthConfig } from "@/lib/strategies/google-account";
import { getDemo, type Demo } from "@/lib/strategies/paper-demo-store";
import { dollars } from "@/lib/strategies/paper-demo";
import { listings } from "@/lib/strategies/store";
export const metadata={title:"KanzQuant Auto | KanzQuant"};
function Action({action,label}:{action:string;label:string}) {
  return <form method="post" action="/api/strategies/auto"><button name="action" value={action}>{label}</button></form>;
}
export default async function Auto({searchParams}:{searchParams:Promise<{status?:string}>}) {
  const config=googleAuthConfig(), {status}=await searchParams;
  const rows=await listings().catch(()=>null);
  let owner:string|null=null, demo:Demo|undefined, unavailable=false;
  try {
    if(config) owner=await customerSessionOwner((await cookies()).get(googleCustomerCookie)?.value);
    if(owner) demo=await getDemo(owner);
  } catch { unavailable=true; }
  const state=demo?.state;
  return <section className="kq-report">
    <div className="kq-line"><PageHeader title="KanzQuant Auto" updatedAt={state?.last}/><Link href="/strategies/leaderboard">Leaderboard</Link></div>
    <h2>Ranked strategies</h2>
    <p>{rows===null?"Leaderboard temporarily unavailable.":rows.length===0?"No published research summaries yet.":rows.length+" historical research summaries available on the leaderboard."} Automatic following of real strategies requires a cleared forward market-data source and execution rights. No live orders or payments.</p>
    <h2>Paper automation demo</h2>
    <p>Fictional instruments and prices only. This demonstration is not a backtest or forward performance of a ranked strategy. Once started, the server checks daily using the existing scheduled worker; delayed runs skip missed days.</p>
    {status==="invalid" && <p role="alert">Enter a whole USD amount from 100 to 100,000 and confirm simulation.</p>}
    {(unavailable||status==="unavailable") && <p role="alert">Demo unavailable or state changed. Refresh and try later.</p>}
    {!config ? <p>Sign-in is unavailable in this environment.</p>:!owner ? <p><Link href="/strategies/access">Sign in with Google</Link> to start your private demo. No subscription required.</p>:!unavailable && <>
      {state && demo && <>
        <div className="kq-line"><strong>{demo.status==="active"?"Active":demo.status==="paused"?"Paused":"Stopped"}</strong><span>{demo.status==="active"?"Next eligible UTC day: "+demo.next_day:"No further automatic evaluations"}</span></div>
        <dl><div><dt>Virtual equity</dt><dd>{dollars(state.nav)}</dd></div><div><dt>Cash</dt><dd>{dollars(state.cash)}</dd></div><div><dt>Demo P/L</dt><dd>{dollars(state.nav-state.initial)}</dd></div></dl>
        <p>Last evaluation: {state.last??"Pending"} · {demo.version}</p>
        <div className="kq-tools">
          {demo.status==="active"&&<Action action="pause" label="Pause"/>}
          {demo.status==="paused"&&<Action action="resume" label="Resume"/>}
          {demo.status!=="stopped"&&<Action action="stop" label="Stop"/>}
        </div>
        <h2>Virtual holding</h2>
        <p>{state.holding?state.holding.asset+" · "+state.holding.qty+" shares":"Cash only"}{demo.status==="stopped"?" · Frozen at last evaluation":""}</p>
        <h2>Simulated fills</h2>
        <p>Last {state.fills.length} of {state.fillCount} fills · Synthetic fee: USD 1 + 5 basis points per fill</p>
        <div className="kq-scroll" tabIndex={0} role="region" aria-label="Simulated fills"><table><thead><tr><th>Day</th><th>Asset</th><th>Side</th><th>Qty</th><th>Price</th><th>Fee</th></tr></thead><tbody>
          {state.fills.length?state.fills.slice().reverse().map((fill,i)=><tr key={i}><td>{fill.day}</td><td>{fill.asset}</td><td>{fill.side}</td><td>{fill.qty}</td><td>{dollars(fill.price)}</td><td>{dollars(fill.fee)}</td></tr>):<tr><td colSpan={6}>No fills yet.</td></tr>}
        </tbody></table></div>
      </>}
      {(!demo || demo.status==="stopped")&&<form method="post" action="/api/strategies/auto" className="kq-paper-form">
        <label htmlFor="paper-capital">Virtual capital (USD)</label><input id="paper-capital" name="capital" type="number" min={100} max={100000} step={1} defaultValue={1000} required/>
        <label className="kq-line"><input type="checkbox" name="consent" value="yes" required/>I understand this uses fictional data only.</label>
        <button name="action" value="start" className="kq-connect-action">{demo?"Replace stopped demo":"Start paper demo"}</button>
      </form>}
    </>}
  </section>;
}
