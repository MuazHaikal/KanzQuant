import { NextRequest, NextResponse } from "next/server";
import { billingConfig, eventCustomer, reconcile, startCheckout, stripeCustomer } from "@/lib/strategies/billing";
import { customerCookie, customerOwner } from "@/lib/strategies/customer";
import { db, hash } from "@/lib/strategies/store";

const headers = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest, context: { params: Promise<{ action: string }> }) {
  const config = billingConfig();
  if (!config) return new Response(null, { status: 404, headers });
  const { action } = await context.params;
  if (action === "webhook") {
    const signature = req.headers.get("stripe-signature");
    if (!signature || Number(req.headers.get("content-length")) > 256_000)
      return new Response(null, { status: 400, headers });
    const body = await req.text();
    if (body.length > 256_000) return new Response(null, { status: 413, headers });
    let event;
    try { event = config.stripe.webhooks.constructEvent(body, signature, config.webhookSecret); }
    catch { return new Response(null, { status: 400, headers }); }
    if (event.livemode) return new Response(null, { status: 400, headers });
    try {
      const target = await eventCustomer(config, event);
      if (target?.customer) await reconcile(config, target.customer, target.block);
      return new Response(null, { status: 204, headers });
    } catch { return new Response(null, { status: 503, headers }); }
  }

  if (req.headers.get("origin") !== config.origin.origin) return new Response(null, { status: 403, headers });
  const session = req.cookies.get(customerCookie)?.value;
  const owner = await customerOwner(session);
  if (!owner || !session) return new Response(null, { status: 401, headers });
  const back = new URL("/strategies/access", config.origin);
  const redirect = (url: URL | string) => NextResponse.redirect(url, { status: 303, headers });
  try {
    if (action === "checkout") return redirect(await startCheckout(config, owner));
    if (action === "portal") {
      const customer = await stripeCustomer(config, owner);
      const portal = await config.stripe.billingPortal.sessions.create({ customer, return_url: back.href });
      return redirect(portal.url);
    }
    if (action === "sign-out") {
      await db()`delete from strategy.customer_sessions where digest=${hash(session)} and owner=${owner}`;
      const response = redirect(back);
      response.cookies.set(customerCookie, "", { path: "/", httpOnly: true, sameSite: "lax",
        secure: config.origin.protocol === "https:", maxAge: 0 });
      return response;
    }
    return new Response(null, { status: 404, headers });
  } catch {
    back.searchParams.set("status", "billing-unavailable");
    return redirect(back);
  }
}
