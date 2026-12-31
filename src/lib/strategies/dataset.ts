import type { Bar } from "./engine.ts";
import { dataset } from "./spec.ts";
import { db } from "./store.ts";

// The importer rejects revisions under the same dataset ID.
let bars: Promise<Bar[]> | undefined;

export function frozenBars(): Promise<Bar[]> {
  bars ??= db(15000)`select bars from strategy.datasets where id=${dataset}`.then(([row]) => {
    if (!Array.isArray(row?.bars) || !row.bars.length) throw Error("Historical dataset unavailable");
    return row.bars as Bar[];
  }).catch(error => {
    bars = undefined;
    throw error;
  });
  return bars;
}
