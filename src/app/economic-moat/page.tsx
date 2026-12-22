import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { MoatTable } from "@/components/moat-table";
import { getMoatOverview } from "@/lib/moat-data";
import "../industry-overview/industry-overview.css";
import "./moat.css";

export const metadata: Metadata = { title: "Economic Moat | KanzQuant" };

export default async function EconomicMoat() {
  const { rows, updatedAt } = await getMoatOverview();
  return (
    <section className="moat-overview">
      <PageHeader title="Economic Moat" updatedAt={updatedAt} />
      <MoatTable rows={rows} />
    </section>
  );
}
