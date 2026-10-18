import {quantile,stats} from './focus-math';

/** Rendering bounds only. Never remove observations or change research features. */
export function discoveryDistribution(values:number[],central=true){
 const clean=values.filter(Number.isFinite);
 if(!clean.length)return null;
 const min=central?quantile(clean,.01)!:Math.min(...clean),max=central?quantile(clean,.99)!:Math.max(...clean);
 const lo=Math.min(min,0),hi=Math.max(max,0),extent=hi-lo||1,inner=32;
 const bins=Array.from({length:inner+(central?2:0)},()=>0);
 for(const v of clean){const i=central&&v<lo?0:central&&v>hi?bins.length-1:Math.min(inner-1,Math.max(0,Math.floor((v-lo)/extent*inner)))+(central?1:0);bins[i]++;}
 return {bins,lo,hi:lo+extent,central,n:clean.length,summary:stats(clean),lowerTail:central?bins[0]:0,upperTail:central?bins.at(-1)!:0};
}
export type DiscoveryPoint={symbol:string;x:number;y:number};
export function discoveryScatter(points:DiscoveryPoint[],central=true){
 const clean=points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
 if(!clean.length)return null;
 const xs=clean.map(p=>p.x),ys=clean.map(p=>p.y),xmin=Math.min(...xs,0),xmax=Math.max(...xs,0);
 const low=Math.min(central?quantile(ys,.01)!:Math.min(...ys),0),high=Math.max(central?quantile(ys,.99)!:Math.max(...ys),0);
 const pad=(high-low||1)*.06;
 return {points:clean,xmin:xmin===xmax?xmin-1:xmin,xmax,ymin:low-pad,ymax:high+pad,medianX:quantile(xs,.5)!,central,below:clean.filter(p=>p.y<low-pad).length,above:clean.filter(p=>p.y>high+pad).length};
}
