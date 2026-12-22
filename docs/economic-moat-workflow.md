# Economic Moat research and release

On the first business day of each month in Kuala Lumpur, invoke the repository's [Economic Moat skill](../.agents/skills/kanzquant-economic-moat/SKILL.md). Use the last approved release as the comparison point and save the candidate, private screening audit and review report under `data/moat-private/`. This directory is ignored by Git. Use current primary filings and independent evidence. Keep insufficient scores null and document the reason for every changed score. Validate and review the full replacement coverage list so removed listings leave the current view while their prior assessments remain available internally.

## Validate and approve

Run commands from the repository root. Use an isolated database for verification before any production release. Apply [migration 003](../migrations/003_economic_moat.sql) with the existing PostgreSQL migration credentials by running the script with `migrate`. A first-run production migration and release belong to the approved publication task.

```sh
node scripts/run_python.mjs scripts/economic_moat.py validate --candidate data/moat-private/candidate.json --audit data/moat-private/audit.json
node --env-file=.env.local scripts/run_python.mjs scripts/economic_moat.py dry-run --candidate data/moat-private/candidate.json --audit data/moat-private/audit.json
```

The first command verifies the private files and prints the candidate digest. The database dry run checks instrument identity and lists additions, removals and score changes. Compare that output with the review report. Review the accuracy and publication rights of the paraphrases and each proposed citation. Record explicit owner approval of the exact digest before publishing. A candidate never enters the app's database read model. Recheck the exact US listings on release day and append that verification to the private audit so the original records remain available.

## Release and verify

```sh
node --env-file=.env.local scripts/run_python.mjs scripts/economic_moat.py publish --candidate data/moat-private/candidate.json --audit data/moat-private/audit.json --approved-digest APPROVED_DIGEST --approval-reference APPROVAL_RECORD
```

The import inserts a snapshot, links assessments to canonical instruments and records the release in one transaction. The original reviewed files stay private. Canonical registration for a new verified US listing must be declared with its provenance in the approved candidate. The same digest cannot trigger a second release. For deployment, follow the root AGENTS.md workflow. Check the live date, ticker coverage, independent sorts, unavailable scores, details and sources. Inspect the public SSR and client payload for private fields and candidate content. Monthly research runs manually through a web-capable Codex session with access to the permitted sources.

To withdraw a release immediately, run the script with `withdraw`. To restore a previous release, use `rollback --snapshot RELEASABLE_ID --audit data/moat-private/current-audit.json` with a fresh audit for all restored instruments. Both actions append release history.
