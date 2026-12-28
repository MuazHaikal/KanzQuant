import test from "node:test";
import assert from "node:assert/strict";
import { freshFlow, sealFlow, readFlow, challenge } from "../src/lib/strategies/google-auth.ts";

test("OAuth flow is signed, short-lived and bound to the originating browser", () => {
  const now = 1798440000000, f = freshFlow(now), secret = "test-secret";
  const cookie = sealFlow(f, secret);
  assert.deepEqual(readFlow(cookie, secret, f.state, now + 1000), f);
  assert.equal(readFlow(cookie, secret, "other-state", now + 1000), null);
  assert.equal(readFlow(cookie, "wrong-secret", f.state, now + 1000), null);
  assert.equal(readFlow(cookie + "x", secret, f.state, now + 1000), null);
  assert.equal(readFlow(cookie, secret, f.state, now + 600001), null);
  assert.match(challenge(f.verifier), /^[a-zA-Z0-9_-]{43}$/);
});
