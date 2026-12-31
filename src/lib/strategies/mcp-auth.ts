import { createHash, randomBytes } from "node:crypto";

export const issuer = "https://kanz-quant.vercel.app";
export const resource = issuer + "/mcp";
export const scope = "research";
export const client = "https://chatgpt.com/oauth/client.json";
export const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
export const claudeClient = "https://claude.ai/oauth/mcp-oauth-client-metadata";
export const claudeClientAlternate = "https://claude.ai/api/oauth/mcp-oauth-client-metadata";
export const claudeCallback = "https://claude.ai/api/mcp/auth_callback";
export const portalClient = "https://chatgpt.com/oauth/4TbcAeyXd3IL/client.json";
export const portalCallback = "https://chatgpt.com/connector/oauth/4TbcAeyXd3IL";
const trustedClients: Record<string,string> = { [client]: callback, [portalClient]: portalCallback, [claudeClient]: claudeCallback, [claudeClientAlternate]: claudeCallback };
export const challengeHeader = 'Bearer resource_metadata="' + issuer + '/.well-known/oauth-protected-resource/mcp", scope="research"';
export const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
export const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export const pkce = (s: string) => createHash("sha256").update(s).digest("base64url");

// The review portal omits the resource indicator; this server supports only one resource.
function validResource(p: URLSearchParams, clientId: string) {
  const values = p.getAll("resource");
  return (values.length === 1 && values[0] === resource) || (values.length === 0 && clientId === portalClient);
}

export function authorization(p: URLSearchParams) {
  const read = (name: string) => p.getAll(name).length === 1 ? p.get(name)! : "";
  const state = read("state"), challenge = read("code_challenge");
  const clientId = read("client_id"), redirectUri = read("redirect_uri");
  if (!Object.hasOwn(trustedClients, clientId) || trustedClients[clientId] !== redirectUri ||
      read("response_type") !== "code" || read("code_challenge_method") !== "S256" ||
      !/^[A-Za-z0-9_-]{43}$/.test(challenge) || !state || state.length > (clientId === portalClient ? 4096 : 512) ||
      !validResource(p, clientId) || (p.has("scope") && read("scope") !== scope)) return null;
  return { state, challenge, clientId, redirectUri };
}

export async function verifyClient(clientId = client, redirectUri = callback) {
  // Only explicitly allowlisted ChatGPT and Claude client metadata URLs may be fetched.
  try {
    if (!Object.hasOwn(trustedClients, clientId) || trustedClients[clientId] !== redirectUri) return false;
    const r = await fetch(clientId, { redirect: "error", signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!r.ok) return false;
    const metadata = await r.json();
    return metadata.client_id === clientId && Array.isArray(metadata.redirect_uris) &&
      metadata.redirect_uris.includes(redirectUri) && (metadata.token_endpoint_auth_method === "none" ||
      (Array.isArray(metadata.token_endpoint_auth_methods_supported) && metadata.token_endpoint_auth_methods_supported.includes("none")));
  } catch { return false; }
}
const clientBinding = (clientId: string, redirectUri: string) => pkce(JSON.stringify([clientId, redirectUri]));
export function issueCode(challenge: string, automaticPublication = false, clientId = client, redirectUri = callback) {
  if (!Object.hasOwn(trustedClients, clientId) || trustedClients[clientId] !== redirectUri) throw new Error("Unsupported OAuth client.");
  return (automaticPublication ? "kqcp_" : "kqc_") + challenge + "." + clientBinding(clientId, redirectUri) + "." + randomBytes(32).toString("base64url");
}
export function exchangeCode(p: URLSearchParams) {
  const read = (name: string) => p.getAll(name).length === 1 ? p.get(name)! : "";
  const code = read("code"), verifier = read("code_verifier");
  const match = /^kqcp?_([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})\.[A-Za-z0-9_-]{43}$/.exec(code);
  const clientId = read("client_id"), redirectUri = read("redirect_uri");
  if (!match || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || pkce(verifier) !== match[1] ||
      read("grant_type") !== "authorization_code" || !Object.hasOwn(trustedClients, clientId) || trustedClients[clientId] !== redirectUri || match[2] !== clientBinding(clientId, redirectUri) || !validResource(p, clientId)) return null;
  return code;
}
export function resourceMetadata() {
  return { resource, authorization_servers: [issuer], scopes_supported: [scope], bearer_methods_supported: ["header"] };
}
export function serverMetadata() {
  return {
    issuer, authorization_endpoint: issuer + "/api/strategies/oauth/authorize",
    token_endpoint: issuer + "/api/strategies/oauth/token", response_types_supported: ["code"],
    response_modes_supported: ["query"], grant_types_supported: ["authorization_code"],
    token_endpoint_auth_methods_supported: ["none"], scopes_supported: [scope],
    code_challenge_methods_supported: ["S256"], client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true
  };
}

// Each displayed form has an independent host-only cookie. A second OAuth popup
// must not replace the first popup's consent; no database or identity change is needed.
export const consentCookiePrefix = "__Host-kq-oauth-consent-";
export const consentCookieMaxAge = 600;
export const consentCookieLimit = 8;
type ConsentBinding = NonNullable<ReturnType<typeof authorization>>;
const validNonce = (nonce: string) => /^[a-f0-9]{64}$/.test(nonce);
export function consentCookieName(nonce: string) {
  return validNonce(nonce) ? consentCookiePrefix + nonce : null;
}
const consentDigest = (a: ConsentBinding, nonce: string, expires: number) =>
  digest(JSON.stringify(["publication-v4", a.state, a.challenge, a.clientId, a.redirectUri, nonce, expires]));
export function makeConsent(a: ConsentBinding, now = Date.now()) {
  const nonce = randomBytes(32).toString("hex");
  const expires = Math.floor(now / 1000) + consentCookieMaxAge;
  return { nonce, name: consentCookieName(nonce)!, cookie: expires + "." + consentDigest(a, nonce, expires) };
}
export function olderConsentCookies(cookies: ReadonlyArray<{name: string; value: string}>) {
  // Bound browser header growth; only expire our own per-attempt cookies.
  const active = cookies.filter(c => c.name.startsWith(consentCookiePrefix) && validNonce(c.name.slice(consentCookiePrefix.length)));
  return active.sort((a, b) => Number(a.value.split(".")[0]) - Number(b.value.split(".")[0]))
    .slice(0, Math.max(0, active.length - consentCookieLimit + 1)).map(c => c.name);
}
function sameOriginConsent(origin: string | null, fetchSite: string | null, referer: string | null) {
  if (fetchSite && fetchSite !== "same-origin") return false;
  if (origin === issuer) return true;
  if (origin !== null && origin !== "null") return false;
  if (fetchSite === "same-origin") return true;
  // Older/privacy browsers may omit both headers. A browser-supplied exact
  // same-origin Referer is the fallback; a missing or foreign Referer fails closed.
  try { return referer !== null && new URL(referer).origin === issuer; }
  catch { return false; }
}
export function consentFailure(p: URLSearchParams, cookie: string | undefined, origin: string | null, fetchSite: string | null, referer: string | null = null, now = Date.now()) {
  const a = authorization(p), nonce = p.get("consent_nonce") ?? "";
  if (!a || !validNonce(nonce) || p.getAll("consent_nonce").length !== 1) return "invalid-form";
  if (!sameOriginConsent(origin, fetchSite, referer)) return "invalid-origin";
  if (!cookie) return "missing-cookie";
  const match = /^(\d{1,12})\.([a-f0-9]{64})$/.exec(cookie);
  if (!match) return "invalid-binding";
  const expires = Number(match[1]), seconds = Math.floor(now / 1000);
  if (expires <= seconds || expires > seconds + consentCookieMaxAge) return "expired-cookie";
  if (consentDigest(a, nonce, expires) !== match[2]) return "invalid-binding";
  return null;
}
export function checkConsent(p: URLSearchParams, cookie: string | undefined, origin: string | null, fetchSite: string | null, referer: string | null = null, now = Date.now()) {
  return consentFailure(p, cookie, origin, fetchSite, referer, now) === null;
}

// The new prefix is issued only from the browser's informed OAuth consent. The full token is hashed in storage.
export function automaticPublicationToken(token: string) {
  return /^kqmp_[a-f0-9]{64}$/.test(token);
}
export function publicationAccessToken(code: string, secret: string) {
  return (code.startsWith("kqcp_") ? "kqmp_" : "kqm_") + secret;
}
