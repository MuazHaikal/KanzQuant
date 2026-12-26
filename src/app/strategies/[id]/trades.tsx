"use client";
import { useState } from "react";
import type { Report } from "@/lib/strategies/engine";
import { total } from "@/lib/strategies/cost";
import { num } from "@/lib/strategies/spec";
export function Trades({ trades, id }: { trades: Report["trades"]; id: string }) {
  const [page, setPage] = useState(0);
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
              {[
                "Stock",
                "Entry",
                "Exit",
                "Net P/L",
                "Buy",
                "Sell",
                "Shares",
                "Sessions",
                "Gross P/L",
                "Costs",
                "Entry rule",
                "Exit rule",
                "Cost breakdown",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {trades.slice(page * 10, page * 10 + 10).map((t) => (
              <tr key={t.ticker + t.entry}>
                <td>{t.ticker}</td>
                <td>{t.entry}</td>
                <td>{t.exit}</td>
                <td>{num(t.net)}</td>
                <td>{num(t.buy)}</td>
                <td>{num(t.sell)}</td>
                <td>{t.qty}</td>
                <td>{t.sessions}</td>
                <td>{num(t.gross)}</td>
                <td>{num(total(t.costs))}</td>
                <td>{t.entryReason}</td>
                <td>{t.exitReason}</td>
                <td>
                  {Object.entries(t.costs)
                    .map(([k, v]) => k + " " + num(v))
                    .join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
