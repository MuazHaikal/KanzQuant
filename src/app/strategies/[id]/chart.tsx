"use client";
import { tone } from "../display";
import { useState } from "react";
import { pct } from "@/lib/strategies/spec";
import type { Point } from "@/lib/strategies/engine";
const keys = ["benchmark", "gross", "net", "drawdown"] as const;
const colors = ["var(--muted)", "var(--teal)", "var(--site-link)", "var(--negative)"];
const usd = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 0, style: "currency", currency: "USD" });
export function Chart({ curve, compact = false }: { curve: Point[]; compact?: boolean }) {
  const [gross, setGross] = useState(false);
  const [log, setLog] = useState(false),
    [cursor, setCursor] = useState(curve.length - 1);
  function plot(dd: boolean) {
    const series = dd ? [3] : gross ? [0, 1, 2] : [0, 2],
      h = dd ? 112 : compact ? 152 : 260;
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
          onPointerLeave={()=>setCursor(curve.length - 1)}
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
              strokeDasharray={i === 0 ? "4 3" : undefined}
            />
          ))}
          <line x1={x(cursor)} x2={x(cursor)} y2={h} stroke="var(--muted)" strokeDasharray="3 3" />
        </svg>
      </div>
    );
  }
  const p = curve[cursor], last=curve.at(-1)!;
  const gain=last.net/curve[0].net-1;
  const years=[...new Set(curve.map(v=>v.date.slice(0,4)))];
  const axis=<div className="kq-axis">{years.map(year=><span key={year}>{year}</span>)}</div>;
  return <>
    {!compact && <div className="kq-line"><h2>Portfolio performance</h2><div className="kq-tools">
      <button aria-pressed={gross} onClick={()=>setGross(!gross)}>Gross</button>
      <button aria-pressed={log} onClick={()=>setLog(!log)}>Log scale</button></div></div>}
    <div className="kq-balance">{usd(last.net)} <span className={tone(gain)}>{gain>0?"+":""}{pct(gain)}</span></div>
    <div className="kq-tools kq-legend">
      <b style={{ color: colors[2] }}>After fees {usd(p.net)}</b>
      {gross && <span style={{color:colors[1]}}>Gross {usd(p.gross)}</span>}
      <span>S&amp;P 500 {usd(p.benchmark)}</span><time>{p.date}</time>
    </div>
    {plot(false)}{axis}
    <input type="range" className="kq-scrub" aria-label="Portfolio observation"
      aria-valuetext={p.date+" after fees "+usd(p.net)+" benchmark "+usd(p.benchmark)+" drawdown "+pct(p.drawdown)}
      min={0} max={curve.length-1} value={cursor} onChange={e=>setCursor(+e.target.value)}/>
    {!compact && <>
      <div className="kq-line"><h2>Drawdown</h2><span className="kq-loss">{p.date} · {pct(p.drawdown)}</span></div>
      {plot(true)}{axis}
    </>}
  </>;
}
