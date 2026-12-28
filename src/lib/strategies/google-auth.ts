import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { pilotOrigin } from "./customer.ts";

// OAuth is isolated to the test environment. No production sign-in is enabled.
export const flowCookie = process.env.VERCEL ? "__Host-kq-google-flow" : "kq-google-flow";
export function googleConfig() {
  const origin = pilotOrigin();
  const clientId = process.env.KQ_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.KQ_GOOGLE_CLIENT_SECRET;
  if (!origin || !clientId?.endsWith(".apps.googleusercontent.com") || !clientSecret) return null;
  const redirectUri = new URL("/api/strategies/account/callback", origin).href;
  return { origin, clientId, clientSecret, redirectUri,
    client: new OAuth2Client(clientId, clientSecret, redirectUri) };
}
type Flow = { state: string; nonce: string; verifier: string; expiry: number };
export function freshFlow(now = Date.now()): Flow {
  return { state: randomBytes(32).toString("base64url"), nonce: randomBytes(32).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"), expiry: now + 600_000 };
}
export function challenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}
export function sealFlow(flow: Flow, secret: string) {
  const data = Buffer.from(JSON.stringify(flow)).toString("base64url");
  const signature = createHmac("sha256", secret).update(data).digest("base64url");
  return data + "." + signature;
}
export function readFlow(value: string | undefined, secret: string, state: string | null, now = Date.now()): Flow | null {
  if (!value || !state || value.length > 2048) return null;
  const [data, signature, rest] = value.split(".");
  if (!data || !signature || rest !== undefined) return null;
  const expected = createHmac("sha256", secret).update(data).digest();
  let received: Buffer;
  try { received = Buffer.from(signature, "base64url"); }
  catch { return null; }
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  try {
    const f = JSON.parse(Buffer.from(data, "base64url").toString()) as Flow;
    if (!f || f.state !== state || !/^[a-zA-Z0-9_-]{43}$/.test(f.state) ||
      !/^[a-zA-Z0-9_-]{43}$/.test(f.nonce) || !/^[a-zA-Z0-9_-]{43}$/.test(f.verifier) ||
      typeof f.expiry !== "number" || f.expiry < now || f.expiry > now + 600_000) return null;
    return f;
  } catch { return null; }
}
