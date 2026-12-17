"use client";
import { useState } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import type { Evaluation } from "@/lib/rules";
import { amount, percent } from "@/lib/format";

interface Result {
  source: "manual" | "ai";
  text: string | null;
  evaluation: Evaluation;
  wallet: { okb: number | null; needed: number };
}

const choices = [
  { action: "BUY", asset: "ETH" },
  { action: "SELL", asset: "ETH" },
  { action: "BUY", asset: "OKB" },
  { action: "SELL", asset: "OKB" },
] as const;

const title = (e: Evaluation) => (e.suggested === "HOLD" ? "Hold" : `${e.suggested[0]}${e.suggested.slice(1).toLowerCase()} ${e.asset}`);

export function DryRun({ initial, tradeOkb }: { initial: Result | null; tradeOkb: number }) {
  const [result, setResult] = useState(initial);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, body: object) {
    setPending(key);
    setError(null);
    try {
      const res = await fetch("/api/dry-run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "The dry run did not finish. Try again");
    } finally {
      setPending(null);
    }
  }

  const e = result?.evaluation;
  const failed = e?.checks.filter((c) => !c.passed).length ?? 0;
  const current = result?.source === "manual" && e ? `${e.suggested}-${e.asset}` : null;
  const short = result && result.wallet.okb !== null && result.wallet.okb < result.wallet.needed;

  return (
    <section id="dry-run" className="wrap grid gap-8 py-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-12">
      <div>
        <h2 className="text-[32px] font-medium leading-tight tracking-[-0.01em] text-ink">Try to get a trade past the rules</h2>
        <p className="mt-3 max-w-[42ch] text-[17px] leading-7">This runs the agent&apos;s own rules on live prices and stops before the trade. It cannot send anything.</p>
        <button type="button" className="btn btn-solid mt-6 w-full sm:w-auto" disabled={!!pending} onClick={() => run("ai", { source: "ai" })}>
          {pending === "ai" && <LoaderCircle size={18} strokeWidth={1.5} className="animate-spin" aria-hidden />}
          Ask the AI for a trade
        </button>
        <p className="mt-6 text-[15px]">Or suggest one yourself</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:max-w-[320px]">
          {choices.map((c) => {
            const key = `${c.action}-${c.asset}`;
            return (
              <button key={key} type="button" aria-pressed={current === key} disabled={!!pending} onClick={() => run(key, { source: "manual", ...c })}
                className={`btn btn-line ${current === key ? "!border-ink" : ""}`}>
                {c.action === "BUY" ? "Buy" : "Sell"} {c.asset}
              </button>
            );
          })}
        </div>
        {error && <p role="alert" className="mt-4 max-w-[42ch] text-[15px] text-sell">{error}</p>}
      </div>

      <div aria-live="polite" aria-busy={!!pending} className={`rounded-lg border border-line bg-surface transition-opacity duration-150 ${pending ? "opacity-60" : ""}`}>
        {!e || !result ? (
          <p className="p-6 text-[15px]">Live prices are unavailable right now, so there is nothing to check yet.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pb-4 pt-5 md:px-6">
              <h3 className="text-xl font-medium text-ink">{title(e)}</h3>
              <p className="text-[15px]">{result.source === "ai" ? "Suggested by the AI" : "Suggested by you"}, <span className="num text-[14px]">{tradeOkb} OKB</span></p>
            </div>
            {result.text && <p className="px-5 pb-4 text-[15px] leading-6 md:px-6">{result.text}</p>}
            {e.checks.length > 0 ? (
              <ol className="border-t border-line">
                {e.checks.map((c) => (
                  <li key={c.id} className="flex gap-3 border-b border-line px-5 py-3 md:px-6">
                    {c.passed
                      ? <Check size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-buy" aria-label="Passed" />
                      : <X size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-sell" aria-label="Blocked" />}
                    <div className="flex flex-1 flex-wrap justify-between gap-x-6">
                      <span className="text-[15px] text-ink">{c.label}</span>
                      <span className="text-[15px]">{c.detail}</span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="border-y border-line px-5 py-4 text-[15px] md:px-6">The AI chose not to trade, so there is nothing for the rules to check. {e.asset} moved {percent(e.change)} in 24 hours.</p>
            )}
            <div className="px-5 py-5 md:px-6">
              <p className={`text-xl font-medium ${failed || !e.checks.length ? "text-ink" : "text-buy"}`}>
                {!e.checks.length ? "No trade" : failed ? `No trade. Blocked by ${failed} ${failed === 1 ? "rule" : "rules"}` : "Passed every rule"}
              </p>
              {failed === 0 && e.checks.length > 0 && short && (
                <p className="mt-1 text-[15px]">A live run would still stop: the agent&apos;s wallet holds {amount(result.wallet.okb ?? 0)} OKB and a trade needs {amount(result.wallet.needed)}.</p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
