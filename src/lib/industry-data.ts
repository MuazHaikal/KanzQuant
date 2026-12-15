import "server-only";
import snapshot from "../../data/industry-estimates-2026-12-15.json";
import type { IndustryEstimate } from "./industry-estimates";

// The legacy industry-estimates.json retains the earlier revisions.
// Point to a new dated snapshot only after the full research batch has been reviewed and saved.
export function getIndustryOverview() {
  const { records, recordCount, researchDate, updatedAsAt, verificationSummary } = snapshot;
  const seriesIds = records.map(row => `${row.id}-${row.geography.toLowerCase()}`);
  if (researchDate !== updatedAsAt ||
    recordCount !== records.length ||
    new Set(seriesIds).size !== recordCount ||
    verificationSummary.endpointChecksPassed !== recordCount ||
    records.some(row => !row.lastVerifiedAt || !row.lastUpdatedAt ||
      Math.abs(row.cagrDifferencePercentagePoints) > row.validationTolerancePercentagePoints)
  ) {
    throw new Error("Cannot publish an incomplete industry snapshot.");
  }

  // Only table fields cross the server-client boundary. Source dates and validation stay in the snapshot.
  const rows: IndustryEstimate[] = records.map((row, index) => ({
    id: seriesIds[index],
    industryName: row.industryName,
    sector: row.sector,
    marketSize: row.marketSize,
    marketSizeYear: row.marketSizeYear,
    cagrEstimate: row.cagrEstimate,
    forecastStartYear: row.forecastStartYear,
    forecastEndYear: row.forecastEndYear,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
  }));
  return { rows, updatedAt: researchDate };
}
