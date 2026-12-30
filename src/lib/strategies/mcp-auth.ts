import { createHash, randomBytes } from "node:crypto";

export const issuer = "https://kanz-quant.vercel.app";
export const resource = issuer + "/mcp";
export const scope = "research";
export const client = "https://chatgpt.com/oauth/client.json";
export const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
export const claudeClient = "https://claude.ai/oauth/mcp-oauth-client-metadata";
export const claudeClientAlternate = "https://claude.ai/api/oauth/mcp-oauth-client-metadata";
export const claudeCallback = "https://claude.ai/api/mcp/auth_callback";
const trustedClients: Record<string,string> = { [client]: callback, [claudeClient]: claudeCallback, [claudeClientAlternate]: claudeCallback };
export const challengeHeader = 'Bearer resource_metadata="' + issuer + '/.well-known/oauth-protected-resource/mcp", scope="research"';
export const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
export const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export const pkce = (s: string) => createHash("sha256").update(s).digest("base64url");

export function authorization(p: URLSearchParams) {
  const read = (name: string) => p.getAll(name).length === 1 ? p.get(name)! : "";
  const state = read("state"), challenge = read("code_challenge");
  const clientId = read("client_id"), redirectUri = read("redirect_uri");
  if (trustedClients[clientId] !== redirectUri ||
      read("response_type") !== "code" || read("code_challenge_method") !== "S256" ||
      !/^[A-Za-z0-9_-]{43}$/.test(challenge) || !state || state.length > 512 ||
      read("resource") !== resource || (p.has("scope") && read("scope") !== scope)) return null;
  return { state, challenge, clientId, redirectUri };
}

export async function verifyClient(clientId = client, redirectUri = callback) {
  // Only explicitly allowlisted ChatGPT and Claude client metadata URLs may be fetched.
  try {
    if (trustedClients[clientId] !== redirectUri) return false;
    const r = await fetch(clientId, { redirect: "error", signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!r.ok) return false;
    const metadata = await r.json();
    return metadata.client_id === clientId && Array.isArray(metadata.redirect_uris) &&
      metadata.redirect_uris.includes(redirectUri) && (metadata.token_endpoint_auth_method === "none" ||
      (Array.isArray(metadata.token_endpoint_auth_methods_supported) && metadata.token_endpoint_auth_methods_supported.includes("none")));
  } catch { return false; }
}
export function issueCode(challenge: string, automaticPublication = false) {
  return (automaticPublication ? "kqcp_" : "kqc_") + challenge + "." + randomBytes(32).toString("base64url");
}
export function exchangeCode(p: URLSearchParams) {
  const read = (name: string) => p.getAll(name).length === 1 ? p.get(name)! : "";
  const code = read("code"), verifier = read("code_verifier");
  const match = /^kqcp?_([A-Za-z0-9_-]{43})\.[A-Za-z0-9_-]{43}$/.exec(code);
  if (!match || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || pkce(verifier) !== match[1] ||
      read("grant_type") !== "authorization_code" || trustedClients[read("client_id")] !== read("redirect_uri") || read("resource") !== resource) return null;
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

export const consentCookie = "__Host-kq-oauth-consent";
const consentDigest = (a: { state: string; challenge: string }, nonce: string) =>
  digest(JSON.stringify(["publication-v2", a.state, a.challenge, nonce]));
export function makeConsent(a: { state: string; challenge: string }) {
  const nonce = randomBytes(32).toString("hex");
  return { nonce, cookie: consentDigest(a, nonce) };
}
export function checkConsent(p: URLSearchParams, cookie: string | undefined, origin: string | null, fetchSite: string | null) {
  // Browser navigation can omit or serialize Origin as null under strict privacy policies.
  // Only a same-origin navigation with the independently bound consent cookie is eligible.
  if (origin !== issuer && !((origin === null || origin === "null") && fetchSite === "same-origin")) return false;
  if (fetchSite && fetchSite !== "same-origin") return false;
  const a = authorization(p), nonce = p.get("consent_nonce") ?? "";
  return Boolean(a && /^[a-f0-9]{64}$/.test(nonce) && p.getAll("consent_nonce").length === 1 &&
    cookie && consentDigest(a, nonce) === cookie);
}

// The new prefix is issued only from the browser's informed OAuth consent. The full token is hashed in storage.
export function automaticPublicationToken(token: string) {
  return /^kqmp_[a-f0-9]{64}$/.test(token);
}
export function publicationAccessToken(code: string, secret: string) {
  return (code.startsWith("kqcp_") ? "kqmp_" : "kqm_") + secret;
}
