import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { MarketOpportunityTable } from "@/components/market-opportunity-table";
import marketOpportunity from "../../../data/market-opportunity-2026-12-24.json";
import "../industry-overview/industry-overview.css";
import "./market-opportunity.css";

export const metadata: Metadata = { title: "Market Opportunity | KanzQuant" };

export default function MarketOpportunityPage() {
  return (
    <section className="opportunity-overview">
      <PageHeader title="Market Opportunity" updatedAt={marketOpportunity.researchDate} />
      <MarketOpportunityTable rows={marketOpportunity.records} />
      <p className="opportunity-method"><Link href="/market-opportunity/methodology">Methodology &amp; research notes</Link></p>
    </section>
  );
}
