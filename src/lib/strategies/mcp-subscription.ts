import { db } from "./store.ts";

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
  const [stats] = await db()`select count(*)::int as count
    from strategy.jobs j join strategy.evaluations e on e.job=j.id
    where j.status='completed' and j.review='approved'
      and j.consent_at is not null and e.rights_confirmed and j.cohort is not null
      and (j.stage='exploratory' or e.eligible)`;
  return {
    publishedCount: Number(stats?.count ?? 0),
    leaderboard: "https://kanz-quant.vercel.app/strategies/leaderboard",
    scope: "Published historical research only; not a prediction or investment recommendation.",
    paidReuseAvailable: false,
    explanation: "No commercially cleared strategy reuse is launched. Test subscriptions cannot execute protected strategies."
  };
}
