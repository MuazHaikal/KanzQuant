import { after, NextRequest, NextResponse } from "next/server";
import {
  agentOwner,
  cookieName,
  db,
  enqueue,
  hash,
  history,
  browserOwner,
  token,
  uuid,
} from "@/lib/strategies/store";
import { guard, interpret, Invalid, validate } from "@/lib/strategies/spec";
import { workOnWeb as work } from "@/lib/strategies/web-worker";
import { publishQualified } from "@/lib/strategies/publication-store";
import { googleCustomerCookie } from "@/lib/strategies/google-account";
export const maxDuration = 60;
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const denied = () => reply({ error: "Unauthorized research request." }, 401);
const publicationProfile = (owner: string) => hash("publication-preference-v1:" + owner);
const offline = () => reply({ error: "Research storage unavailable. Try again later." }, 503);
async function identity(req: NextRequest) {
  const auth = req.headers.get("authorization");
  return auth ? await agentOwner(auth) : await browserOwner(req.cookies.get(googleCustomerCookie)?.value, req.cookies.get(cookieName)?.value);
}
export async function GET(req: NextRequest) {
  try {
    const owner = await identity(req);
    if (!owner) return req.headers.has("authorization") ? denied() : reply({ jobs: [], publicationProfile: null });
    const [jobs, [profile]] = await Promise.all([
      history(owner),
      db()`select agent_hash is not null and agent_until>now() as paired,case when agent_until>now() then inbox end as inbox from strategy.owners where id=${owner}`,
    ]);
    const pending = jobs.find((j) => j.status === "queued" || j.status === "running");
    if (pending && Date.now() - Date.parse(pending.created) > 61000) after(() => work(pending.id));
    return reply({ jobs, paired: profile?.paired, inbox: profile?.inbox, publicationProfile: publicationProfile(owner) });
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
      const out = reply({ ...(data as object), publicationProfile: publicationProfile(owner) });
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
    if (!agent && ["submit","route"].includes(action) && body.publicationProfile !== undefined &&
        body.publicationProfile !== (existing ? publicationProfile(owner) : null))
      throw new Invalid("Workspace changed. Refresh before submitting research.");
    const publicationAllowed = !agent && body.publishIfQualified === true;
    if (!uuid(id)) throw new Invalid("Expected a unique request ID.");
    if (!agent && action === "route") {
      if (typeof prompt !== "string" || !uuid(session)) throw new Invalid("Invalid objective.");
      guard(prompt);
      const [sent] =
        await sql`update strategy.owners set inbox=${JSON.stringify({ id, session, prompt, publishIfQualified: publicationAllowed })}::jsonb where id=${owner} and agent_hash is not null and agent_until>now() and inbox is null returning id`;
      if (!sent) throw new Invalid("Issue a token or clear the pending objective first.");
      return respond({ id, session });
    }
    if (!agent && action === "clear") {
      await sql`update strategy.owners set inbox=null where id=${owner} and inbox->>'id'=${id}`;
      return respond({ id });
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
        await sql`select plan from strategy.jobs where owner=${owner} and session=${session} order by created desc limit 1`;
      const plan = provider === "Rules" ? interpret(prompt, prior?.plan) : validate(body.plan);
      await enqueue(owner, id, session, prompt, provider, plan, agent ? undefined : publicationAllowed);
      after(() => work(id));
      return respond({ id, session, plan });
    }
    if (!agent && (action === "consent" || action === "withdraw")) {
      const [saved] =
        await sql`update strategy.jobs set review=${action === "consent" ? "requested" : "withdrawn"},consent_at=case when ${action === "consent"} then now() else null end,approved_at=null where owner=${owner} and id=${id} and status='completed' returning id`;
      if (!saved) return denied();
      if (action === "consent") await publishQualified(id).catch(() => false);
      return respond({ id });
    }
    if (!["pause", "cancel", "resume"].includes(action)) throw new Invalid("Unknown action");
    const next = action === "pause" ? "paused" : action === "cancel" ? "cancelled" : "queued";
    const [changed] =
      await sql`update strategy.jobs set status=${next},lease=null,expires=null,events=events||jsonb_build_array(${"Job " + next}::text)
 where owner=${owner} and id=${id} and ((status in ('queued','running') and ${action !== "resume"}) or (status='paused' and ${action !== "pause"}))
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
