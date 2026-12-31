import { createHash, timingSafeEqual } from "node:crypto";

// Only the hash of a randomly generated 32-byte base64url credential is configured.
// The account grants no subscription, administrative, or broker permissions.
export const reviewerUsername = "kanzquant-review";
export function reviewerLoginEnabled(config = process.env.KQ_REVIEW_PASSWORD_HASH) {
  return typeof config === "string" && /^[a-f0-9]{64}$/.test(config);
}
export function verifyReviewerLogin(username: string, password: string, config = process.env.KQ_REVIEW_PASSWORD_HASH) {
  if (!reviewerLoginEnabled(config) || username !== reviewerUsername || !/^[A-Za-z0-9_-]{43}$/.test(password)) return false;
  const candidate = createHash("sha256").update(password).digest();
  return timingSafeEqual(candidate, Buffer.from(config!, "hex"));
}
