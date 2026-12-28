import { createHash, timingSafeEqual } from "node:crypto";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";
import { NextRequest, NextResponse } from "next/server";
import { customerCookie, pilotOrigin } from "@/lib/strategies/customer";
import { db, hash, token } from "@/lib/strategies/store";

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const flowCookie = process.env.VERCEL ? "__Host-kq-signin" : "kq-signin";
const route = "/api/strategies/account/";
const digest = (value: string) => createHash("sha256").update(value).digest("base64url");

function redirect(url: URL) {
  return NextResponse.redirect(url, { status: 303, headers });
}

export async function GET(req: NextRequest, context: { params: Promise<{ action: string }> }) {
  const origin = pilotOrigin();
  const clientId = process.env.KQ_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.KQ_GOOGLE_CLIENT_SECRET;
  if (!origin || !clientId || !clientSecret) return new Response(null, { status: 404, headers });
  const callback = new URL(route + "callback", origin).href;
  const client = new OAuth2Client(clientId, clientSecret, callback);
  const cookie = { httpOnly: true, secure: origin.protocol === "https:", sameSite: "lax" as const, path: "/" };
  const { action } = await context.params;

  if (action === "sign-in") {
    const state = token(), verifier = token(), nonce = token();
    const target = client.generateAuthUrl({
      scope: ["openid"], state, code_challenge: digest(verifier),
      code_challenge_method: CodeChallengeMethod.S256,
    });
    const url = new URL(target);
    url.searchParams.set("nonce", nonce);
    const response = redirect(url);
    response.cookies.set(flowCookie, [state, verifier, nonce].join("."), { ...cookie, maxAge: 600 });
    return response;
  }
  if (action !== "callback") return new Response(null, { status: 404, headers });

  const destination = new URL("/strategies/access", origin);
  try {
    const flow = req.cookies.get(flowCookie)?.value ?? "";
    const state = req.nextUrl.searchParams.get("state") ?? "";
    const code = req.nextUrl.searchParams.get("code");
    if (!/^[a-f0-9]{64}(\.[a-f0-9]{64}){2}$/.test(flow) || !/^[a-f0-9]{64}$/.test(state) || !code)
      throw new Error("Invalid flow");
    const [expectedState, verifier, nonce] = flow.split(".");
    if (!timingSafeEqual(Buffer.from(state), Buffer.from(expectedState))) throw new Error("Invalid state");
    const { tokens } = await client.getToken({ code, codeVerifier: verifier });
    if (!tokens.id_token) throw new Error("Missing ID token");
    const payload = (await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId })).getPayload();
    if (!payload?.sub || (payload as { nonce?: string }).nonce !== nonce) throw new Error("Invalid identity");
    const candidate = hash(token()), session = token(), sql = db();
    // Google subject is the stable account ID. A legacy browser cookie cannot claim it.
    await sql.transaction([
      sql`select pg_advisory_xact_lock(hashtextextended(${payload.sub}, 7721))`,
      sql`insert into strategy.owners(id) select ${candidate} where not exists (select from strategy.customer_accounts where google_subject=${payload.sub})`,
      sql`insert into strategy.customer_accounts(google_subject, owner) values (${payload.sub}, ${candidate}) on conflict (google_subject) do nothing`,
      sql`insert into strategy.customer_sessions(digest,owner,expires_at)
        select ${hash(session)}, owner, now()+interval '30 days' from strategy.customer_accounts where google_subject=${payload.sub}`,
    ]);
    const response = redirect(destination);
    response.cookies.set(flowCookie, "", { ...cookie, maxAge: 0 });
    response.cookies.set(customerCookie, session, { ...cookie, maxAge: 86400 * 30 });
    return response;
  } catch {
    destination.searchParams.set("status", "signin-failed");
    const response = redirect(destination);
    response.cookies.set(flowCookie, "", { ...cookie, maxAge: 0 });
    return response;
  }
}
