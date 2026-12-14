import type { Metadata } from "next";
import { IndustryTable } from "@/components/industry-table";
import { PageHeader } from "@/components/page-header";
import { latestDataUpdate } from "@/lib/data-update";
import { getIndustryEstimates } from "@/lib/industry-data";
import "./industry-overview.css";

export const metadata: Metadata = { title: "Industry Overview | KanzQuant" };

export default function IndustryOverview() {
  const rows = getIndustryEstimates("Global");
  return (
    <section className="industry-overview">
      <PageHeader title="Industry Overview" updatedAt={latestDataUpdate(rows.map(row => row.lastUpdatedAt))} />
      <IndustryTable rows={rows} />
    </section>
  );
}
