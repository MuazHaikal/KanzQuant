import { LegalPage } from "@/components/legal-page";
export const metadata={title:"Privacy | KanzQuant"};
export default function Page(){return <LegalPage title="Privacy Policy">
  <p>KanzQuant provides quantitative research tools and a connected AI backtesting service. This notice describes the data involved when you visit KanzQuant or connect its MCP tools to an AI assistant.</p>
  <h2>Information processed</h2>
  <p>When you use Strategies, KanzQuant can store your research prompts, strategy parameters, calculated results, trade simulations and job history in its database. An anonymous browser workspace is identified by a random secure cookie; only a cryptographic digest of the workspace credential is stored in the database. A Google sign-in, where used, can link research with a customer account. An optional contributor username is displayed publicly if you publish a qualifying strategy summary.</p>
  <p>When you connect ChatGPT or Claude, the assistant provider processes the messages and tool inputs you send through it under that provider's terms and privacy policies. KanzQuant also processes the MCP requests and stores the research you submit. Connection tokens expire after 24 hours and can be revoked or replaced.</p>
  <h2>Public results</h2>
  <p>If you enable leaderboard publication, qualifying results may be displayed publicly as aggregate performance statistics, monthly portfolio values, annual returns and estimated transaction costs, with your chosen public username or Anonymous. Exact strategies, private prompts and individual trade records are not included in the public report. Selecting a private connection or turning publication off does not retroactively publish existing private research.</p>
  <h2>Technical data and providers</h2>
  <p>Hosting and infrastructure providers may process standard request metadata, including IP addresses, browser or device details and operational logs, to deliver the service, protect it and investigate errors. KanzQuant uses hosted infrastructure and a database to run research. The service may also use external market-data sources. If you choose a third-party AI assistant, that assistant is an independent service.</p>
  <h2>Cookies and retention</h2>
  <p>The anonymous research cookie is configured to last up to 180 days. Backtest history is not currently subject to an automatic deletion schedule. Clearing your browser cookies may remove your ability to recover the associated anonymous research workspace. Never include passwords, account secrets or unnecessary personal information in research prompts.</p>
  <h2>Your choices</h2>
  <p>You may keep research private, withdraw publicly shared results using available owner controls, revoke AI connection tokens, or request assistance about stored research. For privacy inquiries and deletion requests, visit the <a href="/support">support page</a>. Requests involving an anonymous workspace may require proof of control of that workspace.</p>
  <h2>Changes</h2>
  <p>This notice may be updated as the service changes. Material changes will be reflected on this page.</p>
</LegalPage>}