// Public performance uses monthly aggregate values only, rebased to a hypothetical USD 10,000.
export type PublicObservation = { date: string; net: number; benchmark: number };
export type PublicPerformanceInput = { points: PublicObservation[]; startCosts: number; endCosts: number };
export function publicPerformance(input: PublicPerformanceInput | null, start: string, end: string) {
  if (!input || !Array.isArray(input.points)) return null;
  const points = input.points;
  if (points.length !== 37 || points[0].date !== start || points.at(-1)?.date !== end ||
      points.some((p,i)=>!/^\d{4}-\d{2}-\d{2}$/.test(p.date) || !Number.isFinite(p.net) || p.net<=0 ||
        !Number.isFinite(p.benchmark) || p.benchmark<=0 || (i>0 && (Number(p.date.slice(0,4))*12+Number(p.date.slice(5,7))) !== (Number(points[i-1].date.slice(0,4))*12+Number(points[i-1].date.slice(5,7)))+1)) ||
      !Number.isFinite(input.startCosts) || !Number.isFinite(input.endCosts) || input.endCosts < input.startCosts-0.000001) return null;
  const base=points[0], last=points.at(-1)!;
  const money=(n:number)=>Math.round(n*100)/100;
  const curve=points.map(p=>({date:p.date,net:money(p.net/base.net*10000),benchmark:money(p.benchmark/base.benchmark*10000)}));
  const annual=[] as {year:string;net:number;benchmark:number}[];
  let previous=base;
  for (let i=1;i<points.length;i++) {
    const p=points[i];
    if (i===points.length-1 || p.date.slice(0,4)!==points[i+1].date.slice(0,4)) {
      annual.push({year:p.date.slice(0,4),net:p.net/previous.net-1,benchmark:p.benchmark/previous.benchmark-1});
      previous=p;
    }
  }
  return {curve,annual,totalReturn:last.net/base.net-1,costs:money(Math.max(0,input.endCosts-input.startCosts)/base.net*10000)};
}
