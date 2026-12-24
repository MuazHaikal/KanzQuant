import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import marketOpportunity from "../../../../data/market-opportunity-2026-12-24.json";
import "../market-opportunity.css";
import "../../industry-overview/industry-overview.css";

export const metadata: Metadata = { title: "Market Opportunity Methodology | KanzQuant" };

export default function OpportunityMethodology() {
  return <section className="opportunity-overview opportunity-notes">
    <PageHeader title="Market Opportunity Methodology" updatedAt={marketOpportunity.researchDate} />
    <Link href="/market-opportunity">Back to Market Opportunity</Link>
        <p>TAM means total addressable market. Values are company-reported estimates in USD, not revenue forecasts or an independently measured market. The displayed year is the forecast horizon; if not stated, the disclosure year is identified instead.</p>
        <p>TAM CAGR uses two comparable endpoints from the same disclosure and is not company revenue growth. No estimate is inferred from unrelated industry forecasts. A dash means the relevant figure was not verified.</p>
        <p>Market share and TAM penetration are different measures: read the stated scope. Current revenue is not divided by a future TAM. Companies differ in market scope, forecast horizon and precision; sorting by size is not an investment ranking.</p>

    {marketOpportunity.records.map(row => <section key={row.ticker}>
      <h2>{row.ticker} · {row.name}</h2>
      <p>{row.notes}</p>
      <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer">{row.sourceLabel}</a>
    </section>)}
  </section>;
}
