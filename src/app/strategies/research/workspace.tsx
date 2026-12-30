"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MetricsRow, title, cadence, tone } from "../display";
import { Preview } from "./preview";
import Link from "next/link";
import { History, ArrowLeft, ArrowUp, Check, SquarePen, Pause, Play, Square } from "lucide-react";

import {
  type Job,
  type Inbox,
  type Plan,
  guard,
  pct,
  num,
  specification,
} from "@/lib/strategies/spec";
import { qualification } from "@/lib/strategies/publication";
import { strategyStarterPrompt } from "@/lib/strategies/ai-launch";
import { available, propose } from "@/lib/strategies/providers";
async function api(body?: object) {
  const res = await fetch("/api/strategies", {
    cache: "no-store",
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "x-kq-research": "1" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Could not reach research service.");
  return data;
}
const serverUrl = "https://kanz-quant.vercel.app/mcp";
const claudeSetupUrl = "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=KanzQuant&connectorUrl=" + encodeURIComponent(serverUrl);
const chatgptSetupUrl = "https://chatgpt.com/plugins";
function pluginLink() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_KQ_CHATGPT_PLUGIN_URL ?? chatgptSetupUrl);
    if (url.origin === "https://chatgpt.com" && !url.username && !url.password) return url.href;
  } catch { /* The public listing has not been configured. */ }
  return chatgptSetupUrl;
}
const chatgptPluginUrl = pluginLink();
const active = (j: Job) => j.status === "queued" || j.status === "running";
export function Workspace() {
  const [jobs, setJobs] = useState<Job[] | null>(null),
    [selected, setSelected] = useState<string>(),
    [prompt, setPrompt] = useState(""),
    [provider, setProvider] = useState("Rules");
  const [ai, setAI] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [key, setKey] = useState(""),
    [draft, setDraft] = useState<Plan>();
  const [paired, setPaired] = useState(false),
    [inbox, setInbox] = useState<Inbox>();
  const [connection, setConnection] = useState("");
  const [notice, setNotice] = useState("");
  const [publicationProfile, setPublicationProfile] = useState<string | null>(null);
  const [publicationPreference, setPublicationPreference] = useState<boolean | null>(null);
  function savePublicationPreference(profile: string | null, enabled: boolean) {
    setPublicationPreference(enabled);
    if (profile) try { localStorage.setItem("kq-publication-v1:" + profile, enabled ? "yes" : "no"); } catch { /* Session preference still works. */ }
  }
  async function copyServer() {
    try { await navigator.clipboard.writeText(serverUrl); setNotice("Server URL copied. Paste it in ChatGPT."); }
    catch { setNotice("Copy the server URL shown on this page."); }
  }
  const path = usePathname();
  const router = useRouter();
  const view = path.endsWith("/history") ? "History" : path.endsWith("/settings") ? "Settings" : path.endsWith("/advanced") ? "Advanced setup" : "Research";
  useEffect(() => {
    if (view !== "Advanced setup") {
      const timer = setTimeout(() => setKey(""), 0);
      return () => clearTimeout(timer);
    }
  }, [view]);
  const composer = useRef<HTMLTextAreaElement>(null);
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const n = ++seq.current;
    try {
      const result = await api();
      if (n === seq.current) {
        setJobs(result.jobs);
        setPaired(Boolean(result.paired));
        setInbox(result.inbox);
        setConnection("");
        const profile = typeof result.publicationProfile === "string" ? result.publicationProfile : null;
        setPublicationProfile(profile);
        let preference: string | null = null;
        if (profile) try { preference = localStorage.getItem("kq-publication-v1:" + profile); } catch { /* Storage unavailable. */ }
        setPublicationPreference(preference === "no" ? false : true);
      }
    } catch {
      setConnection("Connection interrupted. Session updates will retry.");
    }
  }, []);
  const running = jobs?.some(active) || !!inbox;
  useEffect(() => {
    available()
      .then(setAI)
      .catch(() => setAI(false));
    const start = setTimeout(() => {
      if (window.location.hash === "#new") {
        setSelected("");
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
      void refresh();
    }, 0);
    return () => clearTimeout(start);
  }, [refresh]);
  useEffect(() => {
    const poll = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(poll, running ? 1800 : connection ? 6000 : 60000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [running, connection, refresh]);
  const sessions = Array.from(new Set(jobs?.map((j) => j.session)));
  const session = selected ?? inbox?.session ?? sessions[0] ?? "";
  const thread = (jobs ?? []).filter((j) => j.session === session).reverse();
  const last = thread.at(-1);
  const completed = thread.filter((j) => j.status === "completed" && j.metrics);
  function choose(s: string) {
    if (view !== "Research") router.push("/strategies");
    setSelected(s);
    setError("");
    setDraft(undefined);
    setPrompt("");
    composer.current?.focus();
  }
  async function run(action: string, id?: string) {
    setBusy(true);
    setError("");
    try {
      if (action === "submit") {
        guard(prompt);
        if (provider === "Gemini Nano" && !draft) {
          setDraft(await propose(prompt, last?.plan));
          return;
        }
        const publishIfQualified = publicationPreference !== false;
        const data = await api({
          action: provider === "MCP" ? "route" : action,
          id: crypto.randomUUID(),
          session: session || crypto.randomUUID(),
          provider,
          prompt,
          plan: draft,
          publishIfQualified,
          publicationProfile,
        });
        savePublicationPreference(data.publicationProfile ?? publicationProfile, publishIfQualified);
        setSelected(data.session);
        setPrompt("");
        setDraft(undefined);
      } else {
        const data = await api({ action, id });
        if (action === "issue" || action === "revoke") {
          setKey(data.key ?? "");
          setProvider(data.key ? "MCP" : "Rules");
        }
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <nav className="kq-secondary" aria-label="Strategy navigation">
        {view === "Research" ? <>
          {session && <button aria-label="New chat" title="New chat" disabled={busy} onClick={()=>choose("")}><SquarePen size={18}/></button>}
          <Link href="/strategies/history" title="History" aria-label="History"><History size={18}/></Link>
          <Link className="kq-end" href="/strategies/leaderboard">Leaderboard</Link>
        </> : <>
          <Link href={view === "Advanced setup" ? "/strategies/settings" : "/strategies"} aria-label={view === "Advanced setup" ? "Back to settings" : "Back to research"} onClick={()=>{setKey("");setError("");setNotice("")}}><ArrowLeft size={15}/> {view === "Advanced setup" ? "Settings" : "Chat"}</Link>
          {view === "History" && <button className="kq-end" aria-label="New chat" title="New chat" onClick={()=>choose("")}><SquarePen size={18}/></button>}
        </>}
      </nav>
      <div className="kq-chat">
        {view !== "Research" && <h1>{view}</h1>}
        {view === "History" ? <section className="kq-list">
          {!jobs && !connection && <p role="status">Loading history…</p>}
          {jobs && !sessions.length && !inbox && <p>No research sessions yet.</p>}
          {inbox && <button onClick={() => choose(inbox.session)}>Pending · {inbox.prompt}</button>}
          {sessions.map((id) => {
            const j = jobs!.find((item) => item.session === id)!;
            return <button key={id} onClick={() => choose(id)}>
              <span><b>{title(j.plan)}</b><small>{j.created.slice(0,10)} · Top {j.plan.positions} · {cadence(j.plan.interval)}</small></span>
              {j.metrics ? <span className={tone(j.metrics.cagr)}>{pct(j.metrics.cagr)} CAGR</span> : j.status}
            </button>;
          })}
        </section> : view === "Settings" ? <section className="kq-settings">
          <section className="kq-settings-section">
            <div className="kq-settings-row">
              <div>
                <h2>AI connection</h2>
                <p role="status">{connection ? "Connection status unavailable" : jobs === null ? "Checking connection…" : paired ? "Connected" : "Not connected"}</p>
              </div>
              {jobs !== null && !connection && (paired
                ? <button type="button" disabled={busy} onClick={() => run("revoke")}>Disconnect</button>
                : <a className="kq-connect-action kq-settings-action" href={chatgptPluginUrl} target="_blank" rel="noreferrer" onClick={() => {
                  if (chatgptPluginUrl === chatgptSetupUrl) void copyServer();
                }}>Connect ChatGPT</a>)}
            </div>
            {paired && !connection && <p>Connections expire after 24 hours.</p>}
            {jobs !== null && !connection && !paired && chatgptPluginUrl === chatgptSetupUrl && <>
              <ol className="kq-connect-steps">
                <li>In ChatGPT Plugins, select Add custom MCP server.</li>
                <li>Name it KanzQuant and paste the server URL.</li>
                <li>Choose OAuth (client metadata / CIMD) and authorize.</li>
              </ol>
              <code className="kq-server-url">{serverUrl}</code>
            </>}
            {notice && <p role="status">{notice}</p>}
          </section>
          <section className="kq-settings-section">
            <div className="kq-settings-row">
              <div>
                <h2>Leaderboard publication</h2>
                <p>On by default for new browser backtests. Only qualifying performance summaries are public; rules and trades stay private. Switch off to keep future browser results private.</p>
                <p>ChatGPT's publication preference is set when connecting.</p>
              </div>
              <label className="kq-switch">
                <input type="checkbox" role="switch" aria-label="Automatically publish qualifying browser backtests" checked={publicationPreference !== false}
                  disabled={busy || !publicationProfile || !!connection} onChange={e=>savePublicationPreference(publicationProfile,e.target.checked)} />
                <span aria-hidden="true"/>
              </label>
            </div>
            {!publicationProfile && jobs !== null && !connection && <p>Connect or run a backtest to set your preference.</p>}
            
          </section>
        </section> : view === "Advanced setup" ? <section className="kq-advanced">
          <h2>AI connections</h2>
          <p>ChatGPT and Claude use the same KanzQuant server. A new connection replaces your current 24-hour agent connection.</p>
          <div className="kq-tools"><a href={claudeSetupUrl} target="_blank" rel="noreferrer">Connect Claude</a><a href={chatgptPluginUrl} target="_blank" rel="noreferrer" onClick={() => { if (chatgptPluginUrl === chatgptSetupUrl) void copyServer(); }}>{paired ? "Reconnect ChatGPT" : "Connect ChatGPT"}</a>
          <button type="button" onClick={() => void copyServer()}>Copy server URL</button>
          <button type="button" onClick={async()=>{try {await navigator.clipboard.writeText(strategyStarterPrompt);setNotice("Starter prompt copied. Paste it into ChatGPT.");} catch {setNotice(strategyStarterPrompt);}}}>Copy starter prompt</button></div>
          <code className="kq-server-url">{serverUrl}</code>
          <p>In Claude, add the prefilled KanzQuant custom connector, select Claude’s OAuth client (CIMD) and authorize. Enable the connector in a chat.</p>
          {notice && <p role="status">{notice}</p>}
          <h2>Research mode</h2>
          <div className="kq-tools">
            {["Rules", ...(ai ? ["Gemini Nano"] : []), ...(paired ? ["MCP"] : [])].map(mode =>
              <button key={mode} disabled={busy} aria-pressed={provider === mode} onClick={() => {
                setProvider(mode); setDraft(undefined); setKey(""); router.push("/strategies"); setError("");
              }}>{mode === provider && <Check size={14}/>}{mode === "Rules" ? "Rules only" : mode === "MCP" ? "External AI" : mode}</button>)}
          </div>
          <p>{ai ? "Gemini Nano runs on this device." : "On-device AI is unavailable in this browser."} Direct ChatGPT subscription access inside KanzQuant is not enabled.</p>
          <h2>External AI agent · local setup</h2>
            <p>
              A 24-hour token grants access to all private research prompts, results and job controls. Keep it
              in your local MCP client. Your agent’s billing applies. OpenAI API calls are billed separately
              from a ChatGPT plan.
            </p>
            <div className="kq-tools">
              <button disabled={busy} onClick={() => run("issue")}>
                {paired ? "Replace token" : "Issue token"}
              </button>

            </div>
            {key && (
              <input
                readOnly
                aria-label="Private agent token"
                value={key}
                onFocus={(e) => e.target.select()}
              />
            )}
            <p>
              Use KQ_TOKEN with <code>node scripts/strategy-mcp.mjs</code>. A new token replaces the old one
              and clears the inbox. The optional local OpenAI client can process one queued objective with{" "}
              <code>node scripts/strategy-client.mjs --openai-next</code>.
            </p>

          {paired && <button type="button" disabled={busy} onClick={() => run("revoke")}>Revoke connection</button>}
        </section> : <>
        {connection && <p role="alert">{connection}</p>}
        {jobs === null && !connection && (
          <div className="kq-loading" role="status">
            Loading sessions…
            <div />
            <div />
          </div>
        )}
        <div aria-live="polite" aria-relevant="additions text">
          {thread.map((j) => (
            <article className="kq-turn" key={j.id}>
              <p className="kq-question">{j.prompt}</p>
              {j.status !== "completed" && <div className="kq-tools">
                <b>
                  {j.provider} · {j.status}
                </b>
                {active(j) && (
                  <>
                    <progress max={2} value={j.step} aria-label="Completed calculation stages" />
                    <button disabled={busy} onClick={() => run("pause", j.id)}>
                      <Pause size={12} />
                      Pause
                    </button>
                  </>
                )}
                {j.status === "paused" && (
                  <button disabled={busy} onClick={() => run("resume", j.id)}>
                    <Play size={12} />
                    Resume
                  </button>
                )}
                {(active(j) || j.status === "paused") && (
                  <button disabled={busy} onClick={() => run("cancel", j.id)}>
                    <Square size={11} />
                    Cancel
                  </button>
                )}
              </div>}
              {j.status !== "completed" && <ul>
                {j.events.map((event, i) => (
                  <li key={i}>
                    {active(j) && i === j.events.length - 1 ? (
                      <span className="kq-pulse" />
                    ) : (
                      <Check size={12} />
                    )}
                    {event}
                  </li>
                ))}
              </ul>}
              {j.status === "completed" && j.metrics && (
                <div className="kq-result">
                  <div className="kq-line"><h2>{title(j.plan)}</h2><Check size={16} className="kq-gain" aria-label="Completed"/></div>
                  <p>2018–24 · US 10 (retrospective) · {cadence(j.plan.interval)} · Top {j.plan.positions}</p>
                  <MetricsRow m={j.metrics}/>
                  <Preview id={j.id}/>
                  <div className="kq-line kq-review">
                    <Link href={"/strategies/report/" + j.id}>View report</Link>
                      {j.review === "requested" || j.review === "approved" ? (
                        <button disabled={busy} onClick={() => run("withdraw", j.id)}>
                          {j.review === "approved" ? "Published" : j.validation && qualification({test:j.validation,trades:j.validation_trades ?? 0}).qualifies ? "Pending clearance" : "Not qualified"} · Withdraw
                        </button>
                      ) : j.validation && qualification({test:j.validation,trades:j.validation_trades ?? 0}).qualifies ? (
                        <button disabled={busy} onClick={() => run("consent", j.id)}>Publish summary</button>
                      ) : null}
                    </div>

                </div>
              )}
            </article>
          ))}
        </div>
        {inbox && inbox.session === session && (
          <div className="kq-result">
            <p>{inbox.prompt}</p>Waiting for your AI. Open ChatGPT and ask KanzQuant to process the pending research.{" "}
            <button disabled={busy} onClick={() => run("clear", inbox.id)}>
              Clear objective
            </button>
          </div>
        )}
        {completed.length > 1 && (
          <table>
            <caption>Session comparison · validation period 2022–24</caption>
            <thead>
              <tr>
                <th>Rules</th>
                <th>Net CAGR</th>
                <th>Sharpe</th>
              </tr>
            </thead>
            <tbody>
              {completed.map((j) => (
                <tr key={j.id}>
                  <td>
                    <Link href={"/strategies/report/" + j.id}>{specification(j.plan).name}</Link>
                  </td>
                  <td>{pct(j.validation?.cagr ?? null)}</td>
                  <td>{num(j.validation?.sharpe ?? null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className={!thread.length && inbox?.session !== session && jobs ? "kq-start" : undefined}>
        {!thread.length && inbox?.session !== session && jobs && <h2>What strategy would you like to research?</h2>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run("submit");
          }}
        >
          <textarea
            ref={composer}
            rows={3}
            required
            maxLength={800}
            disabled={busy}
            aria-label="Research objective"
            placeholder={
              last ? "Refine the rules, e.g. “Reduce turnover”" : "Describe a strategy to backtest…"
            }
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              setDraft(undefined);
            }}
          />
          {draft && (
            <p>
              {specification(draft).name} · {specification(draft).hypothesis} Review every {draft.interval}{" "}
              sessions.
            </p>
          )}
          <div className="kq-line">
            <button type="button" disabled={busy} onClick={() => {router.push(provider === "Rules" ? "/strategies/settings" : "/strategies/advanced"); setError("");}}>
              {provider === "Rules" ? (paired ? "AI connected" : "Connect AI") : provider === "MCP" ? "External AI" : provider}
            </button>
            <button aria-label={provider === "Rules" ? "Backtest" : undefined} className="kq-send" disabled={!jobs || !prompt.trim() || busy || running || thread.length >= 6}>
              {busy
                ? "Working…"
                : draft
                  ? "Run proposal"
                  : provider === "Rules"
                    ? "Backtest"
                    : provider === "MCP"
                      ? "Queue"
                      : "Propose"}{" "}
              <ArrowUp size={14} />
            </button>
          </div>
        </form>
        {running && !thread.some(active) && inbox?.session !== session && <p>A job is active. Open History to view it.</p>}
        {thread.length >= 6 && <p>Session limit reached. Start a new chat to continue.</p>}
        </div>
        </>}
        {view !== "Research" && connection && <p role="alert">{connection}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}
