"use client";
import { useState } from "react";
import { pct } from "@/lib/strategies/spec";
import type { Point } from "@/lib/strategies/engine";
const keys = ["benchmark", "gross", "net", "drawdown"] as const;
const colors = ["var(--muted)", "var(--teal)", "var(--site-link)", "var(--negative)"];
const usd = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 0, style: "currency", currency: "USD" });
export function Chart({ curve }: { curve: Point[] }) {
  const [log, setLog] = useState(false),
    [cursor, setCursor] = useState(curve.length - 1);
  function plot(dd: boolean) {
    const series = dd ? [3] : [0, 1, 2],
      h = dd ? 100 : 205;
    const transform = (x: number) => (log && !dd ? Math.log(x) : x);
    const data = series.flatMap((i) => curve.map((p) => transform(p[keys[i]])));
    const low = Math.min(...data),
      hi = Math.max(...data),
      range = hi - low || 1;
    const x = (i: number) => (i * 1000) / (curve.length - 1),
      y = (n: number) => (h * (hi - transform(n))) / range;
    return (
      <div className="kq-plot" style={{ height: h }}>
        {[0, 0.5, 1].map((t) => {
          const v = hi - t * range;
          return (
            <small key={t} style={{ top: t * 100 + "%" }}>
              {dd ? pct(v) : usd(log ? Math.exp(v) : v)}
            </small>
          );
        })}
        <svg
          role="img"
          aria-label={dd ? "Net drawdown" : "Portfolio values in USD"}
          viewBox={"0 0 1000 " + h}
          preserveAspectRatio="none"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setCursor(
              Math.max(
                0,
                Math.min(curve.length - 1, Math.round(((e.clientX - r.left) / r.width) * (curve.length - 1))),
              ),
            );
          }}
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setCursor(
              Math.max(
                0,
                Math.min(curve.length - 1, Math.round(((e.clientX - r.left) / r.width) * (curve.length - 1))),
              ),
            );
          }}
        >
          {[0, h / 2, h].map((t) => (
            <line key={t} x2={1000} y1={t} y2={t} stroke="var(--line)" />
          ))}
          {series.map((i) => (
            <polyline
              key={i}
              points={curve.map((p, j) => x(j).toFixed(2) + "," + y(p[keys[i]]).toFixed(2)).join(" ")}
              stroke={colors[i]}
              fill="none"
              vectorEffect="non-scaling-stroke"
              strokeWidth={i === 2 ? 2 : 1.3}
              strokeDasharray={i === 1 ? "5 3" : undefined}
            />
          ))}
          <line x1={x(cursor)} x2={x(cursor)} y2={h} stroke="var(--muted)" strokeDasharray="3 3" />
        </svg>
      </div>
    );
  }
  const p = curve[cursor];
  return (
    <>
      <div className="kq-line">
        <h2>Portfolio value</h2>
        <button aria-pressed={log} onClick={() => setLog(!log)}>
          Log scale
        </button>
      </div>
      <div className="kq-tools">
        <b style={{ color: colors[2] }}>Net {usd(p.net)}</b>
        <span style={{ color: colors[1] }}>Gross – – {usd(p.gross)}</span>
        <span style={{ color: colors[0] }}>SPX {usd(p.benchmark)}</span>
      </div>
      {plot(false)}
      <div className="kq-line">
        {curve[0].date}
        <b>{p.date}</b>
        {curve.at(-1)!.date}
      </div>
      <input
        type="range"
        aria-label="Portfolio observation"
        aria-valuetext={
          p.date +
          " net " +
          usd(p.net) +
          " gross " +
          usd(p.gross) +
          " benchmark " +
          usd(p.benchmark) +
          " drawdown " +
          pct(p.drawdown)
        }
        min={0}
        max={curve.length - 1}
        value={cursor}
        onChange={(e) => setCursor(+e.target.value)}
      />
      <p>
        Gross adds cumulative costs back to the same trades without reinvesting savings. The benchmark tracks
        price changes without trading costs.
      </p>
      <h2>Net drawdown · {pct(p.drawdown)}</h2>
      {plot(true)}
      <div className="kq-line">
        {curve[0].date}
        <span>{curve.at(-1)!.date}</span>
      </div>
    </>
  );
}
