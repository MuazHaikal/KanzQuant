import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { MarketOpportunityTable } from "@/components/market-opportunity-table";
import marketOpportunity from "../../../data/market-opportunity-2026-12-24.json";
import "./market-opportunity.css";

export const metadata: Metadata = { title: "Market Opportunity | KanzQuant" };

export default function MarketOpportunityPage() {
  return (
    <section className="opportunity-overview">
      <PageHeader title="Market Opportunity" updatedAt={marketOpportunity.researchDate} />
      <MarketOpportunityTable rows={marketOpportunity.records} />
      <details className="opportunity-method">
        <summary>Methodology</summary>
        <p>TAM means total addressable market. Values are company-reported estimates in USD, not revenue forecasts or an independently measured market. The displayed year is the forecast horizon; if not stated, the disclosure year is identified instead.</p>
        <p>TAM CAGR uses two comparable endpoints from the same disclosure and is not company revenue growth. No estimate is inferred from unrelated industry forecasts. A dash means the relevant figure was not verified.</p>
        <p>Market share and TAM penetration are different measures: read the stated scope. Current revenue is not divided by a future TAM. Companies differ in market scope, forecast horizon and precision; sorting by size is not an investment ranking.</p>
      </details>
    </section>
  );
}
