import { simulate, statistics, type Bar, type Point, type Report } from "./engine.ts";
import type { Plan } from "./spec.ts";

function windowStats(points: Point[]) {
  let peak = points[0].net;
  const stats = statistics(
    points.map((p) => {
      peak = Math.max(peak, p.net);
      return { ...p, drawdown: p.net / peak - 1 };
    }),
  );
  return {
    ...stats,
    n: points.length - 1,
    from: points[0].date,
    to: points.at(-1)!.date,
    benchmark: points.at(-1)!.benchmark / points[0].benchmark - 1,
    net: points.at(-1)!.net / points[0].net - 1,
  };
}
// Circular moving-block bootstrap, paired daily net minus benchmark. Descriptive only.
function uncertainty(points: Point[]) {
  const excess = points.slice(1).map((p, i) => p.net / points[i].net - p.benchmark / points[i].benchmark);
  let seed = 419;
  const means = Array.from({ length: 1000 }, () => {
    let sum = 0;
    for (let i = 0; i < excess.length; i += 21) {
      seed = (seed * 16807) % 2147483647;
      const offset = Math.floor((seed / 2147483647) * excess.length);
      for (let j = 0; j < 21 && i + j < excess.length; j++) sum += excess[(offset + j) % excess.length];
    }
    return (sum / excess.length) * 252;
  }).sort((a, b) => a - b);
  return [means[24], means[974]];
}
export function evaluate(p: Plan, bars: Bar[], report: Report) {
  const { curve, trades } = report;
  const split = curve.findIndex((v) => v.date >= "2022") - 1;
  if (split < 252 || curve.length - split < 253) throw Error("Insufficient evaluation history");
  const out = curve.slice(split);
  const years = [2022, 2023, 2024].map((y) =>
    windowStats(
      curve.slice(curve.findIndex((x) => x.date >= String(y)) - 1).filter((x) => x.date < String(y + 1)),
    ),
  );
  const sensitivity = (p.signal === "annual_winner" ? [] : [Math.max(5, Math.round(p.lookback * 0.8)), Math.min(200, Math.round(p.lookback * 1.2))])
    .filter((n) => n !== p.lookback)
    .map((lookback) => ({
      lookback,
      ...windowStats(simulate({ ...p, lookback }, bars).report.curve.slice(split)),
    }));
  const stress = windowStats(simulate(p, bars, 10).report.curve.slice(split));
  const regimes = [
    { label: "Rising", sessions: 0, sum: 0 },
    { label: "Falling", sessions: 0, sum: 0 },
  ];
  for (let i = split + 1; i < curve.length; i++) {
    const bucket = regimes[Number(curve[i - 1].benchmark < curve[i - 64].benchmark)];
    bucket.sessions++;
    bucket.sum += curve[i].net / curve[i - 1].net - 1;
  }
  return {
    train: windowStats(curve.slice(0, split + 1)),
    test: windowStats(out),
    years,
    sensitivity,
    stress,
    regimes,
    interval: uncertainty(out),
    blocks: Math.floor((out.length - 1) / 21),
    trades: trades.filter((t) => t.entry >= "2022").length,
    eligible: false,
  };
}
export type Evaluation = ReturnType<typeof evaluate>;
