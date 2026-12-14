import {stats} from './focus-math';
export type PricePoint = {date:string;value:number};
export type DailyReturn = PricePoint & {start:string};
/** Pair prices before returns: both Sharpe windows cover identical intervals. */
export function pairedSharpe(a:PricePoint[],b:PricePoint[],rates:PricePoint[],window=252){
 const other=new Map(b.filter(p=>Number.isFinite(p.value)&&p.value>0).map(p=>[p.date,p.value]));
 const first=a.filter(p=>Number.isFinite(p.value)&&p.value>0&&other.has(p.date));
 const second=first.map(p=>({date:p.date,value:other.get(p.date)!}));
 return {first:rollingSharpe(dailyReturns(first),rates,window),second:rollingSharpe(dailyReturns(second),rates,window)};
}
export function returnHistogram(sample:number[],count=24){
 const values=sample.filter(Number.isFinite).sort((a,b)=>a-b);
 if(!values.length)return null;
 const min=Math.min(values[0],0),max=Math.max(values.at(-1)!,0),width=(max-min||1)/count;
 const bins=Array.from({length:count},()=>0);
 for(const value of values)bins[Math.min(count-1,Math.floor((value-min)/width))]++;
 const quantile=(q:number)=>{const i=(values.length-1)*q,lo=Math.floor(i);return values[lo]+(values[Math.ceil(i)]-values[lo])*(i-lo);};
 return {bins,min,max:min+width*count,n:values.length,mean:values.reduce((a,b)=>a+b,0)/values.length,median:quantile(.5),p10:quantile(.1),p90:quantile(.9)};
}
export function correlationColor(value:number|null){
 if(value===null)return 'transparent';
 const target=value<0?[174,64,57]:[36,119,212],neutral=[13,23,33],weight=Math.min(1,Math.abs(value));
 return `rgb(${neutral.map((v,i)=>Math.round(v+(target[i]-v)*weight)).join(',')})`;
}
const day=(date:string)=>Date.parse(date+'T00:00:00Z')/86400000;
export function dailyReturns(prices:PricePoint[]):DailyReturn[]{
 return prices.flatMap((p,i)=>{const previous=prices[i-1];return previous&&p.date>previous.date&&Number.isFinite(p.value)&&Number.isFinite(previous.value)&&p.value>0&&previous.value>0?[{date:p.date,start:previous.date,value:p.value/previous.value-1}]:[]});
}
export function moments(values:number[]){
 if(!values.length||values.some(v=>!Number.isFinite(v)))return null;
 const summary=stats(values);
 return {mean:summary.mean!,sd:summary.std};
}
export function rollingVolatility(returns:DailyReturn[],window:number):PricePoint[]{
 return returns.flatMap((p,i)=>{if(i+1<window)return [];const m=moments(returns.slice(i-window+1,i+1).map(r=>r.value));return m?.sd==null?[]:[{date:p.date,value:m.sd*Math.sqrt(252)*100}];});
}
/** FEDFUNDS monthly observation becomes usable at the following month end,
 * matching the existing pipeline's simplified monthly release lag. */
export function availableFedFunds(rows:PricePoint[]):PricePoint[]{
 return rows.filter(r=>Number.isFinite(r.value)&&r.value>=0).map(r=>{const d=new Date(r.date+'T00:00:00Z');return {date:new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+2,0)).toISOString().slice(0,10),value:r.value}}).sort((a,b)=>a.date.localeCompare(b.date));
}
export function rollingSharpe(returns:DailyReturn[],rates:PricePoint[],window=252):PricePoint[]{
 const excess=returns.map(r=>{const rate=rates.findLast(p=>p.date<=r.start);if(!rate||day(r.start)-day(rate.date)>62)return null;return r.value-(rate.value/100)*(day(r.date)-day(r.start))/360;});
 return returns.flatMap((r,i)=>{if(i+1<window)return [];const values=excess.slice(i-window+1,i+1);if(values.some(v=>v===null))return [];const m=moments(values as number[]);return !m?.sd||m.sd<1e-12?[]:[{date:r.date,value:m.mean/m.sd*Math.sqrt(252)}];});
}
export function alignedReturnMatrix(series:Record<string,PricePoint[]>,from:string,to:string){
 const names=Object.keys(series),maps=names.map(n=>new Map(series[n].filter(p=>Number.isFinite(p.value)&&p.value>0).map(p=>[p.date,p.value])));
 const dates=names.length?[...maps[0].keys()].filter(d=>d<=to&&maps.every(m=>m.has(d))).sort():[];
 // Align prices first so every return covers precisely the same start/end dates.
 const rows=dates.slice(1).flatMap((date,i)=>date<from?[]:[maps.map(m=>m.get(date)!/m.get(dates[i])!-1)]).slice(-252);
 const matrix=names.map((_,i)=>names.map((_,j)=>{const a=rows.map(r=>r[i]),b=rows.map(r=>r[j]),ma=moments(a),mb=moments(b);if(rows.length<2||!ma?.sd||!mb?.sd)return null;const covariance=a.reduce((sum,v,k)=>sum+(v-ma.mean)*(b[k]-mb.mean),0)/(rows.length-1);return Math.max(-1,Math.min(1,covariance/(ma.sd*mb.sd)));}));
 return {names,matrix,n:rows.length};
}
