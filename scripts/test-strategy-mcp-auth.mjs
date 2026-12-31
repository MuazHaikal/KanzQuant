import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { reviewerLoginEnabled, verifyReviewerLogin, reviewerUsername } from "../src/lib/strategies/reviewer-auth.ts";
import { authorization, callback, client, portalClient, portalCallback, claudeClient, claudeCallback, exchangeCode, issueCode, issuer, pkce, resource, serverMetadata, resourceMetadata, verifyClient, makeConsent, checkConsent, automaticPublicationToken, publicationAccessToken } from "../src/lib/strategies/mcp-auth.ts";
import { researchTools } from "../src/lib/strategies/mcp-tools.ts";
const verifier = "a".repeat(43), challenge = pkce(verifier);
const params = new URLSearchParams({client_id: client, redirect_uri: callback, response_type:"code", code_challenge:challenge, code_challenge_method:"S256", state:"opaque", resource, scope:"research"});
test("authorization only allows documented client, exact redirect, S256 and resource", () => {
  assert.deepEqual(authorization(params), {state:"opaque", challenge, clientId:client, redirectUri:callback});
  for (const [k,v] of [["client_id","https://evil.test"],["redirect_uri",callback+"?bad"],["code_challenge_method","plain"],["resource",issuer],["scope","admin"],["state",""]]) {
    const p = new URLSearchParams(params); p.set(k,v);
    assert.equal(authorization(p), null);
  }
  const duplicate = new URLSearchParams(params); duplicate.append("state","extra"); assert.equal(authorization(duplicate),null);
});
test("code is bound to PKCE, resource, callback and client; bearer format differs", () => {
  const code=issueCode(challenge);
  assert.notEqual(code,issueCode(challenge));
  const p=new URLSearchParams({code, code_verifier:verifier, grant_type:"authorization_code", client_id:client, redirect_uri:callback, resource});
  assert.equal(exchangeCode(p),code);
  const other = new URLSearchParams(p); other.set("client_id",claudeClient); other.set("redirect_uri",claudeCallback);
  assert.equal(exchangeCode(other),null);
  const claudeCode=issueCode(challenge,false,claudeClient,claudeCallback); other.set("code",claudeCode);
  assert.equal(exchangeCode(other),claudeCode);
  for(const [k,v] of [["code_verifier","b".repeat(43)],["redirect_uri","https://evil.test"],["resource",issuer],["grant_type","refresh_token"],["code","kqm_"+"a".repeat(64)]]) {
    const modified=new URLSearchParams(p);modified.set(k,v);assert.equal(exchangeCode(modified),null);
  }
});
test("discovery and tool descriptors restrict access to research", () => {
  assert.equal(serverMetadata().issuer,resourceMetadata().authorization_servers[0]);
  assert.equal(resourceMetadata().resource,resource);
  assert.equal(serverMetadata().authorization_response_iss_parameter_supported,true);
  assert.deepEqual(researchTools.map(t=>t.name),["research_scope","set_contributor_name","list_published_strategies","subscription_status","strategy_catalogue","strategy_access","reuse_strategy","paper_replay_annual","research_history","submit_strategy","strategy_result"]);
  assert.equal(researchTools.find(t=>t.name==="set_contributor_name").annotations.readOnlyHint,false);
  for(const t of researchTools) assert.deepEqual(t.securitySchemes,[{type:"oauth2",scopes:["research"]}]);
  assert.equal(researchTools.find(t=>t.name==="paper_replay_annual").annotations.readOnlyHint,true);
  const submit = researchTools.find(t=>t.name==="submit_strategy");
  assert.equal(submit.annotations.readOnlyHint,false);
  assert.equal(submit.inputSchema.properties.publishIfQualified.type,"boolean");
  assert.ok(!submit.inputSchema.required.includes("publishIfQualified"));
  assert.equal(researchTools.find(t=>t.name==="strategy_result").annotations.readOnlyHint,true);
});
test("client document is only fetched from fixed URL, no redirects; no-auth must be supported", async () => {
  const original=globalThis.fetch;
  try {
    globalThis.fetch=async(url,options)=>{assert.equal(url,client);assert.equal(options.redirect,"error");return Response.json({client_id:client,redirect_uris:[callback],token_endpoint_auth_methods_supported:["none","private_key_jwt"]})};
    assert.equal(await verifyClient(), true);
    globalThis.fetch=async()=>Response.json({client_id:client,redirect_uris:["https://evil.test"],token_endpoint_auth_methods_supported:["none"]});
    assert.equal(await verifyClient(),false);
  } finally {globalThis.fetch=original;}
});

test("browser consent binds nonce to the OAuth request; null origin is only allowed for verified same-origin navigation", () => {
  const a = authorization(params), binding = makeConsent(a), form = new URLSearchParams(params);
  form.set("consent_nonce",binding.nonce);
  assert.equal(checkConsent(form,binding.cookie,issuer,"same-origin"),true);
  assert.equal(checkConsent(form,binding.cookie,"null","same-origin"),true);
  assert.equal(checkConsent(form,binding.cookie,null,"same-origin"),true);
  assert.equal(checkConsent(form,binding.cookie,"null",null),false);
  assert.equal(checkConsent(form,binding.cookie,"https://evil.test","cross-site"),false);
  assert.equal(checkConsent(form,binding.cookie,issuer,"cross-site"),false);
  assert.equal(checkConsent(form,undefined,issuer,"same-origin"),false);
  const crossClient = new URLSearchParams(form); crossClient.set("client_id",claudeClient); crossClient.set("redirect_uri",claudeCallback);
  assert.equal(checkConsent(crossClient,binding.cookie,issuer,"same-origin"),false);
  const altered = new URLSearchParams(form);altered.set("state","changed");
  assert.equal(checkConsent(altered,binding.cookie,issuer,"same-origin"),false);
  altered.set("state",a.state);altered.set("consent_nonce","a".repeat(64));
  assert.equal(checkConsent(altered,binding.cookie,issuer,"same-origin"),false);
});

test("automatic publication must originate in new OAuth consent", () => {
  const secret="a".repeat(64), old=issueCode(challenge), accepted=issueCode(challenge,true);
  const p=new URLSearchParams({code:accepted, code_verifier:verifier, grant_type:"authorization_code",client_id:client,redirect_uri:callback,resource});
  assert.equal(exchangeCode(p),accepted);
  assert.equal(automaticPublicationToken(publicationAccessToken(old,secret)),false);
  assert.equal(automaticPublicationToken(publicationAccessToken(accepted,secret)),true);
  assert.equal(automaticPublicationToken("kqmp_invalid"),false);
});

test("reviewer credential is disabled without a valid configured hash and checks exact credentials", () => {
  const example = "r".repeat(43), hash = createHash("sha256").update(example).digest("hex");
  assert.equal(reviewerLoginEnabled(""),false);
  assert.equal(reviewerLoginEnabled(hash),true);
  assert.equal(verifyReviewerLogin(reviewerUsername,example,hash),true);
  assert.equal(verifyReviewerLogin(reviewerUsername,example,""),false);
  assert.equal(verifyReviewerLogin("another",example,hash),false);
  assert.equal(verifyReviewerLogin(reviewerUsername,"s".repeat(43),hash),false);
  assert.equal(verifyReviewerLogin(reviewerUsername,example+"x",hash),false);
});

test("submission portal permits its exact callback, long opaque state and omitted single-resource indicator", async () => {
  const a = new URLSearchParams(params); a.set("client_id", portalClient); a.set("redirect_uri", portalCallback); a.set("state", "x".repeat(1000)); a.delete("resource");
  assert.equal(authorization(a)?.clientId, portalClient);
  const code = issueCode(challenge, false, portalClient, portalCallback);
  const p = new URLSearchParams({code, code_verifier: verifier, grant_type: "authorization_code", client_id: portalClient, redirect_uri: portalCallback});
  assert.equal(exchangeCode(p), code);
  for (const [key, value] of [["resource", issuer], ["redirect_uri", callback], ["client_id", client]]) {
    const bad = new URLSearchParams(a); bad.set(key, value); assert.equal(authorization(bad), null);
    const badExchange = new URLSearchParams(p); badExchange.set(key, value); assert.equal(exchangeCode(badExchange), null);
  }
  a.append("resource", resource); a.append("resource", resource); assert.equal(authorization(a), null);
  p.append("resource", resource); p.append("resource", resource); assert.equal(exchangeCode(p), null);
  const stable = new URLSearchParams(params); stable.delete("resource"); assert.equal(authorization(stable), null);
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => { assert.equal(url, portalClient); assert.equal(options.redirect, "error"); return Response.json({client_id: portalClient, redirect_uris:[portalCallback], token_endpoint_auth_method:"none"}); };
    assert.equal(await verifyClient(portalClient, portalCallback), true);
    assert.equal(await verifyClient(portalClient, callback), false);
  } finally { globalThis.fetch = original; }
});
