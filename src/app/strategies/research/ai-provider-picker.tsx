"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { claudeConnectorUrl, strategyChatUrl, strategyStarterPrompt } from "@/lib/strategies/ai-launch";

type Provider = "" | "ChatGPT" | "Claude";
type Props = { mode: "connect"; chatgptUrl: string; chatgptNeedsSetup: boolean } | { mode: "test" };
const serverUrl = "https://kanz-quant.vercel.app/mcp";

export function AIProviderPicker(props: Props) {
  const [provider, setProvider] = useState<Provider>("");
  const [error, setError] = useState("");
  const [launching, setLaunching] = useState(false);

  async function selectProvider(value: string) {
    const choice: Provider = value === "ChatGPT" || value === "Claude" ? value : "";
    setProvider(choice);
    setError("");
    if (!choice || launching) return;
    setLaunching(true);

    // Only an authorised user gesture initiates either external navigation or clipboard access.
    // No website can install a private MCP plugin in the user's ChatGPT account.
    if (props.mode === "connect" && choice === "ChatGPT") {
      if (props.chatgptNeedsSetup) {
        try {
          await navigator.clipboard.writeText(serverUrl);
        } catch {
          setError("Automatic copy is unavailable here. Copy the server URL below, then open ChatGPT.");
          setLaunching(false);
          return;
        }
      }
      window.location.assign(props.chatgptUrl);
      return;
    }
    if (props.mode === "test" && choice === "ChatGPT") {
      window.location.assign(strategyChatUrl);
      return;
    }
    if (props.mode === "connect") {
      window.location.assign(claudeConnectorUrl);
      return;
    }
    // Claude has no verified prompt-prefill URL. Copy the prompt, then open Claude.
    try {
      await navigator.clipboard.writeText(strategyStarterPrompt);
      window.location.assign("https://claude.ai/new");
    } catch {
      setError("Automatic copy is unavailable here. Copy the prompt below, then open Claude.");
      setLaunching(false);
    }
  }

  return <div className="kq-ai-picker">
    <div className="kq-ai-select">
      <select aria-label="AI provider" value={provider} disabled={launching}
        onChange={event => { void selectProvider(event.target.value); }}>
        <option value="" disabled>{props.mode === "connect" ? "Connect AI" : "Choose AI"}</option>
        <option value="ChatGPT">ChatGPT</option>
        <option value="Claude">Claude</option>
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </div>
    {launching && <span className="kq-ai-status" role="status">Opening…</span>}
    {error && <div className="kq-ai-fallback" role="alert">
      <p>{error}</p>
      {props.mode === "connect" ? <>
        <code>{serverUrl}</code>
        <a href={props.chatgptUrl}>Open ChatGPT setup</a>
      </> : <>
        <textarea aria-label="Starter prompt" readOnly rows={4} value={strategyStarterPrompt} onFocus={e => e.currentTarget.select()} />
        <a href="https://claude.ai/new">Open Claude</a>
      </>}
    </div>}
  </div>;
}
