import "server-only";
import { latestDataUpdate } from "./data-update";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { neon } from "@neondatabase/serverless";
import { assets, type Asset, type Bar, type MarketWindow, validBar } from "./market-math";
async function readMarketWindow(asset: Asset, startOfYear?: string, to?: string): Promise<MarketWindow> {
  const sql = neon(process.env.DATABASE_URL!, { fetchOptions: { signal: AbortSignal.timeout(15000) } });
  const [bounds] = await sql`SELECT min(m.observed_at)::text AS first, max(m.observed_at)::text AS latest
    FROM market_observations m JOIN assets a ON a.id=m.asset_id WHERE a.symbol=${asset}`;
  if (!bounds?.latest) throw new Error("No persisted market history.");
  const latest = String(bounds.latest), first = String(bounds.first);
  // Start at a calendar year boundary: all offered aggregates need complete leading periods.
  const start = startOfYear ?? (Number(latest.slice(0, 4)) - 3) + "-01-01";
  const end = to ?? latest;
  const rows = await sql`SELECT m.observed_at::text AS date,m.open,m.high,m.low,m.close,m.adjusted_close,m.volume,m.ingested_at::text
    FROM market_observations m JOIN assets a ON a.id=m.asset_id
    WHERE a.symbol=${asset} AND m.observed_at>=${start}::date AND m.observed_at<=${end}::date ORDER BY m.observed_at`;
  const persisted = rows.map(r => ({ updatedAt: r.ingested_at as string | null, bar: { date: String(r.date), open: r.open === null ? NaN : Number(r.open), high: r.high === null ? NaN : Number(r.high), low: r.low === null ? NaN : Number(r.low), close: r.close === null ? NaN : Number(r.close), adjustedClose:r.adjusted_close==null?null:Number(r.adjusted_close), volume: r.volume === null ? null : Number(r.volume) } })).filter(row => validBar(row.bar));
  const bars: Bar[] = persisted.map(row => row.bar);
  return { asset, bars, first, latest, from: start, to: end, updatedAt: latestDataUpdate(persisted.map(row => row.updatedAt)) };
}

const readCachedWindow = unstable_cache(readMarketWindow, ["public-market-window-v1"], { revalidate: 900 });

export const getMarketWindow = cache(async (asset: Asset = "SPX", from?: string, to?: string): Promise<MarketWindow> => {
  if (process.env.KANZQUANT_DATA_MODE !== "database" || !process.env.DATABASE_URL) throw new Error("Real database market data required.");
  if (!assets.includes(asset)) throw new Error("Unknown market asset.");
  const startOfYear = from ? from.slice(0, 4) + "-01-01" : undefined;
  // Share the common latest windows. Dated requests keep their exact cutoff
  // without creating a persistent entry for every possible pair of dates.
  const today = new Date().toISOString().slice(0, 10);
  const firstCachedYear = Number(today.slice(0, 4)) - 30;
  const recentStart = !startOfYear || (Number(startOfYear.slice(0, 4)) >= firstCachedYear && startOfYear <= today);
  return (!to || to === today) && recentStart
    ? readCachedWindow(asset, startOfYear, to)
    : readMarketWindow(asset, startOfYear, to);
});
