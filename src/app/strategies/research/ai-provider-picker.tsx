"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { claudeConnectorUrl, strategyChatUrl, strategyStarterPrompt } from "@/lib/strategies/ai-launch";

type Provider = "" | "ChatGPT" | "Claude";
type Props = { mode: "connect"; chatgptUrl: string; onChatGPT: () => void } | { mode: "test" };

export function AIProviderPicker(props: Props) {
  const [provider, setProvider] = useState<Provider>("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const href = provider === "ChatGPT"
    ? (props.mode === "connect" ? props.chatgptUrl : strategyChatUrl)
    : provider === "Claude"
      ? (props.mode === "connect" ? claudeConnectorUrl : "https://claude.ai/new")
      : "";
  const action = props.mode === "test" && provider === "Claude" ? "Copy & open Claude" : "Continue";
  function beforeLaunch() {
    if (props.mode === "connect" && provider === "ChatGPT") props.onChatGPT();
    if (props.mode === "test" && provider === "Claude") {
      if (!navigator.clipboard) { setCopyStatus("failed"); return; }
      void navigator.clipboard.writeText(strategyStarterPrompt).then(
        () => setCopyStatus("copied"), () => setCopyStatus("failed")
      );
    }
  }
  return <>
    <div className="kq-ai-picker">
      <div className="kq-ai-select">
        <select aria-label="AI provider" value={provider} onChange={e => {
          const value = e.target.value;
          setProvider(value === "ChatGPT" || value === "Claude" ? value : "");
          setCopyStatus("idle");
        }}>
          <option value="" disabled>{props.mode === "connect" ? "Connect AI" : "Choose AI"}</option>
          <option value="ChatGPT">ChatGPT</option>
          <option value="Claude">Claude</option>
        </select>
        <ChevronDown size={14} aria-hidden="true" />
      </div>
      {href
        ? <a className="kq-connect-action kq-leaderboard-action" href={href} target="_blank" rel="noreferrer" onClick={beforeLaunch}>{action}</a>
        : <button className="kq-connect-action kq-leaderboard-action" type="button" disabled>Continue</button>}
    </div>
    {props.mode === "test" && provider === "Claude" && copyStatus === "copied" && <p role="status">Paste the copied prompt into Claude.</p>}
    {props.mode === "test" && provider === "Claude" && copyStatus === "failed" && <div className="kq-ai-copy">
      <p role="status">Copy this prompt into Claude:</p>
      <textarea aria-label="Starter prompt" readOnly rows={5} value={strategyStarterPrompt} onFocus={e => e.currentTarget.select()} />
    </div>}
  </>;
}
