import { Header } from "@/components/header";
import { RuleGauge } from "@/components/rule-gauge";
import { DryRun } from "@/components/dry-run";
import { TradeHistory } from "@/components/trade-history";
import CHAIN from "@/config/chain.json";
import CONFIG from "@/config/market.json";
import SITE from "@/config/site.json";
import { getMarket, getWalletOkb } from "@/lib/market";
import { evaluate, RULES } from "@/lib/rules";
import { lastTradeAt, readAt, swapCount, trades, wallet, wrapCount } from "@/lib/history";
import { day, limit } from "@/lib/format";

export const dynamic = "force-dynamic";

const steps = [
  { title: "Read the market", text: `Prices and 24-hour moves for ${CONFIG.coins.length} coins from CoinGecko.` },
  { title: "Ask the AI", text: `${CONFIG.modelName}, run by Groq, reads the numbers and suggests buy, sell or hold. The 2026 trades used Llama 3.3, which Groq has since retired.` },
  { title: "Check the rules", text: `A buy needs a move of ${limit(RULES.buyThreshold)} or more and a sell needs ${limit(RULES.sellThreshold)} or lower. Every trade needs ${RULES.minConfidence}% confidence and is capped at ${RULES.maxTradeOkb} OKB.` },
  { title: "Trade or stop", text: "If every rule passes, the agent signs the swap through OKX DEX. If one fails, nothing is sent." },
];

export default async function Page() {
  const [market, okb] = await Promise.all([getMarket(), getWalletOkb()]);
  const initial = market.ok
    ? { source: "manual" as const, text: null, evaluation: evaluate(market.coins, "BUY", "ETH"), wallet: { okb, needed: RULES.tradeOkb + RULES.gasBufferOkb } }
    : null;
  const walletUrl = `${CHAIN.explorer}/address/${wallet}`;

  return (
    <div id="top">
      <Header />
      <main>
        <div className="wrap grid items-center gap-10 pb-16 pt-8 lg:min-h-[600px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:pb-12 lg:pt-4">
          <div>
            <h1 className="text-[40px] font-medium leading-[1.06] tracking-[-0.025em] text-ink md:text-[52px]">
              The AI suggests a trade. <span className="text-quiet">Fixed rules decide if it happens</span>
            </h1>
            <p className="mt-5 max-w-[44ch] text-[18px] leading-7">Xpulse is a trading agent on X Layer. It made {swapCount} real swaps in April 2026, all public on-chain. It is stopped now, but you can still test its rules on live prices.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#dry-run" className="btn btn-solid">Test the rules</a>
              <a href="#trades" className="btn btn-line">See the trades</a>
            </div>
            <p className="mt-7 border-l-2 border-ink pl-3 text-[15px] leading-6">
              <a href={SITE.award} target="_blank" rel="noopener" className="link font-medium">Third place, OKX Build X Season 2</a><br />
              X Layer Arena, April 2026
            </p>
          </div>
          <RuleGauge market={market} />
        </div>

        <div className="border-t border-line">
          <DryRun initial={initial} tradeOkb={RULES.tradeOkb} />
        </div>

        <TradeHistory trades={trades} explorer={CHAIN.explorer}>
          <div className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-12">
            <h2 className="text-[32px] font-medium leading-tight tracking-[-0.01em] text-ink">{swapCount} swaps and {wrapCount} wraps, all on mainnet</h2>
            <p className="max-w-[62ch] text-[17px] leading-7">
              The swaps turned OKB into WETH through OKX DEX. A wrap only turns OKB into WOKB, so it is not a market trade. Read from <a href={walletUrl} target="_blank" rel="noopener" className="link">the agent&apos;s wallet</a> on {day(readAt)}.
            </p>
          </div>
        </TradeHistory>

        <section id="rules" className="wrap py-20">
          <h2 className="text-[32px] font-medium leading-tight tracking-[-0.01em] text-ink">One run, start to finish</h2>
          <ol className="mt-8 grid gap-x-12 md:grid-cols-2">
            {steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[32px_minmax(0,1fr)] border-t border-line py-5">
                <span className="num text-[15px] leading-7 text-quiet">{i + 1}</span>
                <div>
                  <h3 className="text-[17px] font-medium leading-7 text-ink">{s.title}</h3>
                  <p className="mt-1 max-w-[52ch] text-[15px] leading-6">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 max-w-[68ch] border-t border-line pt-5 text-[15px] leading-6">
            <span className="font-medium text-ink">The agent is not running now.</span> Its last trade or wrap was on {day(lastTradeAt)}. It was a hackathon build that traded tiny amounts, not investment advice or a product to put money into.
          </p>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6 text-[15px]">
          <p>Built by <a href={SITE.author} className="link">Ritesh Kumar</a></p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            {[["Code", SITE.code], ["Demo video", SITE.video], ["Agent wallet", walletUrl]].map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noopener" className="inline-flex h-11 items-center transition-colors duration-150 hover:text-ink">{label}</a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
