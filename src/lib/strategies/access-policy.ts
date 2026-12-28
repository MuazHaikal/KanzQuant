// This pilot is deliberately not a live billing mode. Never make it available in
// Vercel production, even if the opt-in flag is accidentally set there.
export function sandboxAccessEnabled(env: Record<string, string | undefined> = process.env) {
  return env.KQ_STRATEGY_ACCESS_SANDBOX === "1" &&
    (env.VERCEL_ENV === "preview" || (!env.VERCEL && env.NODE_ENV !== "production"));
}
export const accessUnavailable = "Strategy reuse is not available for this workspace.";
export const commercialUnavailable = "This strategy has not been cleared for reuse.";
export const publicScope = "Published research summaries only. Exploratory cohorts are not official rankings; retrospective results do not establish future returns or Shariah compliance.";
