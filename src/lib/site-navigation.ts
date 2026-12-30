// Shared destinations for primary navigation, footer and global search.
export const primaryNavigation = [
  { label: "Industry Overview", href: "/industry-overview" },
  { label: "Market Opportunity", href: "/market-opportunity" },
  { label: "Economic Moat", href: "/economic-moat" },
  { label: "Strategies", href: "/strategies/leaderboard" },
] as const;

export const navigationGroups = [
  { label: "Equities", links: [
    { label: "Discover", href: "/equities" }, { label: "Screener", href: "/equities/screener" },
    primaryNavigation[2], primaryNavigation[1],
  ] },
  { label: "Research", links: [
    primaryNavigation[0], primaryNavigation[3], { label: "New research", href: "/strategies" }, { label: "AI settings", href: "/strategies/settings" }, { label: "Advanced setup", href: "/strategies/advanced" }, { label: "Forecastability", href: "/research/forecast" },
    { label: "Evidence Library", href: "/evidence" }, { label: "Historical Analogues", href: "/similarity" },
    { label: "Macro states", href: "/regimes" }, { label: "Conditional returns", href: "/focus/returns/6m" },
  ] },
  { label: "Factor Focus", links: ["growth", "inflation", "rates", "credit", "liquidity", "volatility"].map(factor => ({
    label: factor[0].toUpperCase() + factor.slice(1), href: "/focus/factor/" + factor,
  })) },
  { label: "Tools", links: [
    { label: "Chart Explorer", href: "/chart" }, { label: "Data Catalogue", href: "/data" },
    { label: "Indicators", href: "/macro" }, { label: "Market History", href: "/focus/market" },
    { label: "KanzQuant Auto", href: "/strategies/auto" }, { label: "Research Runs", href: "/experiments" }, { label: "Regime Focus", href: "/focus/regime" },
  ] },
  { label: "KanzQuant", links: [
    { label: "Overview", href: "/" }, { label: "Help / Visual Guide", href: "/guide" },
    { label: "Market Opportunity Methodology", href: "/market-opportunity/methodology" },
    { label: "Privacy", href: "/privacy" }, { label: "Terms", href: "/terms" }, { label: "Support", href: "/support" },
  ] },
];

export function isPrimaryActive(path: string, href: string) {
  const section = href === "/strategies/leaderboard" ? "/strategies" : href;
  return path === section || path.startsWith(section + "/");
}
