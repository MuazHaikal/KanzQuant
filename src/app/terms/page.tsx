import { LegalPage } from "@/components/legal-page";
export const metadata={title:"Terms | KanzQuant"};
export default function Page(){return <LegalPage title="Terms of Service">
  <p>KanzQuant provides educational and exploratory quantitative research. Using the website or connecting its tools to an AI assistant means you agree to these terms.</p>
  <h2>Research only</h2>
  <p>Backtests and published performance are historical simulations with assumptions, limitations and possible biases. Results do not guarantee future performance and are not personalised financial advice. The present Strategies service does not place broker orders or provide live automated execution.</p>
  <h2>Permitted use</h2>
  <p>You may submit research objectives and evaluate results for lawful purposes. Do not abuse the service, attempt to access other users' private work, circumvent security or rate limits, submit harmful content or misrepresent exploratory results as independently verified investment performance.</p>
  <h2>Data and ownership</h2>
  <p>Users retain rights to their original prompts and research ideas, subject to third-party rights. By submitting a backtest, you authorise KanzQuant to process and store it to operate the service. If you opt into public leaderboard publication, you allow qualifying aggregate research summaries to be displayed publicly until withdrawn, subject to applicable technical and retention limits. Private prompts, exact strategy rules and trade logs are not published as part of these summaries.</p>
  <h2>Third-party services</h2>
  <p>ChatGPT, Claude, market-data providers and linked services have their own terms. You are responsible for your subscriptions and permissions with those services. Connecting an AI assistant authorises the permissions shown in KanzQuant's consent flow; it does not grant broker access.</p>
  <h2>Availability and limitations</h2>
  <p>The service is provided on an experimental, as-available basis. Research limits, supported markets and backtesting methods may change. KanzQuant may restrict abusive or unsafe access. No guarantee of accuracy, availability or fitness for a trading purpose is made, to the extent permitted by applicable law.</p>
  <h2>Support</h2>
  <p>For service questions, access or privacy requests, visit <a href="/support">Support</a>. These terms do not override rights that cannot lawfully be excluded.</p>
</LegalPage>}