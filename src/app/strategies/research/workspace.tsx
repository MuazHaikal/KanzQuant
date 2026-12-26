"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { ArrowUp, Check, Plus, Pause, Play, Square } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  type Job,
  type Inbox,
  type Plan,
  guard,
  limits,
  pct,
  num,
  specification,
  scope,
} from "@/lib/strategies/spec";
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
    const start = setTimeout(refresh, 0);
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
        const data = await api({
          action: provider === "MCP" ? "route" : action,
          id: crypto.randomUUID(),
          session: session || crypto.randomUUID(),
          provider,
          prompt,
          plan: draft,
        });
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
      <div className="kq-line">
        <PageHeader
          title="AI Strategy Research"
          updatedAt={jobs
            ?.map((j) => j.finished || "")
            .sort()
            .at(-1)}
        />
        <Link href="/strategies">Strategies</Link>
      </div>
      <div className="kq-chat">
        <div className="kq-line">
          <select aria-label="Research sessions" value={session} onChange={(e) => choose(e.target.value)}>
            <option value="">New research</option>
            {inbox && !sessions.includes(inbox.session) && (
              <option value={inbox.session}>Pending objective</option>
            )}
            {sessions.map((s) => {
              const j = jobs!.find((j) => j.session === s)!;
              return (
                <option key={s} value={s}>
                  {j.created.slice(0, 10)} · {j.prompt.slice(0, 48)} · {j.status}
                </option>
              );
            })}
          </select>
          <button type="button" onClick={() => choose("")}>
            <Plus size={14} /> New session
          </button>
        </div>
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
              <div className="kq-tools">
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
              </div>
              <ul>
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
              </ul>
              {j.status === "completed" && j.metrics && (
                <div className="kq-result">
                  <Link href={"/strategies/" + j.id}>{specification(j.plan).name} ↗</Link>
                  <div className="kq-tools">
                    Net CAGR {pct(j.metrics.cagr)} · MDD {pct(j.metrics.mdd)} · Sharpe {num(j.metrics.sharpe)}{" "}
                    · {j.metrics.count} trades
                  </div>
                  {j.validation && (
                    <p>
                      2022–24 validation · CAGR {pct(j.validation.cagr)} · Sharpe {num(j.validation.sharpe)}
                    </p>
                  )}
                  <details>
                    <summary>Rules and publication</summary>
                    <div>
                      <p>
                        {specification(j.plan).hypothesis} Hold up to {j.plan.positions} positive scores.
                        Review every {j.plan.interval} sessions.
                      </p>
                      {j.review === "requested" || j.review === "approved" ? (
                        <button disabled={busy} onClick={() => run("withdraw", j.id)}>
                          Withdraw {j.review === "approved" ? "publication" : "review request"}
                        </button>
                      ) : (
                        <>
                          <p>
                            Private. Consent allows anonymous publication of the full report and trades after
                            review. Prompts stay private.
                          </p>
                          <button disabled={busy} onClick={() => run("consent", j.id)}>
                            Consent and submit for review
                          </button>
                        </>
                      )}
                    </div>
                  </details>
                </div>
              )}
            </article>
          ))}
        </div>
        {inbox && (
          <div className="kq-result">
            <p>{inbox.prompt}</p>Waiting for the external agent. Ask it to read research_history and submit
            the proposal.{" "}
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
                    <Link href={"/strategies/" + j.id}>{specification(j.plan).name}</Link>
                  </td>
                  <td>{pct(j.validation?.cagr ?? null)}</td>
                  <td>{num(j.validation?.sharpe ?? null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!thread.length && !inbox && (
          <div className="kq-examples">
            <span>Start with a rule</span>
            {[
              "63-day momentum, top 3, monthly",
              "100-day trend, top 4, quarterly",
              "10-day reversal, top 2, weekly",
            ].map((t) => (
              <button
                key={t}
                onClick={() => {
                  setPrompt(t);
                  setDraft(undefined);
                  composer.current?.focus();
                }}
              >
                {t}
              </button>
            ))}
          </div>
        )}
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
            <select
              aria-label="AI provider and model"
              disabled={busy}
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value);
                setDraft(undefined);
              }}
            >
              <option value="Rules">Rules · no AI</option>
              <option value="Gemini Nano" disabled={!ai}>
                Gemini Nano · {ai ? "on device" : "unavailable"}
              </option>
              <option value="MCP" disabled={!paired}>
                External agent · {paired ? "token active" : "issue token below"}
              </option>
              <option disabled>ChatGPT plan · unavailable</option>
              <option disabled>KanzQuant funded · off</option>
            </select>
            <button className="kq-send" disabled={!prompt.trim() || busy || running || thread.length >= 6}>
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
        {error && <p role="alert">{error}</p>}
        <p>{limits}</p>
        <details>
          <summary>Data and research limits · {thread.length}/6 runs</summary>
          <div>
            <p>
              {scope} Price returns exclude dividends. Signals use 5–200 sessions. Hold up to 1–5 stocks,
              reviewed every 5, 21 or 63 sessions. Eight runs daily per browser. Private history uses a
              180-day cookie on this device. Clearing it removes access.
            </p>
          </div>
        </details>
        <details
          onToggle={(e) => {
            if (!e.currentTarget.open) setKey("");
          }}
        >
          <summary>Use an external AI agent</summary>
          <div>
            <p>
              A 24-hour token grants access to all private research prompts, results and job controls. Keep it
              in your local MCP client. Your agent’s billing applies. OpenAI API calls are billed separately
              from a ChatGPT plan.
            </p>
            <div className="kq-tools">
              <button disabled={busy} onClick={() => run("issue")}>
                {paired ? "Replace token" : "Issue token"}
              </button>
              <button disabled={busy || !paired} onClick={() => run("revoke")}>
                Revoke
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
          </div>
        </details>
      </div>
    </>
  );
}
