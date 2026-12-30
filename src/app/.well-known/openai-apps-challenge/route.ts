import { NextResponse } from "next/server";
export const dynamic="force-dynamic";
export function GET(){
 const token=process.env.OPENAI_APPS_CHALLENGE_TOKEN?.trim();
 if(!token)return new NextResponse("Not configured",{status:404,headers:{"Cache-Control":"no-store"}});
 if(!/^[A-Za-z0-9_-]{10,512}$/.test(token))return new NextResponse("Not configured",{status:404,headers:{"Cache-Control":"no-store"}});
 return new NextResponse(token,{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}