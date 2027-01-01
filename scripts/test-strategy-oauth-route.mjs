import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createHash } from "node:crypto";
import { client, callback, portalClient, portalCallback, resource, issuer, pkce, consentCookiePrefix } from "../src/lib/strategies/mcp-auth.ts";

// Exercise the actual route handlers with deterministic local adapters for Next's
// request/response cookies and the customer/DB boundary. No network or live writes.
const adapters = {
  "next/server": `
    export class NextRequest {}
    export class NextResponse extends Response {
      constructor(body,opts) { super(body,opts); this.writes = []; this.cookies = {set:(name,value,options)=>this.writes.push({name,value,options})}; }
      static redirect(target,opts) {const r=new NextResponse(null,opts);r.headers.set("Location",String(target));return r;}
    }`,
  "@/lib/strategies/google-account": `
    export const googleCustomerCookie = "customer";
    export async function customerSessionOwner(cookie) { return cookie === "signed-in-fixture" ? "fixture-customer" : null; }`,
  "@/lib/strategies/contributor": `export function normalizeContributorName(name) { return name; }`,
  "@/lib/strategies/store": `
    export const cookieName="workspace";
    export const writes=[];
    export const db=()=>async (sql,...args)=>{writes.push(args);return [{id:args[0]}];};
    export const ownerOf=s=>s ? "fixture-anonymous" : null;
    export const token=()=>"a".repeat(64);
    export const hash=s=>"new-isolated-owner";`
};
const hooks=registerHooks({resolve(specifier,context,next){
  if(Object.hasOwn(adapters,specifier))return {url:"data:text/javascript,"+encodeURIComponent(adapters[specifier]),shortCircuit:true};
  if(specifier.startsWith("@/lib/strategies/"))return next(new URL("../src/lib/strategies/"+specifier.split("/").at(-1)+".ts",import.meta.url).href,context);
  return next(specifier,context);
}});
const {GET,POST}=await import("../src/app/api/strategies/oauth/authorize/route.ts");
const {writes}=await import("@/lib/strategies/store");
const credential="r".repeat(43);
const oldHash=process.env.KQ_REVIEW_PASSWORD_HASH;
process.env.KQ_REVIEW_PASSWORD_HASH=createHash("sha256").update(credential).digest("hex");
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>Response.json({client_id:url,redirect_uris:[url===portalClient?portalCallback:callback],token_endpoint_auth_method:"none"});
const params=(review=false)=>new URLSearchParams({client_id:review?portalClient:client,redirect_uri:review?portalCallback:callback,response_type:"code",code_challenge:pkce("a".repeat(43)),code_challenge_method:"S256",state:review?"review+opaque".repeat(70):"normal",scope:"research",...(!review?{resource}:{})});
const jar=new Map();
const cookies=()=>({get:name=>jar.has(name)?{name,value:jar.get(name)}:undefined,getAll:()=>Array.from(jar,([name,value])=>({name,value}))});
const apply=r=>{for(const c of r.writes??[]){if(c.options.maxAge===0)jar.delete(c.name);else jar.set(c.name,c.value);}};
async function open(p) {
  const r=await GET({nextUrl:new URL(issuer+"/api/strategies/oauth/authorize?"+p),cookies:cookies()});
  assert.equal(r.status,200);
  const html=await r.text(), nonce=/name="consent_nonce" value="([a-f0-9]{64})"/.exec(html)?.[1];
  assert.ok(nonce);
  const entry=r.writes.find(c=>c.name===consentCookiePrefix+nonce);
  assert.ok(entry);assert.deepEqual(entry.options,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:600});
  apply(r);
  return new URLSearchParams({...Object.fromEntries(p),consent_nonce:nonce});
}
async function post(p,headers={origin:issuer,"sec-fetch-site":"same-origin"}) {
  const req=new Request(issuer+"/api/strategies/oauth/authorize",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",...headers},body:p.toString()});
  Object.defineProperty(req,"cookies",{value:cookies()});
  return POST(req);
}
test("route: normal customer, concurrent reviewer, denial, CSRF and safe credential diagnostics",async(t)=>{
  const rejections=[];
  t.mock.method(console,"info",(...args)=>{
    if(args[0]==="kanzquant-reviewer-rejected")rejections.push(args);
  });
  try {
    const n=await open(params()), r=await open(params(true));
    jar.set("customer","signed-in-fixture");
    n.set("decision","allow");
    const normal=await post(n);
    assert.equal(normal.status,303);
    const normalTarget=new URL(normal.headers.get("location"));
    assert.equal(normalTarget.origin+normalTarget.pathname,callback);assert.equal(normalTarget.searchParams.get("state"),n.get("state"));
    assert.match(normalTarget.searchParams.get("code"),/^kqcp_/);
    assert.equal(writes.at(-1)[0],"fixture-customer");
    apply(normal);assert.equal(jar.has(consentCookiePrefix+n.get("consent_nonce")),false);
    assert.equal(jar.has(consentCookiePrefix+r.get("consent_nonce")),true);
    jar.delete("customer");
    r.set("decision","reviewer");r.set("reviewer_username","kanzquant-review");r.set("reviewer_password",credential);
    const count=writes.length;
    const csrf=await post(r,{origin:"https://evil.test","sec-fetch-site":"cross-site"});
    assert.equal(csrf.status,403);assert.equal(writes.length,count);
    for(const [category,change] of [
      ["duplicate-fields",form=>form.append("reviewer_password",credential)],
      ["duplicate-fields",form=>form.append("reviewer_username","fixture-username")],
      ["missing-fields",form=>form.delete("reviewer_password")],
      ["username-mismatch",form=>form.set("reviewer_username","fixture-username")],
      ["password-mismatch",form=>form.set("reviewer_password","x".repeat(43))],
    ]){
      const invalid=new URLSearchParams(r);
      change(invalid);
      const response=await post(invalid);
      assert.equal(response.status,403);
      assert.equal(await response.text(),"Invalid reviewer credentials. Restart the connection and try again.");
      assert.equal(writes.length,count);
      assert.deepEqual(rejections.splice(0),[["kanzquant-reviewer-rejected",category]]);
    }
    const review=await post(r);
    assert.equal(review.status,200);
    assert.equal(review.headers.get("referrer-policy"),"no-referrer");
    const reviewHtml=await review.text();
    const destination=/content="0;url=([^"]+)"/.exec(reviewHtml)?.[1];
    assert.ok(destination);
    const reviewTarget=new URL(destination.replaceAll("&amp;","&"));
    assert.equal(reviewTarget.origin+reviewTarget.pathname,portalCallback);assert.equal(reviewTarget.searchParams.get("state"),r.get("state"));
    assert.match(reviewTarget.searchParams.get("code"),/^kqc_/);
    assert.equal(writes.at(-1)[0],"new-isolated-owner");
    assert.equal(review.writes.find(c=>c.name==="workspace").options.maxAge,86400);
    apply(review);assert.equal(jar.has(consentCookiePrefix+r.get("consent_nonce")),false);
    assert.equal((await post(r)).status,403);
    const canceled=await open(params(true));canceled.set("decision","deny");
    const denied=await post(canceled,{referer:issuer+"/api/strategies/oauth/authorize"});
    assert.equal(denied.status,303);assert.equal(new URL(denied.headers.get("location")).searchParams.get("error"),"access_denied");
    apply(denied);assert.equal(writes.length,count+1);
  } finally {globalThis.fetch=originalFetch; if(oldHash===undefined)delete process.env.KQ_REVIEW_PASSWORD_HASH;else process.env.KQ_REVIEW_PASSWORD_HASH=oldHash;hooks.deregister();}
});
