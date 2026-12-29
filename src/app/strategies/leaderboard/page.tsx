import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { listings } from "@/lib/strategies/store";
import { Leaderboard } from "../leaderboard";
export const metadata = { title: "Leaderboard | KanzQuant" };
export default async function Strategies() {
  const rows = await listings().catch(() => null);
  return (
    <>
      <div className="kq-line">
        <PageHeader title="Leaderboard" updatedAt={rows?.map(r=>r.finished).sort().at(-1)} />
        <div className="kq-tools"><Link href="/strategies/auto">KanzQuant Auto</Link><Link className="kq-quiet" href="/strategies#new">New research</Link></div>
      </div>
      {rows ? (
        <Leaderboard rows={rows} />
      ) : (
        <p role="alert">Published strategies are temporarily unavailable.</p>
      )}
    </>
  );
}
