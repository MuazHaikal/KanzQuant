import 'server-only';
import {neon} from '@neondatabase/serverless';
import {latestDataUpdate} from './data-update';
import {getMarketWindow} from './market-data';
import {availableFedFunds} from './overview-analytics';

export async function getOverviewAnalyticsData(){
 const sql=neon(process.env.DATABASE_URL!,{fetchOptions:{signal:AbortSignal.timeout(15000)}});
 const [gold,bonds,ndx,oil,dollar,rates,contextRows]=await Promise.all([getMarketWindow('GLD'),getMarketWindow('IEF'),getMarketWindow('NDX'),getMarketWindow('USO'),getMarketWindow('UUP'),sql`SELECT o.observed_at::text AS date,o.value,o.ingested_at::text FROM observations o JOIN series s ON s.id=o.series_id WHERE s.external_id='FEDFUNDS' ORDER BY o.observed_at`,sql`SELECT s.external_id,x.date,x.value,x.ingested_at FROM series s CROSS JOIN LATERAL (SELECT o.observed_at::text AS date,o.value,o.ingested_at::text FROM observations o WHERE o.series_id=s.id AND o.value IS NOT NULL ORDER BY o.observed_at DESC LIMIT 2) x WHERE s.external_id IN ('DGS10','VIXCLS') ORDER BY s.external_id,x.date DESC`]);
 const context=contextRows.map(r=>({series:String(r.external_id),date:String(r.date).slice(0,10),value:Number(r.value)}));
 return {gold,bonds,ndx,oil,dollar,context,updatedAt:latestDataUpdate([gold.updatedAt,bonds.updatedAt,ndx.updatedAt,oil.updatedAt,dollar.updatedAt,...rates.map(r=>r.ingested_at),...contextRows.map(r=>r.ingested_at)]),rates:availableFedFunds(rates.map(r=>({date:String(r.date).slice(0,10),value:Number(r.value)})))};
}
