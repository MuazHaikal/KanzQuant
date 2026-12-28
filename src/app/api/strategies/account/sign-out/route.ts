import { NextRequest, NextResponse } from "next/server";
import { googleAuthConfig, googleCustomerCookie, removeCustomerSession } from "@/lib/strategies/google-account";
export async function POST(request: NextRequest) {
  const config = googleAuthConfig();
  if (!config) return new Response(null, { status: 404 });
  if (request.headers.get("origin") !== config.origin) return new Response(null, { status: 403 });
  const session = request.cookies.get(googleCustomerCookie)?.value;
  if (session) await removeCustomerSession(session);
  const response = NextResponse.redirect(new URL("/strategies/access", config.origin), {
    status: 303, headers: { "Cache-Control": "no-store" }
  });
  response.cookies.set(googleCustomerCookie, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
