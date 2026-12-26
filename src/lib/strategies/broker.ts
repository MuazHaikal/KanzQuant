// No provider transport or credentials. A future adapter must supply authoritative state.
// Only a deterministic strategy scheduler may call this boundary.
export type Account = { cash: number; positions: Record<string, number> };
export type Intent = {
  id: string;
  symbol: string;
  qty: number;
  side: "buy" | "sell";
  estimatedDebit: number;
};
export type Gate = {
  authorized: boolean;
  activated: boolean;
  halted: boolean;
  marketOpen: boolean;
  maxQty: number;
  maxPositions: number;
  symbols: string[];
};
export interface BrokerAdapter {
  mode: "paper";
  snapshot(): Promise<Account>;
  // Must atomically reserve id before dispatch and persist execution events for reconciliation.
  reserveOnce(intent: Intent): Promise<boolean>;
  haltAndNotify(reason: string): Promise<void>;
}
export function checkPaperIntent(order: Intent, gate: Gate, expected: Account, actual: Account) {
  if (
    !gate.authorized ||
    !gate.activated ||
    gate.halted ||
    !gate.marketOpen ||
    !order.id ||
    !gate.symbols.includes(order.symbol)
  )
    throw Error("Execution disabled");
  if (
    !Number.isSafeInteger(order.qty) ||
    order.qty <= 0 ||
    !(order.qty <= gate.maxQty) ||
    !["buy", "sell"].includes(order.side)
  )
    throw Error("Invalid order");
  if (
    !Number.isFinite(actual.cash) ||
    actual.cash !== expected.cash ||
    [...new Set([...Object.keys(actual.positions), ...Object.keys(expected.positions)])].some(
      (s) => !Number.isSafeInteger(actual.positions[s]) || actual.positions[s] !== expected.positions[s],
    )
  )
    throw Error("Account mismatch");
  if (order.side === "sell" && !(actual.positions[order.symbol] >= order.qty))
    throw Error("Insufficient shares");
  if (
    order.side === "buy" &&
    (!(order.estimatedDebit > 0 && order.estimatedDebit <= actual.cash) ||
      (!actual.positions[order.symbol] &&
        Object.values(actual.positions).filter((x) => x > 0).length >= gate.maxPositions))
  )
    throw Error("Exposure limit");
}
