export type IndustryEstimate = {
  id: string;
  seriesId: string;
  industryName: string;
  geography: string;
  /** All market values are full USD amounts. */
  marketSize: number;
  marketSizeYear: number;
  marketSizeStatus: "publisher-estimate" | "confirmed";
  currency: "USD";
  /** Percentage points, e.g. 26.7 represents 26.7%. */
  cagrEstimate: number;
  cagrDecimalPlaces: number;
  forecastStartYear: number;
  forecastEndYear: number;
  forecastBaseMarketSize: number | null;
  forecastEndMarketSize: number | null;
  sourceName: string;
  sourceUrl: string;
  /** ISO year, month or date at the precision reported by the publisher. */
  sourcePublishedAt: string | null;
  sourceUpdatedAt: string | null;
  sourceAccessedAt: string | null;
  /** Verified dataset revision date, independent of source publication and access. */
  lastUpdatedAt: string | null;
  methodologyNotes: string | null;
};

export type IndustrySortColumn = "industryName" | "marketSize" | "cagrEstimate";
export type IndustrySort = { column: IndustrySortColumn; direction: "ascending" | "descending" };

export function sortIndustryEstimates(rows: readonly IndustryEstimate[], sort: IndustrySort) {
  const { column, direction } = sort;
  const sign = direction === "ascending" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const byName = a.industryName.localeCompare(b.industryName, "en");
    const comparison = column === "industryName" ? byName : a[column] - b[column];
    return sign * comparison || byName || a.geography.localeCompare(b.geography, "en");
  });
}

const amountFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatIndustryMarketSize(value: number) {
  const units = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1, ""]] as const;
  const [scale, suffix] = units.find(([scale]) => value >= scale) ?? units[3];
  return `US$${amountFormat.format(value / scale)}${suffix}`;
}

export function industryCagrReview(row: IndustryEstimate) {
  const { forecastBaseMarketSize: base, forecastEndMarketSize: end, cagrEstimate, cagrDecimalPlaces } = row;
  const years = row.forecastEndYear - row.forecastStartYear;
  if (base === null || end === null) return null;
  if (base <= 0 || end <= 0 || years <= 0) return "Manual review: invalid forecast endpoints or period.";
  const implied = 100 * ((end / base) ** (1 / years) - 1);
  // Allow rounding at the precision of the published CAGR.
  if (Math.abs(implied - cagrEstimate) <= 0.5 * 10 ** -cagrDecimalPlaces + 1e-9) return null;
  return `Manual review: published endpoints imply ${implied.toFixed(2)}% annual growth. The table retains the publisher’s ${cagrEstimate}% estimate.`;
}
