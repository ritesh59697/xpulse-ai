"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Trade } from "@/lib/history";
import { amount, day } from "@/lib/format";

const PREVIEW = 8;

export function TradeHistory({ trades, explorer, children }: { trades: Trade[]; explorer: string; children: React.ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? trades : trades.slice(0, PREVIEW);
  return (
    <section id="trades" className="border-y border-line bg-surface">
      <div className="wrap py-20">
        {children}
        <table className="mt-8 w-full text-left text-[15px]">
          <thead className="text-[13px] text-quiet">
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-4 font-normal">Date</th>
              <th scope="col" className="hidden py-2 pr-4 font-normal sm:table-cell">Type</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">Paid</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal md:pr-16">Received</th>
              <th scope="col" className="py-2 text-right font-normal"><span className="hidden md:inline">Transaction</span><span className="sr-only md:hidden">Transaction</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.hash} className="border-b border-line transition-colors duration-150 hover:bg-raised">
                <td className="whitespace-nowrap py-2.5 pr-4 text-ink">{day(t.timestamp)}<span className="block text-[13px] text-quiet sm:hidden">{t.type === "swap" ? "Swap" : "Wrap"}</span></td>
                <td className="hidden py-2.5 pr-4 sm:table-cell">{t.type === "swap" ? "Swap" : "Wrap"}</td>
                <td className="num whitespace-nowrap py-2.5 pr-3 text-right text-[13px] sm:pr-4 sm:text-[14px]">{amount(t.spent.amount)} <span className="text-quiet">{t.spent.symbol}</span></td>
                <td className="num whitespace-nowrap py-2.5 pr-2 text-right text-[13px] text-ink sm:pr-4 sm:text-[14px] md:pr-16">{t.received ? <>{amount(t.received.amount)} <span className="text-quiet">{t.received.symbol}</span></> : "Unknown"}</td>
                <td className="py-0 text-right">
                  <a href={`${explorer}/tx/${t.hash}`} target="_blank" rel="noopener" aria-label={`Transaction ${t.hash.slice(0, 10)} on OKLink`} className="num inline-flex h-11 items-center justify-end gap-1.5 text-[14px] text-ink hover:underline">
                    <span className="hidden md:inline">{t.hash.slice(0, 6)}…{t.hash.slice(-4)}</span>
                    <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {trades.length > PREVIEW && (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="btn btn-line mt-6">{all ? "Show fewer" : `Show all ${trades.length}`}</button>
        )}
      </div>
    </section>
  );
}
