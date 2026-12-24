"use client";

import Link from "next/link";
import { ResearchStockLogo, ResearchLogoCredit } from "@/components/research-stock-logo";
import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Info } from "lucide-react";
import { moatComponents, sortMoatRows, type MoatComponent, type MoatRow } from "@/lib/moat-types";

type Column = MoatComponent | "ticker";
const headings = [["ticker", "Stock", ""], ...moatComponents] as const;

function MoatHeading({ column, label, definition, sorted, descending, onSort }: {
  column: Column; label: string; definition: string; sorted: boolean; descending: boolean; onSort: (column: Column) => void;
}) {
  const id = useId();
  const header = useRef<HTMLTableCellElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const Icon = sorted ? (descending ? ArrowDown : ArrowUp) : ArrowUpDown;

  function show() {
    const panel = popover.current;
    const bounds = header.current?.getBoundingClientRect();
    if (!panel || !bounds || panel.matches(":popover-open")) return;
    panel.showPopover();
    const width = panel.offsetWidth, height = panel.offsetHeight;
    panel.style.left = Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8)) + "px";
    panel.style.top = (bounds.bottom + height + 8 < window.innerHeight ? bounds.bottom + 4 : Math.max(8, bounds.top - height - 4)) + "px";
  }

  function hide() {
    if (popover.current?.matches(":popover-open")) popover.current.hidePopover();
  }

  return (
    <th ref={header} scope="col" aria-sort={sorted ? (descending ? "descending" : "ascending") : undefined}
      onPointerEnter={event => { if (event.pointerType === "mouse") show(); }}
      onPointerLeave={event => { if (event.pointerType === "mouse" && document.activeElement !== event.currentTarget.querySelector("button")) hide(); }}>
      <div className="moat-heading">
        <button type="button" aria-describedby={definition ? id : undefined} onClick={() => onSort(column)}
          onFocus={event => { if (event.currentTarget.matches(":focus-visible")) show(); }} onBlur={hide}>
          <span>{label}</span><Icon size={12} aria-hidden="true" />
        </button>
        {definition && <>
          <button type="button" className="moat-info" aria-label={label + " definition"} aria-describedby={id}
            onClick={() => { if (popover.current?.matches(":popover-open")) hide(); else show(); }}>
            <Info size={15} aria-hidden="true" />
          </button>
          <div ref={popover} id={id} className="moat-definition" role="tooltip" popover="auto">{definition}</div>
        </>}
      </div>
    </th>
  );
}

export function MoatTable({ rows }: { rows: MoatRow[] }) {
  const [sort, setSort] = useState<{ column: Column; descending: boolean }>({ column: "ticker", descending: false });
  function order(column: Column) {
    setSort(current => ({ column, descending: current.column === column ? !current.descending : column !== "ticker" }));
  }
  return (
    <div className="industry-table-scroll" role="region" tabIndex={0} aria-label="Economic moat assessments"
      onScroll={event => event.currentTarget.querySelector<HTMLElement>(".moat-definition:popover-open")?.hidePopover()}>
      <table className="industry-table moat-table">
        <thead><tr>{headings.map(([column,label,definition]) => (
          <MoatHeading key={column} {...{ column, label, definition }} sorted={sort.column === column} descending={sort.descending} onSort={order} />
        ))}</tr></thead>
        <tbody>
          {sortMoatRows(rows, sort.column, sort.descending).map(row => (
            <tr key={row.ticker}>
              <th scope="row"><Link href={`/economic-moat/${encodeURIComponent(row.ticker)}`} className="research-stock-label"><ResearchStockLogo ticker={row.ticker}/>{row.ticker}</Link></th>
              {moatComponents.map(([key]) => <td key={key}><span className="moat-score" data-score={row.scores[key]}>{row.scores[key] ?? "–"}</span></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <ResearchLogoCredit />
    </div>
  );
}
