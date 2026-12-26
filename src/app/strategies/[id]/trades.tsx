"use client";
import { useRef, useState } from "react";
import type { Report } from "@/lib/strategies/engine";
import { total } from "@/lib/strategies/cost";
import { num } from "@/lib/strategies/spec";
export function Trades({ trades, id }: { trades: Report["trades"]; id: string }) {
  const [page, setPage] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [trade, select] = useState<Report["trades"][number]>();
  const pages = Math.max(1, Math.ceil(trades.length / 10));
  return (
    <>
      <div className="kq-line">
        <h2>Completed trades</h2>
        <a href={"/api/strategies/" + id + "?csv=1"} download>
          Download CSV ↓
        </a>
      </div>
      <div className="kq-scroll" tabIndex={0} role="region" aria-label="Trade log in USD">
        <table className="kq-log">
          <thead>
            <tr>
              {["Stock","Entry","Exit","Costs","Net P/L"].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {trades.slice(page * 10, page * 10 + 10).map((t) => (
              <tr key={t.ticker + t.entry}>
                <td><button aria-haspopup="dialog" onClick={()=>{select(t);dialog.current?.showModal()}}>{t.ticker}</button></td>
                <td>{t.entry.slice(0,10)}</td>
                <td>{t.exit.slice(0,10)}</td>
                <td>{num(total(t.costs))}</td>
                <td className={t.net>0?"kq-gain":t.net<0?"kq-loss":""}>{num(t.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dialog ref={dialog} aria-label="Trade details">
        <div className="kq-line"><h2>{trade?.ticker} · USD</h2><button onClick={()=>dialog.current?.close()}>Close</button></div>
        {trade && <table className="kq-pairs"><tbody>
          {[
            ["Entry",trade.entry],["Exit",trade.exit],["Buy",num(trade.buy)],["Sell",num(trade.sell)],
            ["Shares",trade.qty],["Sessions",trade.sessions],["Entry rule",trade.entryReason],["Exit rule",trade.exitReason],
            ["Gross P/L",num(trade.gross)],...Object.entries(trade.costs).map(([k,v])=>[k.length<=3?k.toUpperCase():k,num(v)]),
            ["Total costs",num(total(trade.costs))],["Net P/L",num(trade.net)]
          ].map(([key,value])=><tr key={key}><th>{key}</th><td>{value}</td></tr>)}
        </tbody></table>}
      </dialog>
      <div className="kq-tools">
        <button disabled={!page} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        {page + 1} / {pages}
        <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </>
  );
}
