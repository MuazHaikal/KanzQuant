import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { symbols, dataset } from "../src/lib/strategies/spec.ts";
const sql = neon(process.env.DATABASE_URL);
const ddl = readFileSync("migrations/005_strategies.sql", "utf8")
  .split(";")
  .filter((x) => x.trim());
const rows =
  await sql`select observed_at::text as d, jsonb_object_agg(symbol,jsonb_build_array(open,high,low,close,volume)) as prices, max(ingested_at) as updated from market_observations join assets on assets.id=asset_id where symbol=any(${[...symbols, "SPX"]}::text[]) and provider='YAHOO_CHART' and observed_at between '2017-01-01' and '2024-12-31' group by observed_at order by observed_at`;
if (rows.length < 2000 || rows[0].d !== "2017-01-03" || rows.at(-1).d !== "2024-12-31")
  throw Error("Calendar coverage failed");
const bars = rows.map(({ d, prices }) => {
  if (
    !(prices.SPX?.[3] > 0) ||
    symbols.some((s) => {
      const [o, h, l, c, v] = prices[s] ?? [];
      return !(l > 0 && v > 0 && l <= Math.min(o, c) && h >= Math.max(o, c));
    })
  )
    throw Error("Missing or invalid bar on " + d);
  return { d, spx: prices.SPX[3], quotes: Object.fromEntries(symbols.map((s) => [s, prices[s]])) };
});
const encoded = JSON.stringify(bars),
  digest = createHash("sha256").update(encoded).digest("hex");
const updated = new Date(Math.max(...rows.map((row) => +new Date(row.updated))));
console.log(dataset, bars.length, digest, updated);
if (process.argv.includes("--apply")) {
  const results = await sql.transaction([
    ...ddl.map((q) => sql.query(q)),
    sql`insert into strategy.datasets(id,digest,bars,updated) values(${dataset},${digest},${encoded}::jsonb,${updated}) on conflict(id) do nothing`,
    sql`select digest from strategy.datasets where id=${dataset}`,
  ]);
  if (results.at(-1)[0].digest !== digest)
    throw Error("Frozen version differs. Bump the dataset version to import revisions.");
  console.log("Schema and snapshot verified");
}
