"use client";
import Link from "next/link";
import { useState } from "react";
import { pct, num, scope } from "@/lib/strategies/spec";
import type { Listing } from "@/lib/strategies/store";
const headers = ["Strategy", "Contributor", "Period", "Universe", "CAGR", "Drawdown", "Sharpe"];
const definitions = [
  "Strategy name",
  "Public contributor username",
  "Historical validation period (2022–24)",
  scope,
  "Validation net compound annual growth rate",
  "Maximum peak-to-trough loss after costs",
  "Annualised daily net return divided by volatility, zero cash rate",
];
function value(r: Listing, i: number) {
  return [r.name, r.contributor, r.start, r.universe, r.metrics.cagr, r.metrics.mdd, r.metrics.sharpe][i];
}
export function Leaderboard({ rows }: { rows: Listing[] }) {
  const [sort, setSort] = useState(6),
    [dir, setDir] = useState(-1),
    [tip, setTip] = useState<number>();
  const groups = Array.from(
    new Set(rows.map((r) => [r.stage, r.cohort, r.start, r.end, r.universe].join(" · "))),
  );
  return (
    <>
      {(groups.length ? groups : [""]).map((group) => (
        <div key={group} role="region" aria-label="Strategy research" tabIndex={0} className="kq-scroll">
          <table>
            {groups.length > 1 && <caption>Research group {groups.indexOf(group) + 1}</caption>}
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={h} aria-sort={sort === i ? (dir === 1 ? "ascending" : "descending") : undefined}>
                    <button
                      title={definitions[i]}
                      aria-label={h + " · " + definitions[i]}
                      onFocus={() => setTip(i)}
                      onBlur={() => setTip(undefined)}
                      onClick={() => {
                        setTip(i);
                        setSort(i);
                        setDir(sort === i ? -dir : i >= 4 ? -1 : 1);
                      }}
                    >
                      {h}
                      {sort === i ? (dir === 1 ? " ↑" : " ↓") : null}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr>
                  <td colSpan={7} className="kq-empty">
                    No qualifying published strategies yet.
                  </td>
                </tr>
              ) : (
                rows
                  .filter((r) => [r.stage, r.cohort, r.start, r.end, r.universe].join(" · ") === group)
                  .sort((a, b) => {
                    const x = value(a, sort),
                      y = value(b, sort);
                    if (x === null || y === null) return Number(x === null) - Number(y === null);
                    return dir * (x < y ? -1 : x > y ? 1 : 0);
                  })
                  .map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={"/strategies/report/" + r.id}>{r.name}</Link>
                      </td>
                      <td>{r.contributor}</td>
                      <td title={r.start + " to " + r.end}>
                        {r.start=== "2021-12-31" && r.end === "2024-12-31" ? "2022–24" : r.start.slice(0,4)+"–"+r.end.slice(2,4)}
                      </td>
                      <td>{r.universe}</td>
                      <td>{pct(r.metrics.cagr)}</td>
                      <td>{pct(r.metrics.mdd)}</td>
                      <td>{num(r.metrics.sharpe)}</td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      ))}
      {tip !== undefined && <p role="status">{definitions[tip]}</p>}
    </>
  );
}
