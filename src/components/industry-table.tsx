"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink, Info } from "lucide-react";
import {
  formatIndustryMarketSize, industryCagrReview, sortIndustryEstimates,
  type IndustryEstimate, type IndustrySort, type IndustrySortColumn,
} from "@/lib/industry-estimates";

const sortColumns = [
  ["industryName", "Industry"],
  ["marketSize", "Market Size"],
  ["cagrEstimate", "CAGR (Estimate)"],
] as const;

export function IndustryTable({ rows }: { rows: IndustryEstimate[] }) {
  const [sort, setSort] = useState<IndustrySort>({ column: "cagrEstimate", direction: "descending" });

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
          {sortIndustryEstimates(rows, sort).map(row => {
            const review = industryCagrReview(row);
            return (
              <tr key={row.id}>
                <th scope="row">{row.industryName}</th>
                <td>{formatIndustryMarketSize(row.marketSize)} ({row.marketSizeYear})</td>
                <td>{row.cagrEstimate.toFixed(1)}%</td>
                <td>{row.forecastStartYear}–{row.forecastEndYear}</td>
                <td className="industry-source">
                  <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {row.sourceName}<ExternalLink size={12} aria-hidden="true" />
                  </a>
                  <details className="industry-method">
                    <summary aria-label={`${row.industryName} source methodology`}>
                      <Info size={14} aria-hidden="true" />{review && <span>Review</span>}
                    </summary>
                    <div>
                      {row.geography} · {row.marketSizeStatus === "publisher-estimate" ? "Publisher estimate" : "Confirmed market size"}.
                      {row.methodologyNotes && <p>{row.methodologyNotes}</p>}
                      {review && <p>{review}</p>}
                    </div>
                  </details>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
