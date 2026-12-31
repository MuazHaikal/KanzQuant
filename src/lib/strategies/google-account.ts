import { createHash, createHmac, createPublicKey, randomBytes, timingSafeEqual, verify } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const canonical = "https://kanz-quant.vercel.app";
export const googleFlowCookie = "__Host-kq-google-flow";
export const googleCustomerCookie = "__Host-kq-customer";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(32).toString("hex");
type Flow = { state: string; nonce: string; verifier: string; expiry: number };

export function googleAuthConfig() {
  if (process.env.VERCEL_ENV !== "production") return null;
  const clientId = process.env.KQ_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.KQ_GOOGLE_CLIENT_SECRET;
  if (!clientId?.endsWith(".apps.googleusercontent.com") || !clientSecret || !process.env.DATABASE_URL) return null;
  return { clientId, clientSecret, origin: canonical, redirect: canonical + "/api/strategies/account/callback" };
}
type Config = NonNullable<ReturnType<typeof googleAuthConfig>>;
export function newGoogleFlow(): Flow {
  return { state: randomBytes(32).toString("base64url"), nonce: randomBytes(32).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"), expiry: Date.now() + 600_000 };
}
export function flowChallenge(v: string) { return createHash("sha256").update(v).digest("base64url"); }
export function signedFlow(flow: Flow, secret: string) {
  const data = Buffer.from(JSON.stringify(flow)).toString("base64url");
  return data + "." + createHmac("sha256", secret).update(data).digest("base64url");
}
export function verifyFlow(cookie: string | undefined, state: string | null, secret: string): Flow | null {
  if (!cookie || !state || cookie.length > 2048) return null;
  const [data, sig, extra] = cookie.split(".");
  if (!data || !sig || extra !== undefined) return null;
  const expected = createHmac("sha256", secret).update(data).digest();
  let actual: Buffer;
  try { actual = Buffer.from(sig, "base64url"); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const flow = JSON.parse(Buffer.from(data, "base64url").toString()) as Flow;
    const valid = (x: unknown) => typeof x === "string" && /^[a-zA-Z0-9_-]{43}$/.test(x);
    if (!valid(flow.state) || !valid(flow.nonce) || !valid(flow.verifier) ||
      flow.state !== state || !Number.isFinite(flow.expiry) || flow.expiry < Date.now() ||
      flow.expiry > Date.now() + 600_000) return null;
    return flow;
  } catch { return null; }
}

type GoogleClaims = { iss?: string; aud?: string; sub?: string; nonce?: string; exp?: number;
  iat?: number; email_verified?: boolean };
export async function verifyGoogleIdToken(jwt: string, config: Config, expectedNonce: string) {
  const pieces = jwt.split(".");
  if (pieces.length !== 3 || jwt.length > 12000) return null;
  try {
    const header = JSON.parse(Buffer.from(pieces[0], "base64url").toString());
    if (header.alg !== "RS256" || typeof header.kid !== "string" || header.kid.length > 180) return null;
    const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
      signal: AbortSignal.timeout(8000), next: { revalidate: 3600 }
    });
    if (!response.ok) return null;
    const keys = await response.json() as { keys?: Array<Record<string, unknown>> };
    const key = keys.keys?.find(k => k.kid === header.kid && k.kty === "RSA" && k.use === "sig");
    if (!key) return null;
    const publicKey = createPublicKey({ key: key as unknown as import("node:crypto").JsonWebKey, format: "jwk" });
    const signed = pieces[0] + "." + pieces[1];
    if (!verify("RSA-SHA256", Buffer.from(signed), publicKey, Buffer.from(pieces[2], "base64url"))) return null;
    const claims = JSON.parse(Buffer.from(pieces[1], "base64url").toString()) as GoogleClaims;
    const now = Math.floor(Date.now() / 1000);
    if (!["accounts.google.com", "https://accounts.google.com"].includes(claims.iss ?? "") ||
      claims.aud !== config.clientId || !claims.sub || claims.sub.length > 255 ||
      claims.nonce !== expectedNonce || claims.email_verified !== true ||
      !claims.exp || claims.exp <= now || !claims.iat || claims.iat > now + 60 ||
      claims.iat < now - 600) return null;
    return claims.sub;
  } catch { return null; }
}

export async function exchangeGoogleCode(config: Config, code: string, flow: Flow) {
  const body = new URLSearchParams({ code, client_id: config.clientId,
    client_secret: config.clientSecret, redirect_uri: config.redirect,
    grant_type: "authorization_code", code_verifier: flow.verifier });
  const result = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(), cache: "no-store", signal: AbortSignal.timeout(8000)
  });
  if (!result.ok) return null;
  const json = await result.json() as { id_token?: string };
  if (!json.id_token) return null;
  return verifyGoogleIdToken(json.id_token, config, flow.nonce);
}

export async function establishCustomerSession(googleSubject: string) {
  const sql = neon(process.env.DATABASE_URL!);
  const owner = hash(token()), session = token();
  const result = await sql.transaction([
    sql`insert into strategy.owners (id) values (${owner}) on conflict do nothing`,
    sql`with account as (
      insert into strategy.customer_accounts (google_subject,owner)
      values (${googleSubject},${owner})
      on conflict (google_subject) do update set google_subject=excluded.google_subject
      returning owner
    )
    insert into strategy.customer_sessions (digest,owner,expires_at)
    select ${hash(session)}, owner, now()+interval '30 days' from account
    returning owner`
  ]);
  if (!result[1]?.length) throw new Error("Unable to create sign-in session");
  return session;
}
export async function customerSessionOwner(session: string | undefined, timeoutMs?: number) {
  if (!session || !/^[a-f0-9]{64}$/.test(session)) return null;
  const sql = neon(process.env.DATABASE_URL!, timeoutMs ? { fetchOptions: { signal: AbortSignal.timeout(timeoutMs) } } : {});
  const [account] = await sql`select owner from strategy.customer_sessions where digest=${hash(session)} and expires_at>now()`;
  return typeof account?.owner === "string" ? account.owner : null;
}
export async function removeCustomerSession(session: string) {
  if (!/^[a-f0-9]{64}$/.test(session)) return;
  const sql = neon(process.env.DATABASE_URL!);
  await sql`delete from strategy.customer_sessions where digest=${hash(session)}`;
}
