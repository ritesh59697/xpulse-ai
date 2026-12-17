import CONFIG from "@/config/market.json";
import { allowedAction, RULES, type MarketCoin } from "@/lib/rules";
import type { MarketResult } from "@/lib/market";
import { clock, limit, percent, usd } from "@/lib/format";

const tradable = (c: MarketCoin) => CONFIG.tradable.includes(c.symbol);

function headline(coins: MarketCoin[]) {
  const open = coins.filter(tradable).flatMap((c) => {
    const action = allowedAction(c.price_change_percentage_24h);
    return action ? [`${action === "BUY" ? "buying" : "selling"} ${c.symbol}`] : [];
  });
  return open.length ? `The rules would allow ${open.join(" and ")}` : "The rules would block every trade";
}

/** Each coin's real 24-hour move, drawn on the same scale as the agent's buy and sell limits. */
export function RuleGauge({ market }: { market: MarketResult }) {
  if (!market.ok) {
    return (
      <section className="rounded-lg border border-line bg-surface p-6">
        <h2 className="text-xl font-medium text-ink">Live prices are unavailable right now</h2>
        <p className="mt-2 text-[15px]">The price feed did not answer. The rules and the trade history below do not depend on it. Reload to try again.</p>
      </section>
    );
  }

  const moves = market.coins.map((c) => Math.abs(c.price_change_percentage_24h));
  const reach = Math.max(Math.abs(RULES.sellThreshold) * 1.6, Math.ceil(Math.max(...moves) * 1.15));
  const at = (v: number) => ((v + reach) / (2 * reach)) * 100;
  const coins = [...market.coins].sort((a, b) => Number(tradable(b)) - Number(tradable(a)));
  const scale = "relative col-span-3 h-11 md:col-span-1";
  const row = "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 md:grid-cols-[80px_minmax(0,1fr)_60px_92px]";

  return (
    <section aria-labelledby="gauge-title" className="rounded-lg border border-line bg-surface p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="gauge-title" className="text-xl font-medium text-ink">{headline(market.coins)}</h2>
        <p className="num text-[13px] text-quiet">Prices at {clock(market.updatedAt)}</p>
      </div>
      <p className="mt-1 text-[15px]">24-hour price moves. The agent trades {[...CONFIG.tradable].reverse().join(" and ")} and only watches the rest</p>

      <div className={`mt-5 ${row}`} aria-hidden="true">
        <span className="hidden md:block" />
        <div className="relative col-span-3 h-5 text-[13px] md:col-span-1">
          <span className="absolute left-0 whitespace-nowrap text-sell">Can sell</span>
          <span className="absolute -translate-x-1/2 whitespace-nowrap text-quiet" style={{ left: `${at((RULES.sellThreshold + RULES.buyThreshold) / 2)}%` }}>No trade</span>
          <span className="absolute right-0 whitespace-nowrap text-buy">Can buy</span>
        </div>
      </div>

      <ul>
        {coins.map((c) => {
          const change = c.price_change_percentage_24h;
          const action = allowedAction(change);
          const tone = action === "BUY" ? "bg-buy" : action === "SELL" ? "bg-sell" : "bg-ink";
          const verdict = !tradable(c) ? "Watched only" : action === "BUY" ? "Can buy" : action === "SELL" ? "Can sell" : "Blocked";
          return (
            <li key={c.id} className={`${row} border-t border-line py-2 first:border-t-0 md:py-0`}>
              <p className="leading-tight">
                <span className="font-medium text-ink">{c.symbol}</span>
                <span className="num ml-2 text-[13px] text-quiet md:ml-0 md:block">{usd(c.current_price)}</span>
              </p>
              <p className="num text-right text-[13px] text-ink md:order-2">{percent(change)}</p>
              <div className={`${scale} order-last mt-1 md:order-1 md:mt-0 md:h-12`}>
                <div className="absolute inset-y-1 left-0 bg-sell-wash" style={{ width: `${at(RULES.sellThreshold)}%` }} />
                <div className="hatch absolute inset-y-1" style={{ left: `${at(RULES.sellThreshold)}%`, width: `${at(RULES.buyThreshold) - at(RULES.sellThreshold)}%` }} />
                <div className="absolute inset-y-1 right-0 bg-buy-wash" style={{ left: `${at(RULES.buyThreshold)}%` }} />
                <div className={`absolute inset-y-1 w-[3px] -translate-x-1/2 rounded-sm ${tone} ${tradable(c) ? "" : "opacity-50"}`} style={{ left: `${at(change)}%` }} />
              </div>
              <p className={`text-right text-[13px] md:order-3 ${tradable(c) ? (action === "BUY" ? "font-medium text-buy" : action === "SELL" ? "font-medium text-sell" : "font-medium text-ink") : "text-quiet"}`}>{verdict}</p>
            </li>
          );
        })}
      </ul>

      <div className={`${row} border-t border-line pt-2`} aria-hidden="true">
        <span className="hidden md:block" />
        <div className="num relative col-span-3 h-4 text-[12px] leading-4 text-quiet md:col-span-1">
          {[RULES.sellThreshold, RULES.buyThreshold].map((v) => (
            <span key={v} className="absolute -translate-x-1/2" style={{ left: `${at(v)}%` }}>{limit(v)}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
