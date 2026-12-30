<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## QuantMelayu educational video production

Use the repository-scoped [quantmelayu-video-production skill](.agents/skills/quantmelayu-video-production/SKILL.md) whenever working on QuantMelayu content. Its references are the authoritative production standards.

## Economic Moat research

Use the [kanzquant-economic-moat skill](.agents/skills/kanzquant-economic-moat/SKILL.md) for monthly research, validation and publication.

## KanzQuant responsive research design

Use the [kanzquant-research-ui skill](.agents/skills/kanzquant-research-ui/SKILL.md) for new and revised research/data interfaces.

- Keep KanzQuant’s existing fonts and colours. Use compact, responsive typography, navigation, icons and table spacing that retain readability, contrast and keyboard/touch access.
- Use one non-sticky shared global shell: 46px desktop header with one brand, global search, help and theme controls; four transparent tabs in order Industry Overview, Market Opportunity, Economic Moat, Strategies, in a 32px desktop row with blue text and 2px underline for active route. On mobile use 44px header, 40px tabs and 12px gutters; desktop gutters 20px. No sidebar, hamburger, duplicate branding or permanent navigation rail. All other destinations remain accessible through compact grouped footer links in normal document flow. Keep research pages and tables unchanged; preserve explicit demo status and real data update dates.
- Use the shared PageHeader on each research or data page. Show one page title followed immediately by muted, normal-weight “Updated as at: DD MMM YYYY” text around 11–12px. Use the latest persisted successful update of the datasets shown. Keep observation dates and update timestamps distinct. Show “Updated as at: —” when no successful update is known. Page loads, build times and deployment times are not data updates.
- Remove redundant headings, badges and helper copy. Keep functional instructions, legends, definitions, methodology, errors and disclosures.
- Preserve blue links in both themes. Size table columns to content, wrap labels, use tabular numerals, and keep wide tables scrollable within their own accessible region. Preserve visible data, sorting and tooltips.
- Fit all six Economic Moat columns at 375px and wider. Wrap component headers onto two lines as needed, centre them and their values vertically and horizontally, and keep ticker links left aligned.
- Verify at 375px, 390px, 430px and desktop in both themes, including page update dates, readable widths, keyboard and touch controls, and local table scrolling.

## Default Deployment Workflow

* Every implementation request includes production deployment by default, unless I explicitly request otherwise.
* Implement changes, run relevant targeted tests, commit and push, deploy to the existing Vercel production project, and verify the live website within the same task.
* If pushing to the production branch automatically triggers Vercel deployment, use that workflow instead of creating a redundant deployment.
* Do not ask for separate deployment confirmation for routine changes.
* Do not stop at local implementation when production deployment is possible.
* Reuse existing successful test results when the relevant code has not changed.
* Avoid unnecessary repeated research, full test suites and lengthy implementation summaries.
* Stop deployment only when there is a material security issue, failing relevant tests, destructive database changes, unresolved publication rights, or another genuine production blocker.
* Never bypass existing security controls.

## Strategy research

- Avoid dropdowns, accordions and expandable controls across KanzQuant except the compact AI provider selector on Settings and Test with AI. Selecting a provider immediately opens its external destination with no intermediate Continue control; ChatGPT private plugin installation remains user-controlled by the host. Use direct actions and dedicated screens for history, methodology and connections. Keep the composer free of selectors, example lists and duplicate session controls. The conversational workspace has no dataset update label. Keep dates on data pages. Use Drawdown for maximum drawdown in the strategy UI.

- Use STRATEGIES.md for versions, the release checklist and operator procedures. Keep a single compact public leaderboard with plain-language strategy family names, contributor pseudonyms, period, universe, CAGR, Drawdown and Sharpe. Keep comparable cohorts distinct only when needed; no technical caption. The Strategies tab opens /strategies/leaderboard; chat remains at /strategies. Keep the composer clear of assumptions and methodology links. Use /strategies/history, /strategies/settings, /strategies/leaderboard and one scrollable /strategies/report/[id] page. Wrap primary labels at mobile widths. Settings contains only the AI connection and browser publication preference; keep advanced setup, token controls, research modes and starter-prompt fallback on /strategies/advanced, linked in the shared footer.
- Validate every proposal, calculate every statistic in the independent engine and version changes to rules, fees or market inputs. Preserve closed-session cutoffs and the sealed holdout. Re-run the deterministic, access-control and responsive checks on relevant changes.
- Keep private work owner-scoped. For free exploratory aggregate summaries, use one-time public-summary preference (browser or OAuth, no per-run checkbox) or explicit release by the owner. Never expose previously private research without permission. Do not represent aggregate publication as verified data-rights or commercial clearance. Keep the qualification thresholds on the methodology page, not the leaderboard header. Historical leaderboard qualification requires net validation Sharpe strictly above 1.0, full 2022–24 validation (720+ daily returns), 30+ closed validation trades and no duplicate. Release qualifying anonymous aggregate summaries automatically; preserve verified clearance separately for reviewed or commercial uses. Public views expose aggregate validation summaries, month-end rebased equity, annual returns and aggregate modeled cost totals; public APIs stay summary-only. Daily charts, exact rules, individual trades, prompts and code remain owner-only. Keep official ranking closed for retrospective universes. Do not require Shariah screening for research submission, publication or ranking as such; disclose the actual universe and screening scope. A future real-order workflow must verify current Shariah eligibility at the broker before order execution; no KanzQuant Shariah classifier is required. No live broker connection, arbitrary code or unbudgeted provider fallback.
