import type {MarketWindow} from '@/lib/market-math';
type Context={series:string;date:string;value:number};
const signed=(v:number)=>`${v>0?'+':''}${v.toFixed(2)}`;
export function OverviewContext({market,gold,context,state,asOf,strength}:{market:MarketWindow;gold:MarketWindow;context:Context[];state:string;asOf:string;strength:number}){
 const asset=(m:MarketWindow,label:string)=>{const current=m.bars.at(-1),previous=m.bars.at(-2);return {label,date:current?.date??'Unavailable',value:current?.close.toLocaleString(undefined,{maximumFractionDigits:2})??'—',move:current&&previous?`${signed((current.close/previous.close-1)*100)}%`:null,delta:current&&previous?current.close-previous.close:null};};
 const observation=(series:string,label:string,yieldSeries=false)=>{const [current,previous]=context.filter(p=>p.series===series),delta=current&&previous?current.value-previous.value:null;return {label,date:current?.date??'Unavailable',value:current?`${current.value.toFixed(2)}${yieldSeries?'%':''}`:'—',move:delta===null?null:yieldSeries?`${delta>0?'+':''}${Math.round(delta*100)} bp`:`${signed(delta)} pts`,delta};};
 const items=[asset(market,'S&P 500'),asset(gold,'Gold · GLD'),observation('DGS10','US 10Y',true),observation('VIXCLS','VIX')];
 return <section className="overview-context-strip" aria-label="Stored market context">{items.map(item=><div key={item.label} title="Change versus prior stored observation"><span>{item.label}</span><strong>{item.value}</strong><span className={item.delta===null?'':item.delta<0?'delta-down':'delta-up'}>{item.move??'—'}</span><time dateTime={item.date}>{item.date}</time></div>)}<div><span>Market State</span><strong>{state}</strong><span>{(strength*100).toFixed(0)}% strength</span><time dateTime={asOf}>{asOf}</time></div></section>;
}
