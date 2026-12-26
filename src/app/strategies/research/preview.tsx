import { useEffect, useState } from "react";
import { pct } from "@/lib/strategies/spec";

type Sample = { date: string; net: number; benchmark: number };
export function Preview({ id }: { id: string }) {
  const [points, setPoints] = useState<Sample[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/strategies/" + id + "?preview=1", { signal: controller.signal, cache: "no-store" })
      .then(r => r.ok ? r.json() : [])
      .then(setPoints)
      .catch(() => { /* The full report remains available. */ });
    return () => controller.abort();
  }, [id]);
  if (points.length < 2) return null;
  const first = points[0], last = points[points.length - 1];
  const values = points.flatMap(p => [p.net, p.benchmark]);
  const lo = Math.min(...values), range = Math.max(...values) - lo || 1;
  function line(key: "net" | "benchmark") {
    return points.map((p, i) => [i * 600 / (points.length - 1), 114 - (p[key] - lo) * 108].join(",")).join(" ");
  }
  return <figure className="kq-preview">
    <figcaption>After fees <strong>{pct(last.net / first.net - 1)}</strong> · Benchmark {pct(last.benchmark / first.benchmark - 1)}</figcaption>
    <svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-label="Cumulative performance after fees versus dashed benchmark" role="img" fill="none">
      <polyline points={line("benchmark")} stroke="var(--muted)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      <polyline points={line("net")} stroke="var(--site-link)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
    <div className="kq-line"><span>{first.date}</span><span>{last.date}</span></div>
  </figure>;
}
