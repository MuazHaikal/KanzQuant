import assert from "node:assert/strict";
import test from "node:test";
import { paidUntil } from "../src/lib/strategies/billing.ts";

const subscription = {
  livemode: false, status: "active",
  items: { has_more: false, data: [{
    current_period_end: 2000000000, quantity: 1,
    price: { id: "price_pilot", currency: "myr", unit_amount: 990,
      recurring: { interval: "month", interval_count: 1 } },
  }] },
  latest_invoice: { status: "paid", amount_paid: 990 },
};
test("only a paid sandbox subscription for the configured monthly price unlocks access", () => {
  assert.equal(paidUntil(subscription, "price_pilot"), 2000000000);
  assert.equal(paidUntil(subscription, "price_other"), 0);
  assert.equal(paidUntil({ ...subscription, cancel_at_period_end: true }, "price_pilot"), 2000000000);
  const oldPrice = { ...subscription.items.data[0], price: { ...subscription.items.data[0].price, unit_amount: 2900 } };
  assert.equal(paidUntil({ ...subscription, items: { has_more: false, data: [oldPrice] } }, "price_pilot"), 0);
  for (const override of [
    { livemode: true }, { status: "canceled" }, { status: "past_due" },
    { latest_invoice: { status: "open", amount_paid: 0 } },
    { latest_invoice: { status: "paid", amount_paid: 0 } },
    { items: { has_more: true, data: subscription.items.data } },
  ]) assert.equal(paidUntil({ ...subscription, ...override }, "price_pilot"), 0);
});

import { billingConfig } from "../src/lib/strategies/billing.ts";
test("checkout is not exposed without explicit production test mode", () => {
  const old = { VERCEL_ENV: process.env.VERCEL_ENV, KQ_STRIPE_TEST_CHECKOUT_ENABLED: process.env.KQ_STRIPE_TEST_CHECKOUT_ENABLED };
  try {
    process.env.VERCEL_ENV = "production";
    delete process.env.KQ_STRIPE_TEST_CHECKOUT_ENABLED;
    assert.equal(billingConfig(), null);
    process.env.KQ_STRIPE_TEST_CHECKOUT_ENABLED = "1";
    delete process.env.KQ_STRIPE_WEBHOOK_SECRET;
    assert.equal(billingConfig(), null);
  } finally {
    for (const [k,v] of Object.entries(old)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});
