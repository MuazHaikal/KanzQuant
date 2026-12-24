---
name: kanzquant-research-ui
description: Apply KanzQuant's compact, consistent research and data UI design, table typography, mobile layout and evidence presentation.
---

# KanzQuant research UI

- Preserve the existing font family, colors, navigation, blue links and shared PageHeader. Use the real last successful research update date beneath the title.
- Use a shared role-based type scale across equivalent pages: overview table body 11px desktop / 10px mobile; headers 10px; secondary metadata 9px. Use shared CSS tokens, not page-specific font reductions. Keep chart labels and controls appropriately legible; avoid global zoom or disabling user text scaling.
- Prefer concise column headings and labels, compact cell padding, whitespace and vertical alignment. Center comparable numeric values, align tickers and descriptive text left, never justify narrow table text, use tabular numerals. Prevent arbitrary mid-word breaks and awkward single-letter wrapping. At 375/390/430px fit relevant columns where readable; permit accessible local horizontal scroll rather than shrinking below the shared scale.
- Do not add inline expandable Scope, Methodology or per-row disclosure dropdowns to data/research tables. Keep primary values and material qualifications visible, use direct blue source links (source year alone is acceptable with descriptive accessible label), retain longer research notes in a dedicated detail route or source documentation; do not add a methodology link to the Market Opportunity overview unless requested. No repeated helper labels or unnecessary badges. Functional sorting, navigation menus, and essential selection controls are not prohibited.
- Company logos improve scanability. Use compact, authentic company marks alongside tickers in stock tables (not a separate column); use verified licensed sources or an authorized logo provider, never invented logos. The shared ResearchStockLogo supports Logo.dev using NEXT_PUBLIC_LOGO_DEV_PUBLISHABLE_KEY with required attribution when active. Keep ticker fallback, no broken or empty placeholder icons; verify listing identity, do not use unsuffixed US lookup for other exchanges. Avoid increasing row height unnecessarily.
- Preserve full source provenance, dates, numerical qualifiers, distinct metric definitions, data and accessible information. Do not silently hide important scope or uncertainty to make a table smaller.
- Check 375/390/430px and desktop in both themes, including long labels, keyboard/touch, visible focus and local scrolling. Use targeted tests; deploy and verify as instructed in AGENTS.md. Do not claim unperformed visual tests.
