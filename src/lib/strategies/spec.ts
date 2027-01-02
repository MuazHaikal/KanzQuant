export const symbols = ["AAPL", "AMZN", "COST", "GOOGL", "JPM", "META", "MSFT", "NVDA", "WMT", "XOM"];
export const dataset = "US10-2017-2024-v1",
  engine = "daily-1.0",
  calendarEngine = "calendar-1.0",
  methodology = "chronological-1";
export const scope =
  "Fixed US basket of " +
  symbols.join(", ") +
  ". All ten eligible throughout. Current survivors selected retrospectively. No point-in-time index, delisting or Shariah history.";
export const limits =
  "2018–24 (calendar-year winner: 2019–24) · US 10 fixed basket · $10,000 · long only · daily closes · Moomoo MY · 5 bp slippage. Exploratory only.";
export type Plan = {
  signal: "momentum" | "trend" | "reversal" | "annual_winner";
  lookback: number;
  positions: number;
  interval: number;
};
export const planSchema = {
  type: "object",
  additionalProperties: false,
  required: ["signal", "lookback", "positions", "interval"],
  properties: {
    signal: { type: "string", enum: ["momentum", "trend", "reversal", "annual_winner"] },
    lookback: { type: "integer", minimum: 5, maximum: 252, description: "5–200 trading sessions, or exactly 252 for annual_winner (calendar marker, not a rolling window)." },
    positions: { type: "integer", minimum: 1, maximum: 5 },
    interval: { type: "integer", enum: [5, 21, 63, 252], description: "5/21/63 for ordinary strategies; 252 only with annual_winner, which uses calendar year boundaries." },
  },
};
export class Invalid extends Error {}
export function validate(input: unknown): Plan {
  const p = input as Plan;
  if (
    !p ||
    typeof p !== "object" ||
    Object.keys(p).sort().join() !== "interval,lookback,positions,signal" ||
    !planSchema.properties.signal.enum.includes(p.signal) ||
    !Number.isInteger(p.lookback) ||
    p.lookback < 5 ||
    p.lookback > 252 ||
    !Number.isInteger(p.positions) ||
    p.positions < 1 ||
    p.positions > 5 ||
    (p.signal === "annual_winner"
      ? p.lookback !== 252 || p.interval !== 252
      : p.lookback > 200 || ![5, 21, 63].includes(p.interval))
  )
    throw new Invalid(
      "Use momentum, trend or reversal, 5–200 sessions, 1–5 positions and a 5, 21 or 63 session review; annual_winner requires lookback=252 and interval=252 (calendar-year markers).",
    );
  return { signal: p.signal, lookback: p.lookback, positions: p.positions, interval: p.interval };
}
export function guard(text: string) {
  // A horizon or performance objective is not a request for short selling or
  // an unsupported percentage-based order. Keep the remaining scope checks strict.
  const ruleText = text
    .replace(/\\bshort[- ]term\\b/gi, "near term")
    .replace(/\\b\\d+(?:\\.\\d+)?\\s*%\\s*(?:historical\\s+)?(?:cagr|annuali[sz]ed return)\\b/gi, "return target");
  if (
    !text.trim() ||
    text.length > 800 ||
    /\b(shari\w*|halal|bursa|s&p|nasdaq|large[- ]?cap|small[- ]?cap|index|etfs?|short|intraday|hourly|leverage|options?|rsi|macd|stop|dividends?|crypto|fractional|limit order|fees? free|risk parity|20\d\d)\b|[%$]/i.test(
      ruleText,
    )
  )
    throw new Invalid("Unsupported scope or rule. " + limits);
}
export function interpret(text: string, prior?: Plan) {
  guard(text);
  const t = text.toLowerCase().replace(/[-,.?!]/g, " ").trim().replace(/\s+/g, " ");
  const annual = t.match(/^(?:test |run |try )?(?:previous calendar year winner|previous year winner|annual winner)(?: top (\d+))?(?: annually)?$/);
  if (annual) return validate({ signal: "annual_winner", lookback: 252, positions: annual[1] ? +annual[1] : 1, interval: 252 });
  const signals = t.match(/\b(momentum|trend|reversal)\b/g);
  const look = t.match(/\b(\d+)\s*(?:day|session|bar)s?\b/);
  const size = t.match(/\b(?:top |hold )?(\d+)\s*(?:stocks?|positions?|names?)\b|\btop (\d+)\b/);
  const cadence = t.match(/\b(weekly|monthly|quarterly|low turnover|reduce turnover|less turnover)\b/g);
  const rest = t
    .replace(/\b\d+\s*(?:day|session|bar|stock|position|name)s?\b|\btop \d+\b/g, "")
    .replace(
      /\b(test|a|an|the|use|try|research|strategy|for|with|of|in|and|to|at|on|please|run|change|it|instead|momentum|trend|reversal|weekly|monthly|quarterly|low|reduce|less|turnover|review|rebalance|rebalancing|lookback|hold|top|daily|data|us|basket|fixed|moomoo|costs|only|up|max|maximum|positions|stocks|days)\b/g,
      "",
    )
    .trim();
  if (
    rest ||
    (!signals && !prior) ||
    (!signals && !look && !size && !cadence) ||
    (signals?.length ?? 0) > 1 ||
    (cadence?.length ?? 0) > 1 ||
    (t.match(/\d+/g)?.length ?? 0) !== Number(!!look) + Number(!!size)
  )
    throw new Invalid(
      "Rules mode accepts one signal, lookback, position count and cadence. Try “63-day momentum, top 3, monthly” or “previous year winner top 1”.",
    );
  return validate({
    signal: signals?.[0] ?? prior?.signal,
    lookback: look ? +look[1] : (prior?.lookback ?? 63),
    positions: size ? +(size[1] || size[2]) : (prior?.positions ?? 3),
    interval: cadence
      ? cadence[0] === "monthly"
        ? 21
        : cadence[0] === "weekly"
          ? 5
          : 63
      : (prior?.interval ?? 21),
  });
}
export function specification(input: Plan) {
  const p = validate(input);
  const annual = p.signal === "annual_winner";
  const [indicator, hypothesis] = {
    annual_winner: ["Previous calendar-year close / preceding year-end close − 1", "Prior calendar-year leaders may persist."],
    momentum: ["close / lagged close − 1", "Positive trailing returns may persist."],
    trend: [
      "close / trailing mean including today − 1",
      "Prices above their moving average may keep rising.",
    ],
    reversal: ["1 − close / lagged close", "Recent losses may reverse."],
  }[p.signal];
  return {
    schema: 1,
    version: 1,
    name: annual ? "Previous-year winner · Top " + p.positions : p.lookback + "d " + p.signal + " · " + p.positions + " × " + p.interval + "d",
    hypothesis,
    description: annual ? "Rank the completed calendar year at year-end and hold the leaders for the following year." : "Rank positive scores and hold winners until the next review.",
    market: "US NMS",
    currency: "USD",
    universe: dataset,
    membership: scope,
    required: ["open", "high", "low", "close", "volume", "SPX"],
    direction: "long",
    frequency: "daily",
    indicator,
    ...p,
    entry: annual ? "Top prior-year price returns, even if negative; ticker breaks ties." : "Top positive scores, descending, ticker breaks ties.",
    exit: "Outside selection at review.",
    allocation: annual ? "New lots target 1/N of prior closing equity, sized at opening execution subject to available cash and fees; retained lots unchanged." : "New lots target 1/N of closing equity, retained lots unchanged. Cash earns zero.",
    execution: "Next session open, market, whole shares",
    risk: "No borrowing. Cap orders at 0.1% of prior volume.",
    capital: 10000,
    benchmark: "S&P 500 price index (SPX)",
  };
}
export type Spec = ReturnType<typeof specification>;
export type Status = "queued" | "running" | "completed" | "failed" | "cancelled" | "paused";
export type Metrics = {
  cagr: number;
  mdd: number;
  sharpe: number | null;
  count: number;
  win: number | null;
  factor: number | null;
};
export type Inbox = { id: string; session: string; prompt: string; publishIfQualified?: boolean };
export type Job = {
  validation?: { sharpe: number | null; cagr: number; n: number; from: string; to: string };
  validation_trades?: number;
  id: string;
  session: string;
  prompt: string;
  provider: string;
  status: Status;
  created: string;
  finished: string | null;
  events: string[];
  step: number;
  plan: Plan;
  metrics: Metrics | null;
  review: string | null;
};
export function pct(x: number | null) {
  return x == null ? "—" : (x * 100).toFixed(2) + "%";
}
export function num(x: number | null) {
  return x == null ? "—" : x.toFixed(2);
}
