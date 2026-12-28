import Stripe from "stripe";
import { db } from "./store.ts";


export function billingConfig() {
  const origin = process.env.VERCEL_ENV === "production" && process.env.KQ_STRIPE_TEST_CHECKOUT_ENABLED === "1"
    ? new URL("https://kanz-quant.vercel.app") : null;
  const key = process.env.KQ_STRIPE_SECRET_KEY;
  const price = process.env.KQ_STRIPE_PRICE;
  const webhookSecret = process.env.KQ_STRIPE_WEBHOOK_SECRET;
  if (!origin || !key?.startsWith("rk_test_") || !price?.startsWith("price_") || !webhookSecret?.startsWith("whsec_")) return null;
  return { origin, price, webhookSecret, stripe: new Stripe(key) };
}
type Billing = NonNullable<ReturnType<typeof billingConfig>>;
const objectId = (object: string | { id: string } | null | undefined) => typeof object === "string" ? object : object?.id;

async function customerSubscriptions(stripe: Stripe, customer: string) {
  return stripe.subscriptions.list({ customer, status: "all", limit: 100, expand: ["data.latest_invoice"] });
}

export function paidUntil(subscription: Stripe.Subscription, price: string) {
  const [item] = subscription.items.data;
  const invoice = subscription.latest_invoice;
  if (subscription.livemode || subscription.status !== "active" ||
      subscription.items.has_more || subscription.items.data.length !== 1 ||
      item.price.id !== price || item.price.currency !== "myr" || item.price.unit_amount !== 990 ||
      item.price.recurring?.interval !== "month" || item.price.recurring.interval_count !== 1 ||
      item.quantity !== 1 || !invoice || typeof invoice === "string" ||
      invoice.status !== "paid" || invoice.amount_paid <= 0) return 0;
  return item.current_period_end;
}

export async function stripeCustomer(config: Billing, owner: string) {
  const sql = db();
  const [account] = await sql`select stripe_test_customer from strategy.customer_accounts where owner=${owner}`;
  if (!account) throw new Error("Missing customer account");
  if (account.stripe_test_customer) return account.stripe_test_customer as string;
  const customer = await config.stripe.customers.create({}, { idempotencyKey: "kq-customer-" + owner });
  if (customer.livemode) throw new Error("Unexpected Stripe environment");
  const [saved] = await sql`update strategy.customer_accounts set stripe_test_customer=coalesce(stripe_test_customer,${customer.id})
    where owner=${owner} returning stripe_test_customer`;
  return saved.stripe_test_customer as string;
}

export async function startCheckout(config: Billing, owner: string) {
  const customer = await stripeCustomer(config, owner);
  const subscriptions = await customerSubscriptions(config.stripe, customer);
  if (subscriptions.has_more || subscriptions.data.some(s => !["canceled", "incomplete_expired"].includes(s.status)))
    throw new Error("Manage your existing subscription in Stripe.");
  const sql = db();
  const [reservation] = await sql`update strategy.customer_accounts
    set checkout_id=case when checkout_until>now() then checkout_id else gen_random_uuid() end,
        checkout_until=case when checkout_until>now() then checkout_until else date_trunc('second',now())+interval '1 hour' end
    where owner=${owner} and not risk_blocked returning checkout_id,extract(epoch from checkout_until)::bigint::text as expiry`;
  if (!reservation) throw new Error("Checkout unavailable");
  const back = new URL("/strategies/access", config.origin).href;
  const session = await config.stripe.checkout.sessions.create({
    mode: "subscription", customer,
    line_items: [{ price: config.price, quantity: 1 }],
    expires_at: Number(reservation.expiry),
    success_url: back + "?status=processing",
    cancel_url: back,
    integration_identifier: "kanzquant_checkout_tzmqpjca",
  }, { idempotencyKey: "kq-checkout-" + reservation.checkout_id });
  if (!session.url || session.livemode || session.status !== "open") throw new Error("Checkout unavailable");
  return session.url;
}

export async function reconcile(config: Billing, customer: string, block: boolean) {
  const sql = db();
  const [account] = await sql`select owner, nextval('strategy.billing_reconciliation')::text as revision
    from strategy.customer_accounts where stripe_test_customer=${customer}`;
  if (!account) return;
  const { owner, revision } = account;
  if (block) {
    await sql.transaction([
      sql`update strategy.customer_accounts set risk_blocked=true where owner=${owner}`,
      sql`update strategy.test_access_grants set revoked_at=now() where owner=${owner}`,
    ]);
    return;
  }
  const { data, has_more } = await customerSubscriptions(config.stripe, customer);
  if (has_more) throw new Error("Subscription list incomplete");
  const expiry = Math.max(0, ...data.map(sub => paidUntil(sub, config.price)));
  // Account-row locking serializes grant updates. An older reconciliation cannot
  // overwrite a newer one, nor can one clear a payment-risk block.
  await sql`with current_account as (
    update strategy.customer_accounts set reconciliation=${revision}::bigint
    where owner=${owner} and reconciliation<${revision}::bigint returning owner,risk_blocked
  )
  insert into strategy.test_access_grants(owner,expires_at,revoked_at,reference)
    select owner,to_timestamp(${expiry}),
      case when risk_blocked or to_timestamp(${expiry})<=now() then now() end,'stripe sandbox (test only)'
    from current_account
  on conflict(owner) do update set expires_at=excluded.expires_at,revoked_at=excluded.revoked_at,reference=excluded.reference`;
}

export async function eventCustomer(config: Billing, event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return event.data.object.mode === "subscription" && event.data.object.payment_status === "paid"
        ? { customer: objectId(event.data.object.customer), block: false } : null;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "invoice.paid":
    case "invoice.payment_failed":
      return { customer: objectId(event.data.object.customer), block: false };
    case "charge.refunded":
      return { customer: objectId(event.data.object.customer), block: true };
    case "charge.dispute.created":
    case "radar.early_fraud_warning.created": {
      const charge = objectId(event.data.object.charge);
      if (!charge) return null;
      const data = await config.stripe.charges.retrieve(charge);
      return { customer: objectId(data.customer), block: true };
    }
    default:
      return null;
  }
}
