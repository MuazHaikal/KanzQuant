import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { listings } from "@/lib/strategies/store";
import { Leaderboard } from "../leaderboard";
export const metadata = { title: "Leaderboard | KanzQuant" };
export const dynamic = "force-dynamic";

export default async function Strategies() {
  const rows = await listings().catch(() => null);
  return <>
    <div className="kq-line">
      <PageHeader title="Leaderboard" updatedAt={rows?.map(r=>r.finished).sort().at(-1)} />
      <Link className="kq-connect-action kq-leaderboard-action" href="/strategies/ai">Test with AI</Link>
    </div>
    {rows ? <Leaderboard rows={rows}/> : <p role="alert">Published strategies are temporarily unavailable.</p>}
  </>;
}
