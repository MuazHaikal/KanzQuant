# Economic Moat research and release

On the first business day of each month in Kuala Lumpur, invoke the repository's [Economic Moat skill](../.agents/skills/kanzquant-economic-moat/SKILL.md). Use the last released snapshot as the comparison point and save the candidate, private screening audit and review report under `data/moat-private/`. This directory is ignored by Git. Use current primary filings and independent evidence. Keep insufficient scores null and document the reason for every changed score. Validate and review the full replacement coverage list so removed listings leave the current view while their prior assessments remain available internally.

Rubric v1.1 explicitly permits supported qualitative assessments. When changing the methodology, record the scope and version in the private review, identify which scores changed because of the revised evidentiary interpretation, and preserve all prior snapshots. In a focused release, the snapshot version identifies the rubric used for the reassessed rows. Carried-forward rows retain their previous assessments and evidence.

## Checkpoint sequential research

Keep a dated private directory under `data/moat-private/`. Save `plan.json` with the SHA-256 of the last published candidate as `baseline_digest` and an ordered array of ticker arrays as `batches`. Use alphabetical ticker order and groups of five by default. Use groups of one or two for complex names. If current eligibility requires excluding a previously covered listing, record its ticker and reason in the private plan's `withheld` object and reconcile the removal in the release dry run.

For every company, record a rationale, counterargument or gap, and issuer and independent references for all five components. Save the current batch draft separately and supply the private eligibility audit from the review day. Use distinct source IDs when two reviews of the same source have different metadata. Validate and checkpoint each batch before opening the next:

```sh
node scripts/run_python.mjs scripts/economic_moat_batches.py status data/moat-private/REVIEW --baseline data/moat-private/BASELINE.json
node scripts/run_python.mjs scripts/economic_moat_batches.py checkpoint data/moat-private/REVIEW --baseline data/moat-private/BASELINE.json --audit data/moat-private/AUDIT.json --candidate data/moat-private/REVIEW/pending.json
node scripts/run_python.mjs scripts/economic_moat_batches.py assemble data/moat-private/REVIEW --baseline data/moat-private/BASELINE.json --audit data/moat-private/RELEASE-AUDIT.json --output data/moat-private/REVIEW/combined.json
```

`status` verifies checkpoint digests and reports the next group. Keep validated checkpoints unchanged. The assembly step verifies the full roster and fresh release-day eligibility. The public release uses a single snapshot date, while private checkpoints and stored source metadata retain their original review and check dates. Report the number of new supported scores, scores withheld or changed, and remaining blanks against the baseline. Batch checkpoints never publish data.

## Validate

Run commands from the repository root. Use an isolated database for verification before any production release. Apply [migration 003](../migrations/003_economic_moat.sql) with the existing PostgreSQL migration credentials by running the script with `migrate`. Apply migrations and run the database dry run before publication.

```sh
node scripts/run_python.mjs scripts/economic_moat.py validate --candidate data/moat-private/candidate.json --audit data/moat-private/audit.json
node --env-file=.env.local scripts/run_python.mjs scripts/economic_moat.py dry-run --candidate data/moat-private/candidate.json --audit data/moat-private/audit.json
```

The first command verifies the private files and prints the candidate digest. The database dry run checks instrument identity and lists additions, removals and score changes. Compare that output with the review report. Review the accuracy and publication rights of the paraphrases and each proposed citation. Run the relevant application tests before publishing. The importer repeats validation and records the digest automatically. A candidate never enters the app's database read model. Recheck the exact US listings on release day and append that verification to the private audit so the original records remain available.

For a focused reassessment, merge the named companies into the prior candidate and retain the other companies’ original `research_as_of` dates, components and sources. Pass `--scope TICKER1 TICKER2 …` to `validate`, `dry-run` and `publish`, and supply a fresh private eligibility audit for the named companies. On `dry-run` and `publish`, also pin the current release with `--base-digest`. The importer compares each out-of-scope record to the current snapshot inside the release transaction and preserves its stored payload and dates.

## Release and verify

```sh
node --env-file=.env.local scripts/run_python.mjs scripts/economic_moat.py publish --candidate data/moat-private/candidate.json --audit data/moat-private/audit.json
```

Scoped releases can add explicitly named, verified listings while preserving every existing listing and carried-forward assessment date and payload.

The import inserts a snapshot, links assessments to canonical instruments and records the release in one transaction. The original reviewed files stay private. Canonical registration for a new verified US listing must be declared with its provenance in the validated candidate. The same digest cannot trigger a second release. For deployment, follow the root AGENTS.md workflow. Check the live date, ticker coverage, independent sorts, unavailable scores, details and sources. Inspect the public SSR and client payload for private fields and candidate content. Monthly research runs manually through a web-capable Codex session with access to the permitted sources.

To withdraw a release immediately, run the script with `withdraw`. To restore a previous release, use `rollback --snapshot RELEASABLE_ID --audit data/moat-private/current-audit.json` with a fresh audit for all restored instruments. Both actions append release history.
