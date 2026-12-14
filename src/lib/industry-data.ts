import "server-only";
import estimates from "../../data/industry-estimates.json";
import type { IndustryEstimate } from "./industry-estimates";

const records = estimates as IndustryEstimate[];

/** Append revisions with a new id and a UTC update date. Keep seriesId stable for the market definition and geography. */
export function getIndustryEstimates(geography: string) {
  const latest = new Map<string, IndustryEstimate>();
  for (const row of records) {
    if (row.geography !== geography) continue;
    const previous = latest.get(row.seriesId);
    if (!previous || (row.lastUpdatedAt ?? "") >= (previous.lastUpdatedAt ?? "")) {
      latest.set(row.seriesId, row);
    }
  }
  return [...latest.values()];
}
