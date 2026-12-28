import { NextRequest, NextResponse } from "next/server";
import { exchangeGoogleCode, establishCustomerSession, googleAuthConfig, googleCustomerCookie, googleFlowCookie, verifyFlow } from "@/lib/strategies/google-account";

export async function GET(request: NextRequest) {
  const config = googleAuthConfig();
  if (!config) return new Response(null, { status: 404 });
  const target = new URL("/strategies/access", config.origin);
  const makeResponse = (success: boolean, session?: string) => {
    if (!success) target.searchParams.set("status", "signin-failed");
    const response = NextResponse.redirect(target, { status: 303,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    response.cookies.set(googleFlowCookie, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
    if (session && success) response.cookies.set(googleCustomerCookie, session,
      { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 30 * 86400 });
    return response;
  };
  const flow = verifyFlow(request.cookies.get(googleFlowCookie)?.value,
    request.nextUrl.searchParams.get("state"), config.clientSecret);
  const code = request.nextUrl.searchParams.get("code");
  if (!flow || !code || code.length > 2048 || request.nextUrl.searchParams.has("error")) return makeResponse(false);
  try {
    const subject = await exchangeGoogleCode(config, code, flow);
    if (!subject) return makeResponse(false);
    return makeResponse(true, await establishCustomerSession(subject));
  } catch { return makeResponse(false); }
}
