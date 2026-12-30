import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { authorization, exchangeCode, claudeClient, claudeClientAlternate, claudeCallback, client, callback, pkce, issueCode } from "../src/lib/strategies/mcp-auth.ts";
import {claudeConnectorUrl} from "../src/lib/strategies/ai-launch.ts";
function params(id,uri){return new URLSearchParams({client_id:id,redirect_uri:uri,response_type:"code",code_challenge_method:"S256",code_challenge:"a".repeat(43),state:"xyz",resource:"https://kanz-quant.vercel.app/mcp",scope:"research"});}
test("Only approved ChatGPT and Claude metadata identifiers and redirect pairs authorize",()=>{
 for(const [id,uri] of [[client,callback],[claudeClient,claudeCallback],[claudeClientAlternate,claudeCallback]]) assert.equal(authorization(params(id,uri))?.redirectUri,uri);
 assert.equal(authorization(params(claudeClient,callback)),null);
 assert.equal(authorization(params("https://evil.example/id",claudeCallback)),null);
});
test("Claude PKCE exchange verifies client and redirect",()=>{
 const verifier="a".repeat(43),code=issueCode(pkce(verifier),true);
 const p=new URLSearchParams({code,code_verifier:verifier,grant_type:"authorization_code",client_id:claudeClient,redirect_uri:claudeCallback,resource:"https://kanz-quant.vercel.app/mcp"});
 assert.equal(exchangeCode(p),code);p.set("redirect_uri",callback);assert.equal(exchangeCode(p),null);
});
test("Claude install link prefills exact trusted server URL",()=>{const u=new URL(claudeConnectorUrl);assert.equal(u.hostname,"claude.ai");assert.equal(u.searchParams.get("connectorName"),"KanzQuant");assert.equal(u.searchParams.get("connectorUrl"),"https://kanz-quant.vercel.app/mcp");});
test("Browser sharing defaults on but can be explicitly switched off",()=>{
 const s=readFileSync(new URL("../src/app/strategies/research/workspace.tsx",import.meta.url),"utf8");
 assert.match(s,/preference === "no" \? false : true/);assert.match(s,/publicationPreference !== false/);assert.match(s,/savePublicationPreference\(publicationProfile,e.target.checked\)/);
});
