import assert from "node:assert/strict";
import test from "node:test";
import { classifySubscription } from "../src/lib/strategies/mcp-subscription.ts";

test("test payments never become commercial strategy access", () => {
  const active = classifySubscription(true, false);
  assert.equal(active.testSubscriptionActive, true);
  assert.equal(active.paidStrategyAccess, false);
  assert.equal(active.canRunPublishedStrategies, false);
  const blocked = classifySubscription(true, true);
  assert.equal(blocked.testSubscriptionActive, false);
  assert.equal(blocked.paidStrategyAccess, false);
  assert.equal(classifySubscription(false, false).testSubscriptionActive, false);
});
