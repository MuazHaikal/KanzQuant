import Link from "next/link";
import { strategyChatUrl, claudeConnectorUrl } from "@/lib/strategies/ai-launch";
export const metadata = { title: "Test with AI | KanzQuant" };
export default function ChooseAI(){
 return <section className="kq-ai-choice" aria-label="Choose an AI to backtest">
   <Link className="kq-quiet" href="/strategies/leaderboard">← Leaderboard</Link>
   <h1>Test with AI</h1>
   <p>Choose where to research your strategy. KanzQuant calculates and verifies the backtest.</p>
   <div className="kq-ai-options">
     <a href={strategyChatUrl} target="_blank" rel="noreferrer">ChatGPT <span aria-hidden="true">↗</span></a>
     <a href={claudeConnectorUrl} target="_blank" rel="noreferrer">Claude <span aria-hidden="true">↗</span></a>
   </div>
   <p>First time? Connect KanzQuant in your chosen AI. Future qualifying summaries can appear automatically on the leaderboard.</p>
   <Link href="/strategies/settings">AI settings</Link>
 </section>;
}
