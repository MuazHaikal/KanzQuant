import type snapshot from "../../data/market-opportunity-2026-12-24.json";

export type MarketOpportunity = typeof snapshot.records[number];

export function tamCagr(row: MarketOpportunity): number | null {
  if ("reportedCagr" in row && typeof row.reportedCagr === "number" && Number.isFinite(row.reportedCagr) && row.baseYear !== null && row.tamYear !== null && row.tamYear > row.baseYear) return row.reportedCagr;
  if (row.baseUsdB === null || row.baseYear === null || row.tamYear === null ||
      row.baseUsdB <= 0 || row.tamUsdB <= 0 || row.tamYear <= row.baseYear || row.qualifier !== "approx") return null;
  return (Math.pow(row.tamUsdB / row.baseUsdB, 1 / (row.tamYear - row.baseYear)) - 1) * 100;
}

export function formatTam(row: MarketOpportunity) {
  const value = row.tamUsdB >= 1000 ? "$" + row.tamUsdB / 1000 + "T" : "$" + row.tamUsdB + "B";
  return row.qualifier === "lower" ? value + "+" : value;
}

export function formatTamYear(row: MarketOpportunity) {
  return row.tamYear ? row.tamYear + " est." : row.reportedYear + " disclosed";
}

export function formatTamCagr(row: MarketOpportunity, cagr: number) {
  return ("reportedCagr" in row && typeof row.reportedCagr === "number" ? cagr.toFixed(0) : cagr.toFixed(1)) + "%";
}

export type OpportunitySort = "ticker" | "tam" | "growth";
export function sortOpportunities(rows: MarketOpportunity[], column: OpportunitySort, descending: boolean) {
  return [...rows].sort((a, b) => {
    const left = column === "ticker" ? a.ticker : column === "tam" ? a.tamUsdB : tamCagr(a);
    const right = column === "ticker" ? b.ticker : column === "tam" ? b.tamUsdB : tamCagr(b);
    if (left === null) return right === null ? a.ticker.localeCompare(b.ticker) : 1;
    if (right === null) return -1;
    const result = typeof left === "string" && typeof right === "string"
      ? left.localeCompare(right) : Number(left) - Number(right);
    return result ? result * (descending ? -1 : 1) : a.ticker.localeCompare(b.ticker);
  });
}
