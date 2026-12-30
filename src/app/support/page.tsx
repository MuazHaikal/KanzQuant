import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
export const metadata={title:"Support | KanzQuant"};
export default function Page(){return <LegalPage title="Support">
  <p>Need help using KanzQuant, connecting ChatGPT or Claude, or understanding a strategy report?</p>
  <h2>Connection help</h2>
  <p>Open <Link href="/strategies/settings">AI Settings</Link> to choose an assistant. The public directory version of KanzQuant is not available until it has completed OpenAI's review and been published. In the meantime, some clients require custom MCP setup.</p>
  <h2>Common questions</h2>
  <p><strong>Can I trade through KanzQuant?</strong> No. Current strategy tools run historical simulations only.</p>
  <p><strong>Why isn't my backtest on the leaderboard?</strong> It may fail validation requirements, duplicate existing research or be marked private. The public board does not contain full strategy rules or individual trades.</p>
  <p><strong>Why is a report missing on another device?</strong> Anonymous research is tied to its original browser workspace. Public report summaries are accessible without that workspace.</p>
  <h2>Contact and privacy requests</h2>
  <p>For general issues, open the <a href="https://github.com/MuazHaikal/KanzQuant/issues" target="_blank" rel="noreferrer">KanzQuant issue tracker</a>. Do not post tokens, personal identifiers, account details or private research in public issues. For sensitive or account-specific matters, do not use the public tracker; contact the operator through an established private channel.</p>
</LegalPage>}