import type { Metadata } from "next";
import { IndustryTable } from "@/components/industry-table";
import { PageHeader } from "@/components/page-header";
import { getIndustryOverview } from "@/lib/industry-data";
import "./industry-overview.css";

export const metadata: Metadata = { title: "Industry Overview | KanzQuant" };

export default function IndustryOverview() {
  const { rows, updatedAt } = getIndustryOverview();
  return (
    <section className="industry-overview">
      <PageHeader title="Industry Overview" updatedAt={updatedAt} />
      <IndustryTable rows={rows} />
    </section>
  );
}
