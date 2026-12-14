"use client";
import { PageHeader } from "./page-header";
import { latestDataUpdate } from "@/lib/data-update";
import Link from "next/link";
import {useMemo, useState} from "react";
import {Panel} from "./ui";
import {EvidenceStatus} from "./evidence-status";
import {ArrowUpRight,Database,Info} from "lucide-react";
import {filterStudies, numberText, pText, stateText, type EvidenceFilters, type EvidenceStudy} from "@/lib/evidence";

export function EvidenceLibrary({studies, initial = {}}: {studies: EvidenceStudy[]; initial?: Partial<EvidenceFilters>}) {
  const [filters, setFilters] = useState<EvidenceFilters>({query: "", theme: "", asset: "", horizon: "", state: "", minimum: "", ...initial});
  const [sort, setSort] = useState("adjustedP"), [ascending, setAscending] = useState(true);
  const rows = useMemo(() => filterStudies(studies, filters, sort, ascending), [studies, filters, sort, ascending]);
  const themes = [...new Set(studies.map(s => s.theme))].sort();
  const counts = themes.map(theme => ({theme, n: rows.filter(s => s.theme === theme).length})).sort((a, b) => b.n - a.n);
  function field(key: keyof EvidenceFilters, value: string) { setFilters(old => ({...old, [key]: value})); }
  function order(key: string) { setAscending(sort === key ? !ascending : ["p", "adjustedP", "title"].includes(key)); setSort(key); }
  return <div className="evidence-workspace">
    <PageHeader title="Evidence Library" updatedAt={latestDataUpdate(studies.map(study=>study.completedAt))}/>

    <section className="panel evidence-controls"><div className="evidence-intro"><span className="precomputed-badge"><Database size={13} aria-hidden="true"/>PRECOMPUTED RESEARCH</span><span>{studies.length} completed studies · read-only</span><small title="Adjusted p-value ascending, sample size descending, then existing robustness agreement. Missing adjustments follow.">Default order: adjusted p ↑ · sample n ↓</small></div>
      <div className="evidence-filters">
        <label>Universe<select value={filters.asset} onChange={e => field("asset", e.target.value)}><option value="">All stored assets</option>{[...new Set(studies.map(s => s.asset))].sort().map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Theme<select value={filters.theme} onChange={e => field("theme", e.target.value)}><option value="">All themes</option>{themes.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Horizon<select value={filters.horizon} onChange={e => field("horizon", e.target.value)}><option value="">All horizons</option>{[1,3,6,12].map(h => <option key={h} value={h}>{h}M</option>)}</select></label>
        <label>Significance<select value={filters.state} onChange={e => field("state", e.target.value)}><option value="">All results</option>{Object.entries(stateText).map(([v,t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label>Sample size<select value={filters.minimum} onChange={e => field("minimum", e.target.value)}><option value="">All samples</option>{[10,30,50,100].map(n => <option key={n} value={n}>n ≥ {n}</option>)}</select></label>
        <label className="evidence-search">Search studies<input type="search" value={filters.query} onChange={e => field("query", e.target.value)} placeholder="Study, condition or asset…"/></label>
      </div></section>
    <div className="evidence-layout"><Panel title="Studies" meta={`${rows.length} matching · ${studies.length === 1000 ? "latest 1,000" : "completed ledger"}`} noPad className="evidence-table-panel">
      <div className="workstation-table-scroll evidence-table-scroll" tabIndex={0} aria-label="Completed studies; scroll rows inside this panel"><table className="data-table evidence-table"><thead><tr><th>#</th>{[["title","Study"],["theme","Theme"],["asset","Universe"],["horizon","Horizon"],["evidence","Evidence"],["state","Significance"],["n","Sample (n)"],["effect","Effect"],["adjustedP","Adjusted p"],["p","Raw p"],["hit","Hit rate"],["updated","Updated"]].map(([key,label]) => <th key={key} aria-sort={sort === key ? ascending ? "ascending" : "descending" : "none"}><button onClick={() => order(key)}>{label}{sort === key ? ascending ? " ↑" : " ↓" : ""}</button></th>)}<th>Open</th></tr></thead><tbody>{rows.map((r,i) => <tr key={r.id}><td>{i+1}</td><td><Link href={"/evidence/"+r.id}>{r.title}</Link><small title={r.id}>{r.mode === "conditional" ? "Conditional" : "Relationship"} · {r.id.slice(0,8)}</small></td><td>{r.theme}</td><td>{r.asset}</td><td>{r.horizon}M</td><td><span className="evidence-category" title="Existing engine category; methodology explains sample, effect, CI and robustness thresholds.">{r.evidence}</span></td><td><EvidenceStatus state={r.state} effect={r.effect}/>{r.n < 30 && <small>Small sample</small>}</td><td><span className={r.n<30?"sample-count small-sample":"sample-count"} title={r.n<30?"Small sample; inspect study limitations":"Stored effective sample"}>n = {r.n}</span></td><td className={r.effect===null?"":"effect-value "+(r.effect<0?"delta-down":r.effect>0?"delta-up":"")} title={r.unit}>{numberText(r.effect)}<small>{r.unit}</small></td><td>{r.adjustedP === null ? (r.family ? "Unavailable" : "Not applied") : pText(r.adjustedP)}</td><td>{pText(r.p)}</td><td>{r.hit === null ? "—" : numberText(r.hit,1)+"%"}</td><td>{r.updated.slice(0,10)}</td><td><Link className="study-open" href={"/evidence/"+r.id}>View <ArrowUpRight size={12} aria-hidden="true"/></Link></td></tr>)}</tbody></table>{!rows.length && <div className="empty-state">No completed studies match these filters.</div>}</div>
      <footer className="evidence-table-note"><Info size={13} aria-hidden="true"/>Historical associations · not forecasts<details><summary>Research policy &amp; methodology</summary><p>Read-only precomputed research; no public test execution. Significance is separate from the existing heuristic evidence category, not a reliability probability. Adjusted p-values use named-family Benjamini–Hochberg FDR; missing adjustments are not invented. Default sorting uses adjusted p ascending, sample n descending, then existing robustness agreement.</p></details></footer>
    </Panel><aside className="evidence-rail"><Panel title="Evidence coverage" meta="Existing engine categories"><div className="evidence-coverage">{["STRONG","MODERATE","WEAK","INSUFFICIENT SAMPLE"].map(category => {const n=rows.filter(s=>s.evidence===category).length;return <div key={category}><span>{category}</span><i><b style={{width:(rows.length?n/rows.length*100:0)+"%"}}/></i><strong>{n}</strong></div>;})}</div><small className="evidence-rail-caption">Engine categories · not a probability score</small></Panel><Panel title="Research themes" meta="Stored studies"><div className="theme-list">{counts.filter(t=>t.n).map(t=><button key={t.theme} onClick={()=>field("theme",t.theme)}><span>{t.theme}</span><i><b style={{width:t.n/Math.max(...counts.map(c=>c.n),1)*100+"%"}}/></i><strong>{t.n}</strong></button>)}</div></Panel></aside></div>
  </div>;
}
