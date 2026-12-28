"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export function ReuseStrategy({ source, allowed }: { source: string; allowed: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<{ id: string; session: string } | null>(null);
  const router = useRouter();
  async function reuse() {
    if (!allowed || busy) return;
    setBusy(true);
    setError("");
    request.current ??= { id: crypto.randomUUID(), session: crypto.randomUUID() };
    try {
      const response = await fetch("/api/strategies", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-kq-research": "1" },
        body: JSON.stringify({ action: "reuse", source, ...request.current }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Research unavailable.");
      router.push("/strategies/history");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Research unavailable.");
      setBusy(false);
    }
  }
  if (!allowed) return <p><Lock size={12} aria-hidden="true" style={{ display: "inline", verticalAlign: "middle" }}/> Strategy use locked · Access not available</p>;
  return <div className="kq-tools">
    <button type="button" disabled={busy} onClick={reuse}>{busy ? "Starting…" : "Run this strategy"}</button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
