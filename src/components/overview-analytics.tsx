'use client';
import {useEffect,useState,useSyncExternalStore} from 'react';
import {monthsBack,rangeMonths,ranges,marketMetadata,type MarketRange,type MarketWindow} from '@/lib/market-math';
import {Panel,LineChart} from './ui';
import {dailyReturns,rollingVolatility,pairedSharpe,alignedReturnMatrix,returnHistogram,correlationColor,type PricePoint} from '@/lib/overview-analytics';
type Windows={market:MarketWindow;gold:MarketWindow;bonds:MarketWindow;ndx:MarketWindow;oil:MarketWindow;dollar:MarketWindow};
function prices(m:MarketWindow):PricePoint[]{return m.bars.map(p=>({date:p.date,value:marketMetadata[m.asset].returnBasis==='price'?p.close:p.adjustedClose??NaN}));}
function matched(a:PricePoint[],b:PricePoint[]){const other=new Map(b.map(p=>[p.date,p])),first=a.filter(p=>other.has(p.date));return {first,second:first.map(p=>other.get(p.date)!)};}
function ReturnDistribution({values,from,to}:{values:number[];from:string;to:string}){
 const h=returnHistogram(values);
 if(!h)return <p>Insufficient return history</p>;
 const x=(v:number)=>35+(v-h.min)/(h.max-h.min)*325,peak=Math.max(...h.bins);
 return <div className="overview-histogram" data-sample-n={h.n}><svg viewBox="0 0 380 145" role="img" aria-label={`SPX daily price-return histogram, ${from} to ${to}, ${h.n} observations`}>
 {[0,.5,1].map(f=><g key={f}><line className="chart-grid" x1="35" x2="360" y1={116-f*100} y2={116-f*100}/><text className="chart-label" x="2" y={119-f*100}>{(peak*f/h.n*100).toFixed(0)}%</text></g>)}
 {h.bins.map((n,i)=><rect key={i} x={35+i*325/h.bins.length+.6} y={116-n/peak*100} width={325/h.bins.length-1.2} height={n/peak*100}><title>{`${n} observations · ${(h.min+i*(h.max-h.min)/h.bins.length).toFixed(2)}% to ${(h.min+(i+1)*(h.max-h.min)/h.bins.length).toFixed(2)}%`}</title></rect>)}
 <line className="histogram-zero" x1={x(0)} x2={x(0)} y1="12" y2="116"/>
 {[h.min,0,h.max].map((v,i)=><text className="chart-label" key={i} x={x(v)} y="137" textAnchor={i===0?'start':i===2?'end':'middle'}>{v.toFixed(1)}%</text>)}
 </svg><div className="overview-distribution-stats"><span>Mean <b>{h.mean.toFixed(2)}%</b></span><span>Median <b>{h.median.toFixed(2)}%</b></span><span>P10 <b>{h.p10.toFixed(2)}%</b></span><span>P90 <b>{h.p90.toFixed(2)}%</b></span></div><small className="overview-sample-note">{from} — {to} · N={h.n}</small></div>;
}
export function OverviewAnalytics({market,gold,bonds,ndx,oil,dollar,rates}:Windows&{rates:PricePoint[]}){
 const range=useSyncExternalStore(callback=>{window.addEventListener('kanzquant-overview-range',callback);return()=>window.removeEventListener('kanzquant-overview-range',callback);},()=>{try{const value=JSON.parse(localStorage.getItem('kanzquant.overview-chart.v1')??'{}').range;return ranges.includes(value)?value as MarketRange:'1Y';}catch{return '1Y';}},()=>'1Y' as MarketRange);
 const [loaded,setLoaded]=useState<Windows>({market,gold,bonds,ndx,oil,dollar}),[status,setStatus]=useState('');
 const from=range==='MAX'?market.first:monthsBack(market.latest,rangeMonths(range));
 const needsHistory=Object.values(loaded).some(m=>from<m.from&&m.from>m.first);
 useEffect(()=>{if(!needsHistory)return;const controller=new AbortController();
 Promise.all([market,gold,bonds,ndx,oil,dollar].map(async m=>{const response=await fetch(`/api/market?asset=${m.asset}&from=${from}&to=${market.latest}`,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});if(!response.ok)throw new Error('Stored analytics history unavailable');return response.json() as Promise<MarketWindow>;})).then(([market,gold,bonds,ndx,oil,dollar])=>{setLoaded({market,gold,bonds,ndx,oil,dollar});setStatus('');}).catch(error=>{if(!controller.signal.aborted)setStatus(error instanceof Error?error.message:'Stored analytics history unavailable');});return()=>controller.abort();
 },[from,market,gold,bonds,ndx,oil,dollar,needsHistory]);
 if(needsHistory)return <div className="overview-analytics-loading" role="status">{status||'Loading stored market analytics…'}</div>;
 const returns=dailyReturns(prices(loaded.market)),visible=returns.filter(r=>r.date>=from&&r.date<=market.latest),values=visible.map(r=>r.value*100);
 const vol=matched(rollingVolatility(returns,20).filter(p=>p.date>=from),rollingVolatility(returns,60).filter(p=>p.date>=from));
 const paired=pairedSharpe(prices(loaded.market),prices(loaded.ndx),rates),sharpe=matched(paired.first.filter(p=>p.date>=from),paired.second.filter(p=>p.date>=from));
 const correlationFrom=from>monthsBack(market.latest,12)?from:monthsBack(market.latest,12);
 const correlation=alignedReturnMatrix({SPX:prices(loaded.market),NDX:prices(loaded.ndx),GLD:prices(loaded.gold),IEF:prices(loaded.bonds),USO:prices(loaded.oil),UUP:prices(loaded.dollar)},correlationFrom,market.latest);
 return <div className="composition-analytics overview-price-analytics">
 <Panel title="Rolling Volatility" meta="Annualized · 20D / 60D"><div className="overview-chart-key"><span>━ SPX 20D</span><span>━ SPX 60D</span><b>{vol.first.at(-1)?.value.toFixed(1)??'—'}%</b></div>{vol.first.length>1?<LineChart data={vol.first} secondary={vol.second} height={145} width={400} ySuffix="%" label="SPX annualized rolling return volatility, percent"/>:<p>Insufficient return history</p>}</Panel>
 <Panel title="Rolling Sharpe (252D)" meta="Lagged FEDFUNDS"><div className="overview-chart-key"><span>━ SPX {sharpe.first.at(-1)?.value.toFixed(2)??'—'}</span><span>━ NDX {sharpe.second.at(-1)?.value.toFixed(2)??'—'}</span></div>{sharpe.first.length>1?<LineChart data={sharpe.first} secondary={sharpe.second} height={145} width={400} label="SPX and NDX aligned 252-session annualized Sharpe using lagged FEDFUNDS cash proxy"/>:<p>Insufficient matched return and cash-rate history</p>}</Panel>
 <Panel title="Return Distribution" meta={`SPX · daily · ${range}`}><ReturnDistribution values={values} from={visible[0]?.date??from} to={visible.at(-1)?.date??market.latest}/></Panel>
 <Panel title="Correlation Matrix" meta={`N=${correlation.n} · daily`}><table className="overview-correlation"><caption>Pearson · common ≤1Y · ≤252 intervals</caption><thead><tr><th scope="col">Asset</th>{correlation.names.map(n=><th scope="col" key={n}>{n}</th>)}</tr></thead><tbody>{correlation.names.map((n,i)=><tr key={n}><th scope="row">{n}</th>{correlation.matrix[i].map((v,j)=><td key={j} style={{background:correlationColor(v)}}>{v===null?'—':v.toFixed(2)}</td>)}</tr>)}</tbody></table><small className="overview-correlation-note">Price indexes · adjusted funds · no fills</small></Panel>
 </div>;
}
