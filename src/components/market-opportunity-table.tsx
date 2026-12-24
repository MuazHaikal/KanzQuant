"use client";

import Link from "next/link";
import { ResearchStockLogo } from "@/components/research-stock-logo";
import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { formatTam, formatTamYear, formatTamCagr, sortOpportunities, tamCagr, type MarketOpportunity, type OpportunitySort } from "@/lib/market-opportunity";

export function MarketOpportunityTable({ rows }: { rows: MarketOpportunity[] }) {
  const [sort, setSort] = useState<{ column: OpportunitySort; descending: boolean }>({ column: "ticker", descending: false });
  function header(column: OpportunitySort, label: string) {
    const active = sort.column === column;
    const Icon = active ? (sort.descending ? ArrowDown : ArrowUp) : ArrowUpDown;
    return <th scope="col" aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}>
      <button type="button" onClick={() => setSort(current => ({ column, descending: current.column === column ? !current.descending : column !== "ticker" }))}>
        {label}<Icon size={11} aria-hidden="true" />
      </button>
    </th>;
  }

  return <div className="opportunity-scroll" role="region" tabIndex={0} aria-label="Company market opportunities">
    <table className="opportunity-table">
      <colgroup><col className="opportunity-stock"/><col className="opportunity-market"/><col className="opportunity-tam"/><col className="opportunity-cagr"/><col className="opportunity-share"/><col className="opportunity-source"/></colgroup>
      <thead><tr>
        {header("ticker", "Stock")}
        <th scope="col">Market</th>
        {header("tam", "TAM (USD)")}
        {header("growth", "TAM CAGR")}
        <th scope="col">Share / penetration</th>
        <th scope="col">Source</th>
      </tr></thead>
      <tbody>{sortOpportunities(rows, sort.column, sort.descending).map(row => {
        const cagr = tamCagr(row);
        return <tr key={row.ticker}>
          <th scope="row"><Link href={"/equities/" + row.ticker} title={row.name} className="research-stock-label"><ResearchStockLogo ticker={row.ticker}/>{row.ticker}</Link></th>
          <td>{row.market}</td>
          <td><strong title={row.qualifier === "lower" ? "Lower bound" : "Estimated market size"}>{formatTam(row)}</strong><small title={"yearBasis" in row && row.yearBasis === "fiscal" ? "Fiscal-year estimate" : undefined}>{formatTamYear(row)}</small></td>
          <td>{cagr === null ? "—" : <>{formatTamCagr(row, cagr)}<small>{row.baseYear}–{row.tamYear}</small></>}</td>
          <td>{row.share ? <><a href={row.share.sourceUrl} target="_blank" rel="noopener noreferrer" title={row.share.scope}>{row.share.percent}%</a><small>{row.share.kind}<br/>{row.share.scope} ({row.share.reportedYear})</small></> : "—"}</td>
          <td><a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" title={row.sourceLabel} aria-label={`${row.source} ${row.reportedYear}: ${row.sourceLabel}`}>{row.reportedYear}</a></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
