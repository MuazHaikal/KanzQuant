import { engine, methodology } from "./spec.ts";
import { model } from "./cost.ts";
// Historical qualification only; not investment validation.
export const MIN_SHARPE = 1, MIN_TRADES = 30, MIN_SESSIONS = 720;
// New public-aggregate policy applies only to newly authorised summaries.
export const AGGREGATE_PUBLICATION_FROM = "2026-12-30T01:08:23Z";
export const VALIDATION_FROM = "2021-12-31", VALIDATION_TO = "2024-12-31";
type Validation = { sharpe: number | null; n: number; from: string; to: string };
export type PublicationEvidence = { test: Validation; trades: number };
export function qualification(e: PublicationEvidence) {
  const checks = {
    sharpe: typeof e.test.sharpe === "number" && Number.isFinite(e.test.sharpe) && e.test.sharpe > MIN_SHARPE,
    history: Number.isInteger(e.test.n) && e.test.n >= MIN_SESSIONS && e.test.from <= VALIDATION_FROM && e.test.to >= VALIDATION_TO,
    trades: Number.isInteger(e.trades) && e.trades >= MIN_TRADES,
  };
  return { qualifies: Object.values(checks).every(Boolean), checks };
}
export function clearance(raw: string | undefined) {
  if (!raw) return null;
  try {
    const x = JSON.parse(raw);
    if (typeof x.dataset !== "string" || !x.dataset ||
      typeof x.digest !== "string" || !/^[a-f0-9]{64}$/.test(x.digest) ||
      x.engine !== engine || x.methodology !== methodology || x.costModel !== model.id ||
      typeof x.reviewReference !== "string" || !x.reviewReference.trim() || x.reviewReference.length > 512) return null;
    return { dataset: x.dataset as string, digest: x.digest as string, reviewReference: x.reviewReference as string };
  } catch { return null; }
}
export const leaderboardPolicy = "Automatic historical leaderboard qualification requires validation Sharpe above 1.0, full 2022–24 validation (at least 720 daily returns), 30 closed validation trades, no exact duplicate, a public-summary connection preference or explicit release. Rules, prompts and trade history stay private.";
