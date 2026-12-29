import { simulate, type Bar } from "./engine.ts";
import { dataset, Invalid, symbols } from "./spec.ts";
import { model, total } from "./cost.ts";

export function annualPaperArguments(input: unknown) {
  const a = input as { capitalUsd?: number; positions?: number };
  if (!a || typeof a !== "object" || Array.isArray(a) ||
    Object.keys(a).some(k => !["capitalUsd", "positions"].includes(k)))
    throw new Invalid("Expected virtual capital and optional position count.");
  const capital = a.capitalUsd === undefined ? 10000 : a.capitalUsd, positions = a.positions === undefined ? 1 : a.positions;
  if (!Number.isInteger(capital) || capital < 100 || capital > 100000 ||
    !Number.isInteger(positions) || positions < 1 || positions > 5)
    throw new Invalid("Virtual capital must be USD 100–100,000; positions 1–5.");
  return { capital, positions };
}

export function annualPaperReplay(bars: Bar[], input: unknown) {
  const { capital, positions } = annualPaperArguments(input);
  // Only annual boundary bars are needed for this strategy's execution and year-end equity.
  // Never interpret sparse observations as daily volatility, Sharpe or drawdown.
  if (bars.length !== 16 || bars.some((b, i) => {
    const year = 2017 + Math.floor(i / 2);
    return !b.d.startsWith(year + (i % 2 ? "-12-" : "-01-")) ||
      (i % 2 ? Number(b.d.slice(-2)) < 25 : Number(b.d.slice(-2)) > 7) ||
      !Number.isFinite(b.spx) || b.spx <= 0 ||
      symbols.some(s => !Array.isArray(b.quotes?.[s]) || b.quotes[s].length !== 5 ||
        b.quotes[s].some(x => !Number.isFinite(x) || x <= 0));
  })) throw new Invalid("Historical year boundaries are incomplete.");
  const result = simulate({ signal: "annual_winner", lookback: 252, interval: 252, positions }, bars, model.bps, capital);
  const points = result.report.curve.filter(p => p.date.slice(5,7) === "12");
  const final = points.at(-1)!;
  const round = (x: number) => Math.round(x * 100) / 100;
  return {
    mode: "historical_paper_replay",
    strategy: "Previous calendar-year winner",
    dataset, engine: result.report.engine, capitalUsd: capital, positions,
    from: points[0].date, to: final.date,
    finalEquityUsd: round(final.net),
    netReturnPct: round(100 * (final.net / capital - 1)),
    cagrPct: round(100 * result.metrics.cagr),
    benchmarkFinalUsd: round(final.benchmark),
    costsUsd: round(total(result.report.costs)),
    simulatedFills: result.ledger.fills.length,
    rejectedOrders: result.report.rejected,
    yearEnds: points.map(p => ({ date: p.date, equityUsd: round(p.net), benchmarkUsd: round(p.benchmark) })),
    limitations: "Private hypothetical historical replay, not a live or forward portfolio. Retrospective fixed 10-stock basket, not point-in-time S&P 500 membership; no historical Shariah screening, split-normalized price units, dividends excluded. Current modeled fees applied historically. No daily Sharpe or maximum drawdown is computed for display from these sparse observations. No publication, subscription activation or brokerage orders."
  };
}
