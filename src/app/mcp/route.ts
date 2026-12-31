import { after } from "next/server";
import { normalizeContributorName } from "@/lib/strategies/contributor";
import { challengeHeader, digest, issuer, noStore, automaticPublicationToken } from "@/lib/strategies/mcp-auth";
import { researchTools, scopeResult, researchResultStatus } from "@/lib/strategies/mcp-tools";
import { db, enqueue, history, loadPublishedSummary, uuid } from "@/lib/strategies/store";
import { annualPaperArguments, annualPaperReplay } from "@/lib/strategies/annual-paper";
import { dataset, guard, Invalid, validate } from "@/lib/strategies/spec";
import { workOnWeb as work } from "@/lib/strategies/web-worker";
import { strategySubscription, publicCatalogue } from "@/lib/strategies/mcp-subscription";
export const maxDuration = 60;
const headers = { ...noStore, "X-Content-Type-Options": "nosniff" };
const reply = (id: unknown, result: unknown) => Response.json({ jsonrpc: "2.0", id, result }, { headers });
const fault = (id: unknown, code: number, message: string, status = 200) => Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { status, headers });
const unauthorized = () => Response.json({ error: "authorization_required" }, { status: 401, headers: { ...headers, "WWW-Authenticate": challengeHeader } });
const output = (id: unknown, result: unknown, isError = false) => reply(id, { content: [{ type: "text", text: JSON.stringify(result) }], isError });
export function GET() { return new Response(null, { status: 405, headers: { ...headers, Allow: "POST" } }); }

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== issuer && origin !== "https://chatgpt.com" && origin !== "https://claude.ai") return fault(null, -32600, "Invalid origin", 403);
  if (!req.headers.get("content-type")?.startsWith("application/json") || Number(req.headers.get("content-length")) > 12000)
    return fault(null, -32600, "Expected JSON", 400);
  let id: unknown = null;
  try {
    const body = await req.text();
    if (body.length > 12000) return fault(null, -32600, "Request too large", 413);
    const message = JSON.parse(body);
    if (!message || message.jsonrpc !== "2.0" || typeof message.method !== "string") return fault(null, -32600, "Invalid request", 400);
    if (message.id === undefined) return new Response(null, { status: 202, headers });
    id = message.id;
    if (typeof id !== "string" && typeof id !== "number") return fault(null, -32600, "Invalid id", 400);
    if (message.method === "initialize") {
      const requested = message.params?.protocolVersion;
      const protocolVersion = ["2025-06-18", "2025-11-25"].includes(requested) ? requested : "2025-11-25";
      return reply(id, { protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "KanzQuant", version: "1.5.0" },
        instructions: "Use research_scope first. Submit supported rules only, then retrieve verified results. Automatic historical summary publication follows contributor consent granted during connection or submission and quantitative qualification; historical paper replay is research only; no trading. Research permissions require OAuth." });
    }
    if (message.method === "ping") return reply(id, {});
    if (message.method === "tools/list") return reply(id, { tools: researchTools });
    if (message.method !== "tools/call") return fault(id, -32601, "Unknown method");
    const auth = /^Bearer (kqmp?_[a-f0-9]{64})$/.exec(req.headers.get("authorization") ?? "");
    if (!auth) return unauthorized();
    const [profile] = await db()`select id,inbox,aggregate_publication_default from strategy.owners where agent_hash=${digest(auth[1])} and agent_until>now()`;
    if (!profile) return unauthorized();
    const owner = profile.id as string, name = message.params?.name, a = message.params?.arguments ?? {};
    if (typeof a !== "object" || Array.isArray(a)) return fault(id, -32602, "Invalid arguments");
    if (name === "research_scope") return output(id, scopeResult);
    if (name === "set_contributor_name") {
      const username = normalizeContributorName(a.username);
      if (!username) throw new Invalid("Use 3–24 letters, numbers or underscores; reserved names are unavailable.");
      try {
        // The owner is derived exclusively from the authenticated MCP token.
        const [saved] = await db()`update strategy.owners set contributor_name=${username} where id=${owner} and agent_hash=${digest(auth[1])} and agent_until>now() returning contributor_name`;
        if (!saved) return unauthorized();
        return output(id, { username: saved.contributor_name, leaderboard: issuer + "/strategies/leaderboard" });
      } catch (e) {
        if ((e as { code?: string })?.code === "23505") return output(id, { error: "Username is already taken. Choose another." }, true);
        throw e;
      }
    }
    if (name === "strategy_catalogue" || name === "list_published_strategies") return output(id, await publicCatalogue());
    if (name === "strategy_access" || name === "subscription_status") return output(id, await strategySubscription(owner));
    if (name === "reuse_strategy") {
      const access = await strategySubscription(owner);
      return output(id, {
        allowed: false,
        status: access.testSubscriptionActive ? "commercial_clearance_pending" : "subscription_required",
        message: access.testSubscriptionActive
          ? "Test subscription verified. This strategy has not been commercially cleared for execution."
          : "A verified customer subscription is required. No live purchases are enabled.",
      }, true);
    }
    if (name === "paper_replay_annual") {
      annualPaperArguments(a);
      const [row] = await db()`with boundaries as (
        select value as bar,
        row_number() over (partition by left(value->>'d',4) order by value->>'d') as first_row,
        row_number() over (partition by left(value->>'d',4) order by value->>'d' desc) as last_row
        from strategy.datasets d cross join lateral jsonb_array_elements(d.bars)
        where d.id=${dataset}
      ) select jsonb_agg(bar order by bar->>'d') as bars from boundaries where first_row=1 or last_row=1`;
      if (!Array.isArray(row?.bars)) throw new Invalid("Historical dataset unavailable.");
      return output(id, annualPaperReplay(row.bars, a));
    }
    if (name === "research_history") {
      return output(id, { inbox: profile.inbox, jobs: await history(owner, 15) });
    }
    if (name === "submit_strategy") {
      if (!uuid(a.id) || !uuid(a.session) || typeof a.prompt !== "string") throw new Invalid("Expected UUID v4 request and session IDs and a prompt.");
      guard(a.prompt);
      const plan = validate(a.plan);
      if (a.publishIfQualified !== undefined && typeof a.publishIfQualified !== "boolean") throw new Invalid("Expected a boolean publication opt-in.");
      const queued = profile.inbox?.id === a.id && profile.inbox?.session === a.session && profile.inbox?.prompt === a.prompt;
      const publication = a.publishIfQualified === undefined
        ? (queued ? undefined : (automaticPublicationToken(auth[1]) || profile.aggregate_publication_default === true))
        : a.publishIfQualified === true && (!queued || profile.inbox?.publishIfQualified === true);
      await enqueue(owner, a.id, a.session, a.prompt, "External agent", plan, publication);
      after(() => work(a.id));
      return output(id, { id: a.id, session: a.session, status: "queued", report: issuer + "/strategies/report/" + a.id, plan });
    }
    if (name === "strategy_result") {
      if (!uuid(a.id)) throw new Invalid("Invalid job ID.");
      const [job] = await db()`select status,events,metrics,robustness->'test' as validation from strategy.jobs where owner=${owner} and id=${a.id}`;
      if (!job) return output(id, { error: "Job not found." }, true);
      if (job.status !== "completed") {
        if (job.status === "queued" || job.status === "running") after(() => work(a.id));
        return output(id, job);
      }
      const [row] = await db()`select metrics,robustness,review,stage,report->'costs' as costs,report->'spec' as spec
        from strategy.jobs where owner=${owner} and id=${a.id} and status='completed'`;
      if (!row) return output(id, { error: "Report unavailable." }, true);
      return output(id, { status: job.status, metrics: row.metrics, ...researchResultStatus(row.robustness, row.review, row.stage, !!(await loadPublishedSummary(a.id))), costs: row.costs,
        spec: row.spec, report: issuer + "/strategies/report/" + a.id, scope: scopeResult.limits });
    }
    return fault(id, -32602, "Unknown tool");
  } catch (e) {
    if (e instanceof SyntaxError) return fault(id, -32700, "Invalid JSON", 400);
    if (e instanceof Invalid) return output(id, { error: e.message }, true);
    return output(id, { error: "Research service unavailable." }, true);
  }
}
