import "server-only";
import { latestDataUpdate } from "./data-update";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { neon } from "@neondatabase/serverless";
import { getResearchSnapshot, type Point } from "./research-data";
import { assets } from "./market-math";

export const getFocusSnapshot = cache(async()=>{
 if(process.env.KANZQUANT_DATA_MODE!=="database")throw new Error("Focus Mode requires real database research.");
 const snapshot=await getResearchSnapshot();
 if(!snapshot.state_vectors?.length)throw new Error("Persisted state vectors unavailable. Run npm run research.");
 return snapshot;
});

const readFocusContext = unstable_cache(async(asOf:string,symbols:string[])=>{
 const sql=neon(process.env.DATABASE_URL!);
 const rows=await sql`SELECT a.symbol, to_char(date_trunc('month',m.observed_at)+interval '1 month - 1 day','YYYY-MM-DD') AS date,
 (array_agg(m.adjusted_close ORDER BY m.observed_at DESC))[1] AS value, max(m.ingested_at)::text AS updated_at
 FROM market_observations m JOIN assets a ON a.id=m.asset_id
 WHERE a.symbol = ANY(${symbols}::text[]) AND m.observed_at <= ${asOf}::date
 GROUP BY a.symbol,date_trunc('month',m.observed_at) ORDER BY date`;
 const prices:Record<string,Point[]>={}, priceUpdates:Record<string,string|null>={};
 for(const row of rows){
  const symbol=String(row.symbol);
  (prices[symbol]??=[]).push({date:String(row.date),value:Number(row.value)});
  priceUpdates[symbol]=latestDataUpdate([priceUpdates[symbol],row.updated_at]);
 }
 const sourceRows=await sql`SELECT DISTINCT ON (s.external_id) s.external_id,s.unit,o.value,o.observed_at::text,o.ingested_at::text
 FROM observations o JOIN series s ON s.id=o.series_id
 WHERE (date_trunc('month',o.observed_at)+interval '1 month - 1 day'
 + CASE s.frequency WHEN 'Monthly' THEN interval '1 month' WHEN 'Quarterly' THEN interval '3 month' ELSE interval '0 month' END)::date <= ${asOf}::date
 ORDER BY s.external_id,o.observed_at DESC`;
 const sources:Record<string,{value:number;date:string;unit:string;updatedAt?:string|null}>={};
 for(const r of sourceRows)sources[String(r.external_id)]={value:Number(r.value),date:String(r.observed_at).slice(0,10),unit:String(r.unit??""),updatedAt:r.ingested_at};
 for(const [symbol,points] of Object.entries(prices)){const latest=points.at(-1);if(latest)sources[symbol]={value:latest.value,date:latest.date,unit:"monthly adjusted price",updatedAt:priceUpdates[symbol]};}
 return {prices,sources,priceUpdates};
}, ["public-focus-context-v1"], {revalidate:900});

export const getFocusData = cache(async()=>{
 const snapshot=await getFocusSnapshot();
 const symbols=[...new Set([...assets,...snapshot.features.map(feature=>feature.source)])].sort();
 return {snapshot,...await readFocusContext(snapshot.as_of,symbols)};
});
