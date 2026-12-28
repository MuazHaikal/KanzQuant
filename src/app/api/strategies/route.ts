import { browserOwner, customerCookie } from "@/lib/strategies/customer";
import { after, NextRequest, NextResponse } from "next/server";
import {
  agentOwner,
  cookieName,
  db,
  enqueue,
  hash,
  history,
  token,
  uuid,
} from "@/lib/strategies/store";
import { guard, interpret, Invalid, validate } from "@/lib/strategies/spec";
import { work } from "@/lib/strategies/worker";
import { sandboxAccessEnabled } from "@/lib/strategies/access-policy";
import { reusePublished, strategyAccess } from "@/lib/strategies/catalogue";
export const maxDuration = 60;
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const denied = () => reply({ error: "Unauthorized research request." }, 401);
const offline = () => reply({ error: "Research storage unavailable. Try again later." }, 503);
async function identity(req: NextRequest) {
  const auth = req.headers.get("authorization");
  return auth ? await agentOwner(auth) : await browserOwner(req.cookies.get(customerCookie)?.value, req.cookies.get(cookieName)?.value);
}
export async function GET(req: NextRequest) {
  try {
    const owner = await identity(req);
    if (!owner) return req.headers.has("authorization") ? denied() : reply({ jobs: [] });
    const [jobs, [profile]] = await Promise.all([
      history(owner),
      db()`select agent_hash is not null and agent_until>now() as paired,case when agent_until>now() then inbox end as inbox from strategy.owners where id=${owner}`,
    ]);
    const pending = jobs.find((j) => j.status === "queued" || j.status === "running");
    if (pending && Date.now() - Date.parse(pending.created) > 61000) after(() => work(pending.id));
    return reply({ jobs, paired: profile?.paired, inbox: profile?.inbox, strategyReuse: await strategyAccess(owner) });
  } catch {
    return offline();
  }
}
export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) return offline();
    const agent = req.headers.has("authorization");
    if (
      !agent &&
      (req.headers.get("origin") !==
        (process.env.VERCEL ? "https:" : req.nextUrl.protocol) + "//" + req.headers.get("host") ||
        req.headers.get("x-kq-research") !== "1")
    )
      return denied();
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 5000
    )
      return reply({ error: "Expected a small JSON request." }, 400);
    const raw = await req.text();
    if (raw.length > 5000) return reply({ error: "Request too large." }, 413);
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object") throw new Invalid("Invalid request");
    const { action, id, prompt, session } = body;
    const existing = await identity(req);
    if (!existing && (agent || !["submit", "issue"].includes(action))) return denied();
    const secret = token(),
      owner = existing || hash(secret),
      sql = db();
    const respond = (data: unknown) => {
      const out = reply(data);
      if (!existing)
        out.cookies.set(cookieName, secret, {
          httpOnly: true,
          sameSite: "lax",
          secure: !!process.env.VERCEL || req.nextUrl.protocol === "https:",
          path: "/",
          maxAge: 86400 * 180,
        });
      return out;
    };
    if (!agent && (action === "issue" || action === "revoke")) {
      const key = action === "issue" ? token() : null;
      const [changed] =
        await sql`insert into strategy.owners(id,agent_hash,agent_until) select ${owner},${key ? hash(key) : null},now()+interval '24 hours' where exists(select from strategy.owners where id=${owner}) or (select count(*) from strategy.owners where created>now()-interval '24 hours')<200 on conflict(id) do update set agent_hash=excluded.agent_hash,agent_until=excluded.agent_until,inbox=null returning id`;
      if (!changed) return reply({ error: "Workspace limit reached." }, 429);
      return respond({ key });
    }
    if (!uuid(id)) throw new Invalid("Expected a unique request ID.");
    if (!agent && action === "route") {
      if (typeof prompt !== "string" || !uuid(session)) throw new Invalid("Invalid objective.");
      guard(prompt);
      const [sent] =
        await sql`update strategy.owners set inbox=${JSON.stringify({ id, session, prompt })}::jsonb where id=${owner} and agent_hash is not null and agent_until>now() and inbox is null returning id`;
      if (!sent) throw new Invalid("Issue a token or clear the pending objective first.");
      return respond({ id, session });
    }
    if (!agent && action === "clear") {
      await sql`update strategy.owners set inbox=null where id=${owner} and inbox->>'id'=${id}`;
      return respond({ id });
    }
    if (action === "reuse") {
      if (!existing) return denied();
      const reused = await reusePublished(owner, body.source, id, session);
      after(() => work(id));
      return respond(reused);
    }
    if (action === "submit") {
      if (typeof prompt !== "string" || !uuid(session)) throw new Invalid("Invalid prompt or session.");
      guard(prompt);
      const provider = agent ? "External agent" : body.provider;
      if (
        !["External agent", "Rules", "Gemini Nano"].includes(provider) ||
        (!agent && provider === "External agent")
      )
        throw new Invalid("Unsupported provider.");
      const [prior] =
        await sql`select plan from strategy.jobs where owner=${owner} and session=${session} ${sql.unsafe(sandboxAccessEnabled() ? "and source_job is null" : "")} order by created desc limit 1`;
      const plan = provider === "Rules" ? interpret(prompt, prior?.plan) : validate(body.plan);
      await enqueue(owner, id, session, prompt, provider, plan);
      after(() => work(id));
      return respond({ id, session, plan });
    }
    if (!agent && (action === "consent" || action === "withdraw")) {
      const [saved] =
        await sql`update strategy.jobs set review=${action === "consent" ? "requested" : "withdrawn"},consent_at=case when ${action === "consent"} then now() else null end,approved_at=null where owner=${owner} and id=${id} and status='completed' ${sql.unsafe(sandboxAccessEnabled() ? 'and source_job is null' : '')} returning id`;
      return saved ? respond({ id }) : denied();
    }
    if (!["pause", "cancel", "resume"].includes(action)) throw new Invalid("Unknown action");
    const next = action === "pause" ? "paused" : action === "cancel" ? "cancelled" : "queued";
    const [changed] =
      await sql`update strategy.jobs set status=${next},lease=null,expires=null,events=events||jsonb_build_array(${"Job " + next}::text)
 where owner=${owner} and id=${id} and ((status in ('queued','running') and ${action !== "resume"}) or (status='paused' and ${action !== "pause"}))
 ${sql.unsafe(sandboxAccessEnabled() && next === "queued" ? "and exists(select from strategy.access_grants a where a.owner=strategy.jobs.owner and a.revoked_at is null and a.expires_at>now()) and (source_job is null or exists(select from strategy.jobs j join strategy.reuse_clearances c on c.job=j.id join strategy.evaluations e on e.job=j.id where j.id=strategy.jobs.source_job and c.revoked_at is null and j.status='completed' and j.review='approved' and j.consent_at is not null and j.cohort is not null and e.rights_confirmed and (j.stage='exploratory' or e.eligible)))" : "")}
 and (${next !== "queued"} or (attempts<3 and not exists(select from strategy.jobs where owner=${owner} and status in ('queued','running')))) and (${next !== "paused"} or attempts<3) returning id`;
    if (!changed) throw new Invalid("Job state changed or retry budget used. Refresh the session.");
    if (next === "queued") after(() => work(id));
    return respond({ id });
  } catch (e) {
    if (e instanceof Invalid || e instanceof SyntaxError)
      return reply({ error: e instanceof Invalid ? e.message : "Invalid JSON." }, 400);
    return offline();
  }
}
