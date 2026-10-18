# Equities Discovery — targeted visual pass

18 October 2026. Scope: existing `/equities` composition only; no research, route, data-model, ingestion or provider changes.

## Reference comparison

Compared the actual current page with `docs/design-references/equities-discovery/00-full-equities-discovery.png`, its distribution/scatter/lower-row crops (15, 17, 25), and breadth/sector reference styling. The reference's recovery metric and example values were not copied: this application still plots actual drawdown versus **3M return**.

Preserved search, deterministic presets, Interesting Now columns/sorting, three-card rail and lower analytics positions/responsive wrapping. Preserved the current absence of the redundant Equities heading. No new panels, decorative gradients, animation, density curve or fabricated observations.

## Distribution

- Replaced the short, muted strip with a proper panel-sized empirical histogram: bright restrained blue bars, narrow consistent bin gaps, subtle two-direction grid, percentage-frequency y-axis, percent momentum x-axis, median reference and compact median/sample-SD annotation.
- Real full-sample values were highly skewed: one momentum observation exceeded 1,000%. A raw min/max plot compressed almost all bars into the left edge.
- Default **P1–P99** rendering bounds make the shape legible. All values below/above those bounds are retained in clearly labeled cyan end bins; those bins are tail buckets, not ordinary equal-width central bins. There are 32 equal-width central bins plus two tail bins. Their counts sum to the entire finite sample. The footer explicitly identifies the bounded view and tail counts.
- A small **Full range** button switches to 32 equal-width bins across the complete observed range. No observation is dropped in either mode. Mean/median/SD research values are not recomputed from a trimmed sample; the displayed median and sample SD always use the complete finite sample.
- Verified current sample: **513** stocks, median approximately **8.0%**, sample SD **67.3%**; default tail buckets contain six lower and six upper observations. Actual counts are derived rather than hardcoded.

## Scatter

- Retained the same **517** valid latest-date drawdown/3M-return pairs. No regression, forecast, sector classification or recovery metric was invented.
- Larger, higher-contrast blue/cyan points with dark hairline separation; consistent light tick hierarchy, readable axis titles, subtle horizontal/vertical grids, explicit zero-return line and median-drawdown reference.
- Matched the canonical orientation: zero/smaller drawdown on the left, deeper negative drawdowns toward the right, clearly labeled. Actual numerical values remain unchanged.
- A real 258% 3M return previously flattened the cloud. Default P1–P99 return bounds, with 6% vertical padding, make it legible. All off-scale values remain represented by triangular boundary markers with exact values in their tooltips; the visible footer reports their count. The current sample has seven edge markers. **Full range** restores every point at its exact full-range coordinate with no edge markers.
- Positive/negative-return region labels are rendered only when the relevant region has enough room. They are sign descriptions, not bullish/bearish or predictive claims.
- Responsive SVG coordinates follow the actual available width rather than leaving a narrow centered scatter in a full-width card at 1440px. Observer cleanup and stable server/client initial rendering are covered by review and browser checks.

## Shared styling and supporting cards

Overview and other pages' chart components/styles were not changed. Discovery's charts share graphite surfaces, restrained blue/cyan accents, muted ticks, subtle grids, compact metadata and consistent inner padding. Breadth, sector leadership and lower sector performance bars use the same cyan-positive / restrained warm-negative palette. Existing table signed values follow that palette too. Card metrics, sector means, ranking and breadth counts are unchanged.

The final lower row is approximately the original height (about 290px at 1920px, versus about 285px before), rather than adding a large chart section. At 1440px, the existing two-column plus full-width-scatter wrap is preserved.

## Visual evidence

| Stage | Desktop | Smaller desktop | Analytics crops |
|---|---|---|---|
| Before | [1920×1080](before/equities-1920.png) | [1440×900](before/equities-1440.png) | [1920](before/analytics-1920.png), [1440](before/analytics-1440.png) |
| Iteration 1 | [1920×1080](iteration-1/equities-1920.png) | [1440×900](iteration-1/equities-1440.png) | [1920](iteration-1/analytics-1920.png), [1440](iteration-1/analytics-1440.png) |
| Final local production | [1920×1080](after/equities-1920.png) | [1440×900](after/equities-1440.png) | [1920](after/analytics-1920.png), [1440](after/analytics-1440.png) |

Additional refinement after iteration 1 reduced plot height by 30px, added a zero momentum tick when it fits, unified signed values with supporting bars and retained full-width responsive scatter geometry. Frontend-design guidance was used for canonical fidelity; React review checked hook ordering, resize observer cleanup, accessibility, finite/empty states and immutable inputs.

## Checks

- ESLint and TypeScript: passed.
- Production build: passed.
- New `scripts/test_discovery_charts.mjs`: passed. Empty/single/constant/nonfinite samples, bin-count conservation, point-count conservation, immutable input, unchanged full-sample median/SD, full-range outliers, central tail/edge treatment and accessible server rendering.
- Phase 1, 2, 3 and 4 regression scripts: passed.
- Existing visual component suite: passed.
- Real equity API/screener regression: passed, including MU/AAPL/JPM/XOM/WMT/NVDA prices, fundamentals, evidence, macro context, unavailable data and routes.
- Python suite: **101 passed**; one existing Starlette/httpx deprecation warning.
- Production browser checks at both requested sizes: no horizontal page overflow or browser errors; 103 Momentum Leaders table rows, three lower panels; all histogram counts and scatter points conserved; Full range/central toggles preserve N; full-range scatter has no clipped edge points; SVG coordinates match available width. Search, research link, sorting and empty-result checks are included.
- Initial development/production capture attempts encountered the existing 20s Neon fetch timeout. Subsequent production captures and API checks succeeded. The data layer/timeouts were not changed for this visual task.

## Files / release boundary

Application: `src/app/equities/page.tsx`, `src/app/equities/discovery-refinement.css`, `src/components/equities-discovery.tsx`, `src/components/discovery-charts.tsx`, `src/lib/discovery-chart-math.ts`.

QA: `scripts/test_discovery_charts.mjs`, `scripts/check_discovery_visual.cjs`, this report and its before/iteration/final captures.

Only these focused files are included in the release. Pre-existing unrelated Overview/core-market/title-cleanup edits remain in the working tree; they are not swept into the push. Canonical reference files are unchanged. `.env.local` remains ignored; release contents are checked for locally configured secret values without displaying them.

Release mechanism: existing main-branch GitHub → Vercel production integration. Exact commit, remote deployment status and post-deployment checks are reported in the completion message after the push.
