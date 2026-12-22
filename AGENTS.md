<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## QuantMelayu educational video production

Use the repository-scoped [quantmelayu-video-production skill](.agents/skills/quantmelayu-video-production/SKILL.md) whenever working on QuantMelayu content. Its references are the authoritative production standards.

## Economic Moat research

Use the [kanzquant-economic-moat skill](.agents/skills/kanzquant-economic-moat/SKILL.md) for monthly research, validation and publication.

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

