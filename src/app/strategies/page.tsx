import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { listings } from "@/lib/strategies/store";
import { Leaderboard } from "./leaderboard";
export const metadata = { title: "Strategies | KanzQuant" };
export default async function Strategies() {
  const rows = await listings().catch(() => null);
  return (
    <>
      <div className="kq-line">
        <PageHeader title="Strategies" updatedAt={rows?.[0]?.finished} />
        <Link className="kq-new" href="/strategies/research#new">+ New Research</Link>
      </div>
      {rows ? (
        <Leaderboard rows={rows} />
      ) : (
        <p role="alert">Published strategies are temporarily unavailable.</p>
      )}
    </>
  );
}
