'use client';
import {useEffect,useRef,useState} from 'react';
import {discoveryDistribution,discoveryScatter,type DiscoveryPoint} from '@/lib/discovery-chart-math';
const format=(v:number)=>`${Number(v.toFixed(1))}%`;
function usePlotWidth(){
 const ref=useRef<HTMLDivElement>(null),[width,setWidth]=useState(400);
 useEffect(()=>{const node=ref.current;if(!node)return;const observer=new ResizeObserver(([entry])=>setWidth(Math.max(240,Math.round(entry.contentRect.width))));observer.observe(node);return()=>observer.disconnect();},[]);
 return {ref,width};
}
export function DiscoveryDistribution({values}:{values:number[]}){
 const [central,setCentral]=useState(true),{ref,width}=usePlotWidth(),h=discoveryDistribution(values,central);
 if(!h)return <div className="empty-state" ref={ref}>Momentum unavailable · N=0</div>;
 const left=39,right=width-12,top=20,bottom=152,binWidth=(right-left)/h.bins.length,peak=Math.max(...h.bins)/h.n*100;
 const x=(v:number)=>left+(central?binWidth:0)+(v-h.lo)/(h.hi-h.lo)*(right-left-(central?2*binWidth:0)),y=(v:number)=>bottom-v/(peak*1.12)*(bottom-top);
 const ticks=[h.lo,h.lo+(h.hi-h.lo)*.25,h.lo+(h.hi-h.lo)*.5,h.lo+(h.hi-h.lo)*.75,h.hi];
 if(h.lo<0&&h.hi>0&&x(0)-x(h.lo)>25&&x(h.hi)-x(0)>25){const nearest=ticks.slice(1,-1).reduce((a,b)=>Math.abs(a)<Math.abs(b)?a:b);ticks[ticks.indexOf(nearest)]=0;}
 return <div className="discovery-plot discovery-distribution" ref={ref} data-sample-n={h.n} data-binned-n={h.bins.reduce((a,b)=>a+b,0)}>
 <div className="discovery-plot-meta"><span>Median <b>{format(h.summary.median!)}</b> · σ <b>{h.summary.std===null?'N/A':format(h.summary.std)}</b></span><button type="button" aria-label="Toggle momentum distribution full range" aria-pressed={!central} onClick={()=>setCentral(v=>!v)}>{central?'Full range ↗':'Central 98% ↗'}</button></div>
 <svg viewBox={`0 0 ${width} 194`} role="img" aria-label={`Cross-sectional 12–1 momentum distribution; ${h.n} stocks; ${central?'P1 to P99 with all tails in end bins':'full range'}`}>
 {[0,.5,1].map(t=><g key={t}><line className="discovery-grid" x1={left} x2={right} y1={y(peak*t)} y2={y(peak*t)}/><text className="discovery-tick" x={left-7} y={y(peak*t)+3} textAnchor="end">{Number((peak*t).toFixed(1))}%</text></g>)}
 {ticks.map((value,i)=><g key={i}><line className="discovery-grid" x1={x(value)} x2={x(value)} y1={top} y2={bottom}/><text className="discovery-tick" x={x(value)} y={bottom+17} textAnchor="middle">{Number(value.toFixed(0))}</text></g>)}
 {h.bins.map((n,i)=><rect className={central&&(i===0||i===h.bins.length-1)?'discovery-bin tail':'discovery-bin'} key={i} x={left+i*binWidth+.7} y={y(n/h.n*100)} width={Math.max(.5,binWidth-1.4)} height={bottom-y(n/h.n*100)}><title>{`${n} stocks · ${central&&i===0?'below '+format(h.lo):central&&i===h.bins.length-1?'above '+format(h.hi):'momentum bin'}`}</title></rect>)}
 <line className="discovery-reference" x1={x(h.summary.median!)} x2={x(h.summary.median!)} y1={top-5} y2={bottom}/>
 <text className="discovery-axis-title" x={(left+right)/2} y="190" textAnchor="middle">12–1 momentum (%)</text></svg>
 <div className="discovery-plot-foot"><span>{central?'P1–P99 · tails in end bins':'Full observed range'}</span><span>{central?`${h.lowerTail} lower · ${h.upperTail} upper · `:''}N={h.n}</span></div></div>;
}
export function DiscoveryScatter({points}:{points:DiscoveryPoint[]}){
 const [central,setCentral]=useState(true),{ref,width}=usePlotWidth(),plot=discoveryScatter(points,central);
 if(!plot)return <div className="empty-state" ref={ref}>Drawdown / 3M return unavailable · N=0</div>;
 const left=45,right=width-13,top=22,bottom=152,x=(v:number)=>left+(plot.xmax-v)/(plot.xmax-plot.xmin)*(right-left),y=(v:number)=>bottom-(v-plot.ymin)/(plot.ymax-plot.ymin)*(bottom-top);
 return <div className="discovery-plot discovery-scatter-plot" ref={ref} data-point-n={plot.points.length}>
 <div className="discovery-plot-meta"><span>● Stocks <span className="discovery-muted">┆ Median drawdown</span></span><button type="button" aria-label="Toggle scatter full return range" aria-pressed={!central} onClick={()=>setCentral(v=>!v)}>{central?'Full range ↗':'Central 98% ↗'}</button></div>
 <svg className="discovery-scatter" viewBox={`0 0 ${width} 194`} role="img" aria-label={`Drawdown versus three-month return, ${plot.points.length} stocks; ${central?'P1 to P99 return view; off-scale values marked at edges':'full return range'}; deeper drawdowns to the right`}>
 {[0,.25,.5,.75,1].map(t=>{const value=plot.ymin+t*(plot.ymax-plot.ymin);return <g key={t}><line className="discovery-grid" x1={left} x2={right} y1={y(value)} y2={y(value)}/><text className="discovery-tick" x={left-7} y={y(value)+3} textAnchor="end">{Number(value.toFixed(0))}%</text></g>;})}
 {[0,.25,.5,.75,1].map(t=>{const value=plot.xmax-t*(plot.xmax-plot.xmin);return <g key={t}><line className="discovery-grid" x1={x(value)} x2={x(value)} y1={top} y2={bottom}/><text className="discovery-tick" x={x(value)} y={bottom+17} textAnchor="middle">{Number(value.toFixed(0))}</text></g>;})}
 <line className="discovery-zero" x1={left} x2={right} y1={y(0)} y2={y(0)}/><line className="discovery-reference" x1={x(plot.medianX)} x2={x(plot.medianX)} y1={top} y2={bottom}/>
 {y(0)-top>22?<text className="discovery-quadrant" x={right-3} y={top+11} textAnchor="end">POSITIVE 3M</text>:null}{bottom-y(0)>22?<text className="discovery-quadrant" x={right-3} y={bottom-6} textAnchor="end">NEGATIVE 3M</text>:null}
 {plot.points.map(p=>{const outside=p.y>plot.ymax||p.y<plot.ymin,cx=x(p.x),cy=y(Math.min(plot.ymax,Math.max(plot.ymin,p.y))),title=`${p.symbol} · drawdown ${format(p.x)} · 3M return ${format(p.y)}${outside?' · off-scale edge marker':''}`;return outside?<path className="discovery-edge" key={p.symbol} d={p.y>plot.ymax?`M${cx},${cy}l-3,5h6Z`:`M${cx},${cy}l-3,-5h6Z`}><title>{title}</title></path>:<circle className={p.y<0?'discovery-dot negative':'discovery-dot'} key={p.symbol} cx={cx} cy={cy} r="2.6"><title>{title}</title></circle>;})}
 <text className="discovery-axis-title" transform={`translate(11 ${(top+bottom)/2}) rotate(-90)`} textAnchor="middle">3M return (%)</text><text className="discovery-axis-title" x={(left+right)/2} y="190" textAnchor="middle">Drawdown (%) · deeper →</text></svg>
 <div className="discovery-plot-foot"><span>{central?'P1–P99 return view':'Full observed returns'}</span><span>{plot.below+plot.above} edge markers · N={plot.points.length}</span></div></div>;
}
