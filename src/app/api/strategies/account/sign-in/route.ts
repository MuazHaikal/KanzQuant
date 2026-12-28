import { NextResponse } from "next/server";
import { flowChallenge, googleAuthConfig, googleFlowCookie, newGoogleFlow, signedFlow } from "@/lib/strategies/google-account";
export async function GET() {
  const config = googleAuthConfig();
  if (!config) return new Response(null, { status: 404 });
  const flow = newGoogleFlow();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirect,
    response_type: "code", scope: "openid email", state: flow.state,
    nonce: flow.nonce, code_challenge: flowChallenge(flow.verifier),
    code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  const response = NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  response.cookies.set(googleFlowCookie, signedFlow(flow, config.clientSecret),
    { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return response;
}
