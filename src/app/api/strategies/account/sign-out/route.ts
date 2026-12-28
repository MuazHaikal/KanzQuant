import { NextRequest, NextResponse } from "next/server";
import { googleConfig } from "@/lib/strategies/google-auth";
import { customerCookie, customerOwner } from "@/lib/strategies/customer";
import { db, hash } from "@/lib/strategies/store";

export async function POST(req: NextRequest) {
  const config = googleConfig();
  if (!config) return new Response(null, { status: 404 });
  if (req.headers.get("origin") !== config.origin.origin) return new Response(null, { status: 403 });
  const session = req.cookies.get(customerCookie)?.value;
  if (session) {
    const owner = await customerOwner(session);
    if (owner) await db()`delete from strategy.customer_sessions where digest=${hash(session)} and owner=${owner}`;
  }
  const res = NextResponse.redirect(new URL("/strategies/access", config.origin), { status: 303,
    headers: { "Cache-Control": "no-store" } });
  res.cookies.set(customerCookie, "", { path: "/", maxAge: 0, httpOnly: true, secure: true, sameSite: "lax" });
  return res;
}
