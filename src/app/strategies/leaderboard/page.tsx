import Link from "next/link";
import { billingConfig } from "@/lib/strategies/billing";
import { PageHeader } from "@/components/page-header";
import { listings } from "@/lib/strategies/store";
import { Leaderboard } from "../leaderboard";
export const metadata = { title: "Leaderboard | KanzQuant" };
export default async function Strategies() {
  const rows = await listings().catch(() => null);
  return (
    <>
      <div className="kq-line">
        <PageHeader title="Leaderboard" updatedAt={rows?.[0]?.finished} />
        <div className="kq-tools">
          {billingConfig() && process.env.KQ_GOOGLE_CLIENT_ID && process.env.KQ_GOOGLE_CLIENT_SECRET && <Link href="/strategies/access">KanzQuant Pro</Link>}
          <Link className="kq-quiet" href="/strategies#new">New research</Link>
        </div>
      </div>
      {rows ? (
        <Leaderboard rows={rows} />
      ) : (
        <p role="alert">Published strategies are temporarily unavailable.</p>
      )}
    </>
  );
}
