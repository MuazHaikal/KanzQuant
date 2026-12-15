"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink } from "lucide-react";
import {
  formatIndustryMarketSize, sortIndustryEstimates,
  type IndustryEstimate, type IndustrySort, type IndustrySortColumn,
} from "@/lib/industry-estimates";

const sortColumns = [
  ["industryName", "Industry"],
  ["marketSize", "Market Size"],
  ["cagrEstimate", "CAGR (Estimate)"],
] as const;

const shortPublisherNames: Readonly<Record<string, string>> = {
  "The Business Research Company": "TBRC",
  "Grand View Research": "Grand View",
  "Mordor Intelligence": "Mordor",
  "Fortune Business Insights": "Fortune",
  "IMARC Group": "IMARC",
};

const cagrFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 20,
});

export function IndustryTable({ rows }: { rows: IndustryEstimate[] }) {
  const [sort, setSort] = useState<IndustrySort>({ column: "cagrEstimate", direction: "descending" });
  const sortedRows = sortIndustryEstimates(rows, sort);

  function changeSort(column: IndustrySortColumn) {
    setSort(current => ({
      column,
      direction: current.column === column
        ? (current.direction === "ascending" ? "descending" : "ascending")
        : (column === "industryName" ? "ascending" : "descending"),
    }));
  }

  return (
    <div className="industry-table-scroll" role="region" tabIndex={0} aria-label="Global industry estimates">
      <table className="industry-table">
        <thead>
          <tr>
            {sortColumns.map(([column, label]) => {
              const selected = sort.column === column;
              const Icon = selected ? (sort.direction === "ascending" ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th key={column} scope="col" aria-sort={selected ? sort.direction : undefined}>
                  <button type="button" onClick={() => changeSort(column)}>
                    {label}<Icon size={13} aria-hidden="true" />
                  </button>
                </th>
              );
            })}
            <th scope="col">Forecast Period</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {sortedRows.map(row => (
            <tr key={row.id}>
              <th scope="row">{row.industryName}</th>
              <td>{formatIndustryMarketSize(row.marketSize)} ({row.marketSizeYear})</td>
              <td>{cagrFormat.format(row.cagrEstimate)}%</td>
              <td>{row.forecastStartYear}–{row.forecastEndYear}</td>
              <td className="industry-source">
                <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" title={row.sourceName}>
                  <span className="industry-source-full">{row.sourceName}</span>
                  <span className="industry-source-short">{shortPublisherNames[row.sourceName] ?? row.sourceName}</span>
                  <ExternalLink size={11} aria-hidden="true" />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
