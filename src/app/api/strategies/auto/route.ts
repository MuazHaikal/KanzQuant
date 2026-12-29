import { NextRequest, NextResponse } from "next/server";
import { customerSessionOwner, googleCustomerCookie, googleAuthConfig } from "@/lib/strategies/google-account";
import { startDemo, changeDemo } from "@/lib/strategies/paper-demo-store";
const respond=(error: string,status: number)=>NextResponse.json({error},{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req: NextRequest) {
  const config=googleAuthConfig();
  if(!config || req.headers.get("origin")!==config.origin) return respond("Unauthorized request.",403);
  if(!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") || Number(req.headers.get("content-length"))>1000) return respond("Invalid form.",400);
  const back=(status: string)=>NextResponse.redirect(new URL("/strategies/auto?status="+status,config.origin),303);
  try {
    const owner=await customerSessionOwner(req.cookies.get(googleCustomerCookie)?.value);
    if(!owner) return respond("Sign in first.",401);
    const raw=await req.text();
    if(raw.length>1000) return respond("Invalid form.",400);
    const form=new URLSearchParams(raw), action=form.get("action");
    if(action==="start") {
      const amount=form.get("capital")??"";
      if(!/^\d{1,6}$/.test(amount) || Number(amount)<100 || Number(amount)>100000 || form.get("consent")!=="yes") return back("invalid");
      return back(await startDemo(owner,Number(amount))?"updated":"unavailable");
    }
    if(action==="pause" || action==="resume" || action==="stop") return back(await changeDemo(owner,action)?"updated":"unavailable");
    return respond("Unknown action.",400);
  } catch { return back("unavailable"); }
}
