import { CodeChallengeMethod } from "google-auth-library";
import { NextResponse } from "next/server";
import { challenge, flowCookie, freshFlow, googleConfig, sealFlow } from "@/lib/strategies/google-auth";
export async function GET() {
  const config = googleConfig();
  if (!config) return new Response(null, { status: 404 });
  const flow = freshFlow();
  const url = config.client.generateAuthUrl({
    access_type: "online", scope: ["openid", "email"], prompt: "select_account",
    state: flow.state, nonce: flow.nonce, code_challenge: challenge(flow.verifier),
    code_challenge_method: CodeChallengeMethod.S256,
  });
  const res = NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  res.cookies.set(flowCookie, sealFlow(flow, config.clientSecret), {
    httpOnly: true, secure: config.origin.protocol === "https:", sameSite: "lax", path: "/", maxAge: 600
  });
  return res;
}
