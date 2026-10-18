import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
function load(file,deps={}){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2023,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,Math,Number,Date,Map,require:name=>deps[name]??require(name)});return exports;}
const focus=load('src/lib/focus-math.ts'),math=load('src/lib/discovery-chart-math.ts',{'./focus-math':focus});
for(const sample of [[],[0],[5,5,5],[-5,-5],[-3,0,2,4,NaN,Infinity],Array.from({length:500},(_,i)=>i-250).concat(1037)]){
 const original=JSON.stringify(sample);
 for(const central of [false,true]){const h=math.discoveryDistribution(sample,central);if(!sample.filter(Number.isFinite).length){assert.equal(h,null);continue;}assert.equal(h.n,sample.filter(Number.isFinite).length);assert.equal(h.bins.reduce((a,b)=>a+b,0),h.n);assert(h.hi>h.lo);assert.equal(h.summary.median,focus.quantile(sample,.5));assert.equal(h.summary.std,focus.stats(sample).std);assert(h.bins.every(v=>Number.isInteger(v)&&v>=0));}
 assert.equal(JSON.stringify(sample),original,'Never mutate stored features');
}
const sample=Array.from({length:500},(_,i)=>({symbol:`S${i}`,x:-i/5,y:i/10-25})).concat([{symbol:'OUTLIER',x:-20,y:258},{symbol:'INVALID',x:NaN,y:0}]);
const central=math.discoveryScatter(sample),full=math.discoveryScatter(sample,false);
assert.equal(central.points.length,501);assert.equal(full.points.length,501);assert(central.above>0);assert.equal(full.above+full.below,0);assert(full.ymax>258);assert(central.ymax<100);assert(full.xmax===central.xmax&&full.xmin===central.xmin);assert.equal(central.medianX,full.medianX);assert.equal(math.discoveryScatter([]),null);assert.equal(math.discoveryScatter([{symbol:'MISSING',x:Infinity,y:0}]),null);
for(const p of [{symbol:'ZERO',x:0,y:0},{symbol:'UP',x:0,y:10},{symbol:'DOWN',x:-20,y:-10}]){const plot=math.discoveryScatter([p]);assert(plot.xmax>plot.xmin);assert(plot.ymax>plot.ymin);assert.equal(plot.points[0].y,p.y);}
const charts=load('src/components/discovery-charts.tsx',{'@/lib/discovery-chart-math':math});
for(const [name,props] of [['DiscoveryDistribution',{values:sample.map(p=>p.y)}],['DiscoveryDistribution',{values:[]}],['DiscoveryDistribution',{values:[0]}],['DiscoveryScatter',{points:sample}],['DiscoveryScatter',{points:[]}],['DiscoveryScatter',{points:[{symbol:'ONE',x:0,y:0}]}]]){const html=renderToStaticMarkup(React.createElement(charts[name],props));assert(!/NaN|Infinity|undefined/.test(html));if(html.includes('<svg'))assert(html.includes('role="img"'));}
const html=renderToStaticMarkup(React.createElement(charts.DiscoveryScatter,{points:sample}));assert.equal((html.match(/class="discovery-dot/g)||[]).length+(html.match(/class="discovery-edge/g)||[]).length,501);assert(html.includes('258%'));assert(html.includes('off-scale edge marker'));
console.log('Discovery charts: finite samples, conserved bin/point counts, unchanged full-sample median/SD, explicit central tails, full-range outliers, zero/single/constant/empty cases, immutable inputs and accessible SSR passed.');
