export type IndustryEstimate = {
  id: string;
  industryName: string;
  sector: string;
  /** All market values are full USD amounts. */
  marketSize: number;
  marketSizeYear: number;
  /** Percentage points, e.g. 26.7 represents 26.7%. */
  cagrEstimate: number;
  forecastStartYear: number;
  forecastEndYear: number;
  sourceName: string;
  sourceUrl: string;
};

export type IndustrySortColumn = "industryName" | "marketSize" | "cagrEstimate";
export type IndustrySort = { column: IndustrySortColumn; direction: "ascending" | "descending" };

export function sortIndustryEstimates(rows: readonly IndustryEstimate[], sort: IndustrySort) {
  const { column, direction } = sort;
  const sign = direction === "ascending" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const byName = a.industryName.localeCompare(b.industryName, "en");
    const comparison = column === "industryName" ? byName : a[column] - b[column];
    return sign * comparison || byName;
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

