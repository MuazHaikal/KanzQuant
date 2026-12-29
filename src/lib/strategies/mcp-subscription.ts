import { db, listings } from "./store.ts";

// Sandbox billing grants are deliberately NOT commercial entitlements.
// A cancelled or expired payment is never considered an active test grant.
export function classifySubscription(activeTestGrant: boolean, blocked: boolean) {
  return {
    testSubscriptionActive: activeTestGrant && !blocked,
    paidStrategyAccess: false,
    tier: "test_only",
    canRunPublishedStrategies: false,
    message: activeTestGrant && !blocked
      ? "Stripe sandbox subscription verified. Paid strategy execution is not launched."
      : "No active Stripe sandbox subscription for this Google customer account.",
  };
}
export async function strategySubscription(owner: string) {
  const [row] = await db()`select
    a.risk_blocked as blocked,
    exists (
      select 1 from strategy.test_access_grants g
      where g.owner=a.owner and g.revoked_at is null and g.expires_at>now()
    ) as active_test_grant
    from strategy.customer_accounts a where a.owner=${owner}`;
  return classifySubscription(row?.active_test_grant === true, row?.blocked === true);
}
export async function publicCatalogue() {
  // Only independently approved, published research may appear. Do not
  // expose strategy plans, source code, signals, or unapproved data.
  const rows = await listings();
  return {
    publishedCount: rows.length,
    countScope: "Up to 200 qualifying historical summaries",
    strategies: rows,
    leaderboard: "https://kanz-quant.vercel.app/strategies/leaderboard",
    scope: "Historical validation summaries, retrospective universe; not a prediction or investment recommendation.",
    paidReuseAvailable: false,
    explanation: "No commercially cleared strategy reuse is launched. Test subscriptions cannot execute protected strategies."
  };
}
