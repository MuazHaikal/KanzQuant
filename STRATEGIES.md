# Strategies · research-only release

## Persistent checklist

- [x] Audit the production branch, market coverage, navigation, Neon and Vercel.
- [x] Version the executable specification and freeze an additive market snapshot.
- [x] Build deterministic execution, itemised costs and separate order and fill records.
- [x] Validate input, checkpoint private jobs, bound resources and recover expired leases.
- [x] Connect on-device proposals where available, external agent inbox, API and stdio MCP. Provide an opt-in, locally billed OpenAI client.
- [x] Add the fourth destination, workspace, cohort board, chart, report and CSV.
- [x] Implement exploratory validation and isolate the disabled brokerage boundary.
- [x] Test calculations, isolation, duplicate claims, interruption, MCP and responsive layouts.
- [x] Document operating procedures and update AGENTS.md and the research UI skill.
- [x] Verified the Git-triggered release 59e1c1b at https://kanz-quant.vercel.app on 26 Dec 2026. The live browser and MCP checks covered private jobs, reload, chart interaction, exports, denied access and token revocation. Repeat the smoke tests on subsequent deployments.

### External gates

- [ ] Obtain explicit [ChatGPT plan authorization](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt) before enabling hosted sign-in. Identity alone never grants inference.
- [ ] Verify market-data rights for publication and any commercial use. No private studies are seeded onto the board.
- [ ] Acquire historical constituents, delistings, cash distributions, unadjusted corporate actions and historical screening records before point-in-time validation.
- [ ] Register a fresh sealed holdout, approve a multiple-testing protocol and collect shadow results before opening official ranking.
- [ ] Broker authorization, execution data, independent regulatory review and operational controls are prerequisites to any execution release.

## Run the service

Use Node 24, the existing lockfile and server-side DATABASE_URL pointing to Neon with migrations 001 and 002 and populated Yahoo Chart bars. Never expose database permissions to the browser. Use a separate database for local tests when available.

```sh
npm ci
node --env-file=.env.local scripts/strategy-setup.mjs
node --env-file=.env.local scripts/strategy-setup.mjs --apply
npm run build
npm start
```

The first setup command validates the observed SPX calendar and required equities. The second applies migrations/005_strategies.sql and inserts a snapshot in one transaction. The digest is pinned on first import. A different digest requires a new dataset ID and provenance review. Retain older engines and snapshots for replay. The test environment must have identical complete bars for every instrument. Never substitute demo data.

Go to /strategies. Try “63-day momentum, top 3, monthly”, followed by “Reduce turnover”. Rules mode parses a limited vocabulary without AI. It models weekly, monthly and quarterly as 5, 21 and 63 sessions. A session permits six submissions. The comparison uses the same validation split for every run. Chart and report data come from the saved result. The public board uses the last approval time, workspace and report use successful completion times. Public pages show a dash before the first release.

## Connections and access

Private browser ownership uses a 256-bit random HTTP-only cookie, Secure on Vercel, SameSite Lax, with a 180-day life. Only the SHA-256 digest is stored. This is a pseudonymous device workspace with no password reset or cross-device sign-in. Losing the cookie loses browser access. Use a private browser profile. Prompts and results are stored in Neon and visible to trusted database administrators. Avoid sensitive personal data. The history window shows 100 recent jobs. Rights, consent and signed-off release records are distinct from research status.

The browser sends a same-origin JSON request with a custom header. Server queries check the owner on every private operation. A replacement 24-hour agent token supersedes the prior token and clears pending objectives. It grants access to all prompts, history, agent submission, pause, resume and cancel for that workspace. It cannot manage credentials or publication. Revoke after use. Never log keys, cookies or authorization headers.

- The [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api) is offered only when LanguageModel is already available. No forced model download. Review the validated proposal before submission. Local inference requires the active tab until a job is queued.
- Issue a token under Use an external AI agent. In the MCP host configure a local stdio server using Node 24, the absolute path to scripts/strategy-mcp.mjs, and KQ_TOKEN from a local secret store. KQ_URL defaults to https://kanz-quant.vercel.app. The adapter supports MCP 2025-06-18. Use research_history to retrieve the inbox, submit_strategy to pass its prompt, id, session and plan, then strategy_result to retrieve the calculated summary. Treat prompts as untrusted. A token indicates authorization only. The external agent must actually run.
- For an explicit, separately billed [OpenAI API](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) request, set OPENAI_API_KEY and KQ_TOKEN locally, queue an objective and run `node scripts/strategy-client.mjs --openai-next`. Alternatively use `node scripts/strategy-client.mjs --openai "Monthly momentum"`. Each invocation makes at most one Responses call with a 256 output token limit and no automatic retry. It sends the objective and prior plan to OpenAI. Only the validated proposal and objective reach KanzQuant. Set a provider-side budget. The hosted application has no model key or paid fallback.
- GET /api/strategies with Authorization Bearer KQ_TOKEN returns recent jobs and any inbox objective. POST to the same route with action submit, UUID v4 id and session, prompt and a plan following planSchema in src/lib/strategies/spec.ts. Reuse the id on retries. Actions pause, resume and cancel take id. GET /api/strategies/{id} returns only the verified summary and version metadata. Append ?csv=1 for closed trades. No model-supplied performance, arbitrary tools or code are executed.

### Hosted ChatGPT MCP pilot

The connection page leads with Connect ChatGPT, opening the Plugins screen and copying the server URL for manual setup. After an approved public directory listing exists, set `NEXT_PUBLIC_KQ_CHATGPT_PLUGIN_URL` to its exact HTTPS ChatGPT listing URL and rebuild. The button then leads directly to the listing instead of the custom server setup instructions. Do not claim a public listing before approval and publication.

Server URL: https://kanz-quant.vercel.app/mcp. In ChatGPT web Plugins, add a custom MCP plugin (OAuth, public client CIMD). This is a private connection pilot, not a published directory listing or direct ChatGPT plan integration in the KanzQuant chat. The authorization uses the official stable ChatGPT client metadata and exact callback, PKCE S256, issuer identification and resource binding. Consent is explicit on the browser workspace. A one-time code expires in five minutes and is consumed atomically; its replacement access token lasts 24 hours. The MCP token is scoped to the MCP endpoint, private history, submission and results; it cannot approve publication, manage credentials or trade. Reconnecting or revoking invalidates the previous local or hosted token. No database migration or inference key is needed. Existing admission limits apply. The user must run the agent in ChatGPT.

After connecting, ask ChatGPT to call research_scope, submit_strategy with a new UUID v4 request and session, and strategy_result once the run finishes. The same workspace must be used in KanzQuant. If the token expires, reconnect. Avoid sharing private research with any agent you do not trust.

## Storage and recovery

The private strategy schema stores owners and connection metadata, versioned datasets, jobs grouped by session UUID, and publication evaluations. One job represents one hypothesis. Its immutable specification and bounded JSONB snapshots include metrics, daily series, trades, broker model, a separate order/fill ledger and robustness. History reads omit heavy payloads. Each data version is stored once. An advisory lock serializes admissions. Daily admission limits are eight per owner and 80 globally. The job table stops accepting new work at 32 MiB including indexes and TOAST. Allow headroom for in-flight jobs and monitor Neon storage. Review archive and deletion policy with owners before raising limits. No automatic deletion.

POST commits queued work, then Next after() starts a bounded worker. The browser polls actual events and completed stages. A 60-second lease and unique fencing token protect checkpoint and final writes. Pause and cancel revoke the lease. The job gets at most three claims including resumes and exponential retry delays on worker errors. The base portfolio is checkpoint one and robustness is checkpoint two. Reopening a pending session can recover stale work. Independent recovery runs in .github/workflows/strategy-worker.yml every six hours or by manual dispatch using the existing DATABASE_URL Actions secret. The worker checks up to 20 jobs in eight minutes. For another deployment schedule `node scripts/strategy-worker.mjs` on a trusted Node worker. Check Actions and queued jobs after releases, especially if Actions is disabled or a secret is missing. No uptime guarantee for the sweep.

For incidents, pause submissions at the deployment layer and disable the recovery workflow. Investigate job status, attempts, expiry and events without printing prompts. Roll back to the preceding application commit, retaining the additive schema. Do not edit a completed result to correct a model. Version the change and rerun.

## Method and evidence

US10-2017-2024-v1 uses 2,012 daily sessions from 3 January 2017 through 31 December 2024. Warm-up ends in 2017. All ten securities listed in spec.ts are eligible every session. The basket was selected retrospectively. Yahoo raw OHLC reflects split-normalised price units. The engine ignores adjusted close and dividends, so it compares price returns with SPX. Future splits may affect historical whole-unit sizing. The simulator has no historical index or Shariah eligibility claim, independent corporate-action stream, delisted returns or currency hedging. No sessions after 2024 are exposed as a strategy research sample. They are not assumed untouched by other research.

Score trailing returns, their negative, or distance above the arithmetic moving average. At scheduled closes select positive scores, descending, with a fixed ticker tie break. Retain qualifying lots. Exit removed lots first. Size new lots using prior closing equity divided by allowed positions, rounded down and capped at 0.1% of prior session volume. Reject unaffordable opening gaps and over-cap exits. Sales proceeds are immediately reusable. This is a simplified opening auction model with full fills or rejection and 09:30 ET timestamps, without order book depth or settlement delays. Open positions retain closing value without hypothetical liquidation fees. The gross series adds back cumulative costs without changing transactions, cash deployment or share counts.

The [Moomoo Malaysia US stock schedule](https://www.moomoo.com/my/support/topic9_136) is a retrospective cost scenario with the April 2026 SEC rate. Commission 0.03% rounded up to cents and USD 0.99 platform fee apply per filled daily order. Foreign share duty is MYR 1 per started MYR 1,000 capped at MYR 1,000 per trade. USD funding and MYR 4.50 per USD are assumptions. Settlement is USD 0.003 per share capped at 1% of execution value. Sales add SEC 0.0000206 of value and TAF 0.000195 per share with USD 0.01 minima and USD 9.79 TAF cap. NMS CAT is USD 0.000003 per share. Model third-party fees conservatively rounded up per fill. Sub-share orders use a capped 0.99% platform charge without commission, settlement, SEC or TAF. Only the fee function accepts fractional and multiple fills. The equity engine uses whole units. No promotions, ADRs, contingent SST, margin or FX conversion trades. Slippage is a separate 5 bp cash debit per side.

CAGR uses elapsed days / 365.25, maximum drawdown uses peak closing equity and Sharpe uses sample standard deviation and 252 sessions at zero risk-free rate. Win rate and profit factor use net completed trades. Undefined ratios appear as a dash. Annual returns start at the previous year-end where available. 2018–21 is the development window. 2022–24 is chronological validation with positions carried through the split and fixed rules in successive yearly windows. No retrospective fitting. Stress runs vary the lookback by ±20% within bounds and double slippage. Regimes use the previous 63-session benchmark direction. The 95% descriptive interval resamples paired daily excess returns in 21-session circular blocks with 1,000 deterministic replicates and annualises arithmetic means. Block counts are a sample-size proxy. Repeated selection, correlated blocks and universe bias invalidate a significance interpretation.

## Publication and automation

Require recorded consent, research review and legal clearance for all released fields including CSV. A trusted operator can use `node scripts/strategy-review.mjs JOB_UUID --rights-and-research-reviewed RECORD_REFERENCE` with DATABASE_URL. This is only for approved anonymous exploratory releases. The job must still be requested. Withdrawal removes public access, though it cannot recall downloaded copies. Never use the command for tests against customer data.

Official ranking is closed. Proposed eligibility requires auditable point-in-time data, matching dates, universe, initial capital, benchmark, execution, engine and costs, at least 36 complete validation blocks and 30 closed validation trades, a stable sensitivity review, and independent replication. Count all trials and variants. Cluster same signal/cadence families and reject exact duplicates. Before ranking, preregister families, run a fresh holdout once per family under independent custody, adjust paired tests across families using Holm at 5%, and separate forward observations. Rank eligible peers by holdout net Sharpe with smaller drawdown as tie-breaker. Current exploratory validation cannot establish this. No automatic promotion path exists.

The paper-only adapter contract in broker.ts checks authorization, explicit activation, reconciliation, market hours, quantity, cash and position limits and emergency stop. No order transport exists. Require durable idempotent reservation, execution reconciliation, monitoring and failure notifications before enabling any paper scheduler. Never give an agent broker access.

## Verification

Run `node --test scripts/test-strategies.mjs`, targeted ESLint and the Next build. With a local server on 127.0.0.1 port 3347, run `node scripts/test-strategy-api.mjs`, `node --env-file=.env.local scripts/test-strategy-recovery.mjs` and `node scripts/test-strategy-ui.cjs`. Set PLAYWRIGHT_MODULE and CHROMIUM to existing local test dependencies if needed. The recovery test modifies only its own isolated test jobs. Browser checks cover two themes and 375, 390, 430, 768 and 1366 px, update dates, navigation, touch/keyboard, charts, log scrolling and download. Model calls and official publication require separate approval or resources and are excluded.

## Paid strategy-access foundation (sandbox only)

The public board remains a list of reviewed public summaries grouped by comparable cohort, not an official ranking. Non-owners see the summary and a locked access state on report pages; full report, chart and CSV endpoints share the server-side authorization check. Original owners retain their private reports. The hosted MCP adds `strategy_catalogue`, `strategy_access` and `reuse_strategy`. The latter starts a new private simulation from a separately cleared published plan; it never executes a brokerage action. Existing exploratory private research remains unchanged outside the isolated paid-access pilot. Inside the pilot, ordinary new backtests also require an active grant, independently of the reuse tool, so starting a custom run cannot bypass the paywall. Historical private reports remain accessible.

For an isolated preview database only, apply `migrations/006_strategy_access.sql` and set `KQ_STRATEGY_ACCESS_SANDBOX=1` in preview (or local development). The flag cannot enable reuse in production. A trusted operator may insert an expiring sandbox grant for a test workspace and a separate reuse clearance for an appropriately reviewed test strategy. Do not fabricate customer payments or clearance records. Both are checked on every reuse admission and on access to someone else's full report. Withdrawals and expiry deny new access. Do not run these tests against live customer data.

### Google and Stripe sandbox

Use an isolated database with migrations 005, 006 and 007 and configure the preview branch explicitly. Never use the database shared by default production and preview deployments. Set:

- `KQ_STRATEGY_ACCESS_SANDBOX=1` and `KQ_PILOT_ORIGIN` to the exact preview HTTPS origin.
- `KQ_GOOGLE_CLIENT_ID` and `KQ_GOOGLE_CLIENT_SECRET` for a Google web OAuth client. Register the exact callback path `/api/strategies/account/callback`.
- `KQ_STRIPE_SECRET_KEY` to a restricted sandbox key, `KQ_STRIPE_PRICE` to the MYR 29 monthly sandbox price ID, and `KQ_STRIPE_WEBHOOK_SECRET` to the signing secret for `/api/strategies/billing/webhook`. Enable Stripe's sandbox customer portal. Store secrets as sensitive server variables.

Subscribe the endpoint to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created` and `radar.early_fraud_warning.created`. Refund, dispute and fraud events block access pending operator review in the pilot. Checkout redirects do not grant access. The signed webhook reconciles the bound Stripe customer and qualifying paid subscription. An expired paid period denies access independently of webhook delivery.

Use `/strategies/access` to sign in and test checkout. Google sign-in creates a separate, recoverable research workspace. Existing device-only research is still accessible when signed out. In the signed-in workspace, pair the existing ChatGPT OAuth integration from Strategy Settings. An existing ChatGPT connection to a device-only workspace must be paired again. Verify a checkout, a second-device sign-in, access from web/MCP, repeat and out-of-order webhook deliveries, cancellation, refund, and report/CSV isolation on the configured preview before promoting. The test product stays in sandbox, and the ChatGPT plugin contains no checkout or upgrade actions.

Commercial release still requires configured live billing, commercial data and strategy reuse rights, tax review, and separate approval of the public ChatGPT listing. Moomoo Shariah screening remains external. The Moomoo MCP connection has not been validated in this pilot.
