import Link from "next/link";
import { cookies } from "next/headers";
import { PageHeader } from "@/components/page-header";
import { browserOwner, cookieName, db, listings, type Listing } from "@/lib/strategies/store";
import { googleCustomerCookie } from "@/lib/strategies/google-account";
import { MIN_SHARPE, MIN_TRADES, MIN_SESSIONS, VALIDATION_FROM, VALIDATION_TO } from "@/lib/strategies/publication";
import { Leaderboard } from "../leaderboard";
export const metadata = { title: "Leaderboard | KanzQuant" };
export const dynamic = "force-dynamic";

// Private preview only: server-derived owner, no request-supplied owner or public API.
// Read the completed summaries directly, without changing a job's publication status.
async function myQualifyingStrategies(owner: string): Promise<Listing[]> {
  return await db()`select id,name,start,"end",universe,finished,metrics,"closedTrades",sessions,cohort,stage
    from (
      select distinct on (j.dataset,j.plan,j.spec) j.id,coalesce(j.spec->>'name','Strategy '||upper(left(j.id::text,8))) as name,
        j.robustness->'test'->>'from' as start,j.robustness->'test'->>'to' as "end",
        'US 10' as universe,j.finished::text as finished,
        jsonb_build_object('cagr',j.robustness->'test'->'cagr','mdd',j.robustness->'test'->'mdd','sharpe',j.robustness->'test'->'sharpe') as metrics,
        (j.robustness->>'trades')::int as "closedTrades",(j.robustness->'test'->>'n')::int as sessions,
        coalesce(j.cohort,j.dataset) as cohort,'Private research' as stage
      from strategy.jobs j
      where j.owner=${owner} and j.status='completed' and j.finished is not null
        and (j.robustness->'test'->>'sharpe')::numeric > ${MIN_SHARPE}
        and (j.robustness->'test'->>'n')::int >= ${MIN_SESSIONS}
        and (j.robustness->>'trades')::int >= ${MIN_TRADES}
        and j.robustness->'test'->>'from' <= ${VALIDATION_FROM}
        and j.robustness->'test'->>'to' >= ${VALIDATION_TO}
      order by j.dataset,j.plan,j.spec,j.finished,j.id
    ) qualified
    order by (metrics->>'sharpe')::numeric desc,id limit 200` as Listing[];
}

export default async function Strategies() {
  const jar = await cookies();
  const owner = await browserOwner(jar.get(googleCustomerCookie)?.value,jar.get(cookieName)?.value).catch(()=>null);
  const [rows, mine] = await Promise.all([
    listings().catch(()=>null),
    owner ? myQualifyingStrategies(owner).catch(()=>null) : Promise.resolve(null),
  ]);
  return (
    <>
      <div className="kq-line">
        <PageHeader title="Leaderboard" updatedAt={[...(rows??[]),...(mine??[])].map(r=>r.finished).sort().at(-1)} />
        <div className="kq-tools"><Link href="/strategies/auto">KanzQuant Auto</Link><Link className="kq-quiet" href="/strategies#new">New research</Link></div>
      </div>
      {owner ? <section>
        <h2>My qualifying strategies</h2>
        {mine===null ? <p role="alert">Your research is temporarily unavailable.</p> : mine.length ? <Leaderboard rows={mine}/> : <p>No qualifying strategies in this workspace yet.</p>}
      </section> : <p><Link href="/strategies/access">Sign in</Link> with your connected workspace to see your qualifying research.</p>}
      <section>
        <h2>Public leaderboard</h2>
        {rows ? <Leaderboard rows={rows}/> : <p role="alert">Published strategies are temporarily unavailable.</p>}
      </section>
    </>
  );
}
