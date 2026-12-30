import Link from "next/link";
import { AIProviderPicker } from "../research/ai-provider-picker";
export const metadata = { title: "Test with AI | KanzQuant" };
export default function ChooseAI(){
 return <section className="kq-ai-choice" aria-label="Choose an AI to backtest">
   <Link className="kq-quiet" href="/strategies/leaderboard">← Leaderboard</Link>
   <h1>Test with AI</h1>
   <AIProviderPicker mode="test" />
   <Link href="/strategies/settings">AI settings</Link>
 </section>;
}
