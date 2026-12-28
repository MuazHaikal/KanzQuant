import { NextRequest, NextResponse } from "next/server";
import { googleConfig, flowCookie, readFlow } from "@/lib/strategies/google-auth";
import { customerCookie } from "@/lib/strategies/customer";
import { db, hash, token } from "@/lib/strategies/store";

export async function GET(req: NextRequest) {
  const config = googleConfig();
  if (!config) return new Response(null, { status: 404 });
  const destination = new URL("/strategies/access", config.origin);
  destination.searchParams.set("status", "signin-failed");
  const response = (ok: boolean, session?: string) => {
    if (ok) destination.searchParams.delete("status");
    const result = NextResponse.redirect(destination, { status: 303,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    result.cookies.set(flowCookie, "", { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: 0 });
    if (ok && session) result.cookies.set(customerCookie, session, {
      path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30
    });
    return result;
  };
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const flow = readFlow(req.cookies.get(flowCookie)?.value, config.clientSecret, state);
  if (!flow || !code || code.length > 2048 || req.nextUrl.searchParams.has("error")) return response(false);
  try {
    const { tokens } = await config.client.getToken({ code, codeVerifier: flow.verifier, redirect_uri: config.redirectUri });
    if (!tokens.id_token) return response(false);
    const ticket = await config.client.verifyIdToken({ idToken: tokens.id_token, audience: config.clientId });
    const payload = ticket.getPayload();
    if (!payload?.sub || payload.nonce !== flow.nonce || payload.email_verified !== true ||
        !["accounts.google.com", "https://accounts.google.com"].includes(payload.iss)) return response(false);
    // A stable Google subject maps to one permanent workspace, regardless of device.
    // The initial owner is random; a subsequent sign-in preserves the existing mapping.
    const candidate = hash(token());
    const session = token();
    const sql = db();
    const results = await sql.transaction([
      sql`insert into strategy.owners(id) values (${candidate}) on conflict do nothing`,
      sql`with account as (
          insert into strategy.customer_accounts (google_subject, owner) values (${payload.sub}, ${candidate})
          on conflict (google_subject) do update set google_subject=excluded.google_subject returning owner
        )
        insert into strategy.customer_sessions (digest,owner,expires_at)
        select ${hash(session)}, owner, now()+interval '30 days' from account
        returning owner`
    ]);
    if (!results.at(-1)?.length) return response(false);
    return response(true, session);
  } catch {
    return response(false);
  }
}
