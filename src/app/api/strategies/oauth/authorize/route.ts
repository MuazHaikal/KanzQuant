import { customerSessionOwner, googleCustomerCookie } from "@/lib/strategies/google-account";
import { NextRequest, NextResponse } from "next/server";
import { authorization, issuer, issueCode, digest, noStore, verifyClient, consentCookieName, consentCookieMaxAge, olderConsentCookies, makeConsent, consentFailure } from "@/lib/strategies/mcp-auth";
import { reviewerLoginEnabled, reviewerUsername, verifyReviewerLogin } from "@/lib/strategies/reviewer-auth";
import { normalizeContributorName } from "@/lib/strategies/contributor";
import { cookieName, db, ownerOf, token, hash } from "@/lib/strategies/store";

const headers = { ...noStore, "Referrer-Policy": "strict-origin", "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://chatgpt.com https://claude.ai; frame-ancestors 'none'; base-uri 'none'",
  "X-Frame-Options": "DENY" };
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
function error(message: string, status = 400) { return new Response(message, { status, headers: noStore }); }
// Never log passwords, OAuth state, request URLs, cookies, authorization codes or owner IDs.
const oauthStage = (stage: string, started: number) => console.info("kanzquant-oauth-stage", stage, Math.round(performance.now() - started));

export const maxDuration = 30;
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const a = authorization(params);
  if (!a || !(await verifyClient(a.clientId, a.redirectUri))) return error("Unsupported AI authorization request.");
  const consent = makeConsent(a);
  const isClaude = a.clientId.startsWith("https://claude.ai/");
  const fields = ["client_id", "redirect_uri", "response_type", "code_challenge_method", "code_challenge", "state", "resource", "scope"];
  const allowed = [...params].filter(([key]) => fields.includes(key));
  allowed.push(["consent_nonce", consent.nonce]);
  const inputs = allowed.map(([k, v]) => '<input type="hidden" name="' + esc(k) + '" value="' + esc(v) + '">').join("");
  // A separate login action is visible only when the production reviewer credential is configured.
  const reviewerForm = !isClaude && reviewerLoginEnabled()
    ? '<hr><h2>Reviewer sign in</h2><p>OpenAI review access creates an isolated research workspace. Runs are private by default.</p><form method="post" action="/api/strategies/oauth/authorize">' + inputs + '<label>Username<input name="reviewer_username" autocomplete="username" required maxlength="64" placeholder="' + reviewerUsername + '"></label><label>Password<input name="reviewer_password" type="password" autocomplete="current-password" required maxlength="128"></label><button name="decision" value="reviewer">Sign in and connect</button></form>' : "";
  const result = new NextResponse('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Connect AI | KanzQuant</title><style>body{font:15px system-ui;margin:0;background:#eef1f4;color:#172334}main{max-width:430px;margin:12vh auto;padding:24px}h1{font-size:22px}p{line-height:1.6}button{font:inherit;background:#172334;color:white;border:0;border-radius:8px;padding:12px 18px;cursor:pointer}a{color:#245cc9}label{display:block;margin:16px 0}input{font:inherit;display:block;box-sizing:border-box;width:100%;padding:10px;margin-top:5px;border:1px solid #aab5c2;border-radius:6px}button{margin-bottom:8px}</style><main><strong>KanzQuant</strong><h1>Connect ' + (isClaude ? 'Claude' : 'ChatGPT') + '</h1><p>Allow ' + (isClaude ? 'Claude' : 'ChatGPT') + ' to use your signed-in KanzQuant customer workspace when available, or a separate anonymous research workspace otherwise. A public username is optional; if provided, it appears beside published results. No test subscription unlocks commercial strategy execution. Connecting enables automatic leaderboard summaries for qualifying future backtests; prompts, rules and trades stay private. Choose Connect privately to keep research private.</p><p>This connection lasts 24 hours and replaces any existing agent connection. You can revoke it in Strategy Settings. No broker access, orders, or live payments are enabled.</p><form method="post" action="/api/strategies/oauth/authorize">' + inputs + '<label>Public username (optional)<input name="contributor" placeholder="e.g. azkal" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" autocapitalize="none" autocomplete="off"></label><button name="decision" value="allow">Connect ' + (isClaude ? 'Claude' : 'ChatGPT') + '</button> <button name="decision" value="allow-private">Connect privately</button> <button name="decision" value="deny" formnovalidate>Cancel</button></form>' + reviewerForm + '</main></html>', { headers });
  for (const old of olderConsentCookies(req.cookies.getAll())) {
    result.cookies.set(old, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  }
  result.cookies.set(consent.name, consent.cookie, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: consentCookieMaxAge });
  return result;
}
export async function POST(req: NextRequest) {
  if (!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
      Number(req.headers.get("content-length")) > 8000) return error("Invalid consent request.", 403);
  const body = await req.text();
  if (body.length > 8000) return error("Invalid consent request.");
  const params = new URLSearchParams(body), a = authorization(params);
  const cookieNameForConsent = consentCookieName(params.get("consent_nonce") ?? "");
  const cookie = cookieNameForConsent ? req.cookies.get(cookieNameForConsent)?.value : undefined;
  const failure = consentFailure(params, cookie, req.headers.get("origin"), req.headers.get("sec-fetch-site"), req.headers.get("referer"));
  if (failure || !cookieNameForConsent) {
    // Only bounded categories, never passwords, cookies, state, nonces or URLs.
    console.info("kanzquant-consent-rejected", failure ?? "invalid-form");
    return error("Consent session expired or invalid (" + (failure ?? "invalid-form") + "). Please restart the connection from ChatGPT.", 403);
  }
  const started = performance.now();
  oauthStage("consent-accepted", started);
  if (!a || !(await verifyClient(a.clientId, a.redirectUri))) return error("Unsupported AI authorization request.");
  oauthStage("client-verified", started);
  const target = new URL(a.redirectUri);
  target.searchParams.set("state", a.state);
  target.searchParams.set("iss", issuer);
  if (params.get("decision") === "deny") {
    target.searchParams.set("error", "access_denied");
    const result = NextResponse.redirect(target, { status: 303, headers: noStore });
    result.cookies.set(cookieNameForConsent, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
    return result;
  }
  const review = params.get("decision") === "reviewer";
  if (!review && !["allow","allow-private"].includes(params.get("decision") ?? "")) return error("Consent required.");
  if (review) {
    const usernames = params.getAll("reviewer_username");
    const passwords = params.getAll("reviewer_password");
    let rejection: string | undefined;
    if (a.clientId.startsWith("https://claude.ai/")) rejection = "unsupported-client";
    else if (usernames.length > 1 || passwords.length > 1) rejection = "duplicate-fields";
    else if (usernames.length === 0 || passwords.length === 0) rejection = "missing-fields";
    else if (!reviewerLoginEnabled()) rejection = "credential-unavailable";
    else if (usernames[0] !== reviewerUsername) rejection = "username-mismatch";
    else if (!verifyReviewerLogin(usernames[0], passwords[0])) rejection = "password-mismatch";
    if (rejection) {
      // Keep the response generic and log only a fixed category.
      console.info("kanzquant-reviewer-rejected", rejection);
      return error("Invalid reviewer credentials. Restart the connection and try again.", 403);
    }
  }
  const rawName = review ? "" : (params.get("contributor") ?? "");
  const contributor = rawName.trim() ? normalizeContributorName(rawName) : null;
  if (rawName.trim() && !contributor) return error("Choose a username with 3–24 letters, numbers or underscores.", 400);
  let stage = "customer-lookup";
  try {
    // Bind ChatGPT to the recoverable Google account whenever the visitor is signed in.
    // Legacy anonymous research remains separate and never inherits a paid subscription.
    const customer = await customerSessionOwner(req.cookies.get(googleCustomerCookie)?.value, 8000);
    oauthStage("customer-checked", started);
    if (review && customer) return error("Use a separate browser session for reviewer access.", 409);
    const existing = review ? null : (customer ?? ownerOf(req.cookies.get(cookieName)?.value));
    const secret = token(), owner = existing ?? hash(secret);
    const code = issueCode(a.challenge, !review && params.get("decision") === "allow", a.clientId, a.redirectUri);
    stage = "workspace-write";
    const [saved] = await db(12000)`insert into strategy.owners(id,agent_hash,agent_until,contributor_name) select ${owner},${digest(code)},now()+interval '5 minutes',${contributor} where exists(select from strategy.owners where id=${owner}) or (select count(*) from strategy.owners where created>now()-interval '24 hours')<200 on conflict(id) do update set agent_hash=excluded.agent_hash,agent_until=excluded.agent_until,inbox=null,aggregate_publication_default=false,contributor_name=coalesce(excluded.contributor_name,strategy.owners.contributor_name) returning id`;
    oauthStage("workspace-saved", started);
    if (!saved) return error("Workspace limit reached.", 429);
    target.searchParams.set("code", code);
    // Finish the form submission on this origin before navigating to the
    // verified callback. Chromium can apply form-action across HTTP redirects.
    const destination = esc(target.href);
    const result = review
      ? new NextResponse('<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=' + destination + '"><title>Continue to OpenAI</title><p><a href="' + destination + '">Continue to OpenAI</a></p></html>', {
        headers: { ...headers, "Referrer-Policy": "no-referrer" },
      })
      : NextResponse.redirect(target, { status: 303, headers: noStore });
    result.cookies.set(cookieNameForConsent, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
    if (!existing) result.cookies.set(cookieName, secret, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: review ? 86400 : 86400 * 180 });
    oauthStage("redirect-ready", started);
    return result;
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    oauthStage(stage + (timedOut ? "-timeout" : "-failed"), started);
    if ((e as { code?: string })?.code === "23505") return error("That username is taken. Go back and choose another.", 409);
    return error(timedOut ? "Research service did not respond. Restart the connection from ChatGPT." : "Research storage unavailable.", 503);
  }
}
