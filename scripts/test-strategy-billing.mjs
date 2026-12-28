import assert from "node:assert/strict";
import test from "node:test";
import { paidUntil } from "../src/lib/strategies/billing.ts";

const subscription = {
  livemode: false, status: "active",
  items: { has_more: false, data: [{
    current_period_end: 2000000000, quantity: 1,
    price: { id: "price_pilot", currency: "myr", unit_amount: 2900,
      recurring: { interval: "month", interval_count: 1 } },
  }] },
  latest_invoice: { status: "paid", amount_paid: 2900 },
};
test("only a paid sandbox subscription for the configured monthly price unlocks access", () => {
  assert.equal(paidUntil(subscription, "price_pilot"), 2000000000);
  assert.equal(paidUntil(subscription, "price_other"), 0);
  for (const override of [
    { livemode: true }, { status: "canceled" }, { status: "past_due" },
    { latest_invoice: { status: "open", amount_paid: 0 } },
    { latest_invoice: { status: "paid", amount_paid: 0 } },
    { items: { has_more: true, data: subscription.items.data } },
  ]) assert.equal(paidUntil({ ...subscription, ...override }, "price_pilot"), 0);
});
