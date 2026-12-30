import type { ReactNode } from "react";
import Link from "next/link";
export function LegalPage({title,children}:{title:string,children:ReactNode}){
return <article style={{maxWidth:740,margin:"0 auto",fontSize:14,lineHeight:1.75}}>
  <h1 style={{fontSize:24,fontWeight:650,marginBottom:4}}>{title}</h1>
  <p style={{color:"var(--muted)",fontSize:12,marginBottom:24}}>Updated as at: 30 Dec 2026</p>
  {children}
  <p style={{marginTop:28,borderTop:"1px solid var(--line)",paddingTop:16}}>
    <Link href="/strategies/leaderboard">Strategies</Link>{" · "}
    <Link href="/support">Support</Link>{" · "}
    <Link href="/privacy">Privacy</Link>{" · "}
    <Link href="/terms">Terms</Link>
  </p>
</article>;
}