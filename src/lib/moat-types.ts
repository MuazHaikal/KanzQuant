export const moatComponents = [
  ["intangible_assets", "Intangible Assets", "Brands, patents or licences that competitors find difficult to replicate."],
  ["switching_costs", "Switching Costs", "How difficult or costly it is for customers to switch to a competing product."],
  ["network_effects", "Network Effects", "A product becomes more valuable to its users as more people or businesses use it."],
  ["cost_advantage", "Cost Advantage", "The ability to produce or deliver an equivalent product at a lower cost than competitors."],
  ["efficient_scale", "Efficient Scale", "A market can profitably support only a few competitors, making new entry unattractive."],
] as const;

export type MoatComponent = typeof moatComponents[number][0];
export type MoatScore = 1 | 2 | 3 | 4 | 5 | null;
export type MoatRow = { ticker: string; scores: Record<MoatComponent, MoatScore> };
export type MoatEvidence = {
  score: MoatScore;
  rationale: string;
  limitation: string;
  confidence: "low" | "medium" | "high";
  lastChangedOn: string;
  sources: { title: string; url: string; period: string }[];
};

export function sortMoatRows(rows: readonly MoatRow[], column: MoatComponent | "ticker", descending: boolean) {
  return [...rows].sort((a,b) => {
    const nameOrder = a.ticker.localeCompare(b.ticker, "en");
    if (column === "ticker") return descending ? -nameOrder : nameOrder;
    const first = a.scores[column], second = b.scores[column];
    if (first === null) return second === null ? nameOrder : 1;
    if (second === null) return -1;
    return (descending ? second - first : first - second) || nameOrder;
  });
}
