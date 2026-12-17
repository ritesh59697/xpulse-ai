import { unstable_cache } from "next/cache";
import Groq from "groq-sdk";
import { ethers } from "ethers";
import CONFIG from "@/config/market.json";
import CHAIN from "@/config/chain.json";
import { coinGeckoHeaders } from "./coingecko";
import { parseSuggestion, type Action, type MarketCoin } from "./rules";
import { getProvider } from "./xlayer";

export type MarketResult = { ok: true; coins: MarketCoin[]; updatedAt: number } | { ok: false };
export type SuggestionResult = { ok: true; text: string; action: Action; asset: string; at: number } | { ok: false };

// Next's timed cache hands the first visitor after a quiet spell whatever is stored, even
// months-old prices. Putting the time window in the key means an old entry is never served.
const bucket = (seconds: number) => String(Math.floor(Date.now() / 1000 / seconds));

export function getMarket(): Promise<MarketResult> {
  const load = async (): Promise<MarketResult> => {
    try {
      const url = `${CONFIG.api}/coins/markets?vs_currency=usd&ids=${CONFIG.coins.join(",")}&order=market_cap_desc&sparkline=false`;
      const res = await fetch(url, { headers: coinGeckoHeaders(), cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
      const raw = (await res.json()) as (MarketCoin & { last_updated: string })[];
      const coins = raw
        .filter((c) => Number.isFinite(c.current_price) && Number.isFinite(c.price_change_percentage_24h))
        .map(({ id, symbol, name, current_price, price_change_percentage_24h }) => ({
          id, symbol: symbol.toUpperCase(), name, current_price, price_change_percentage_24h,
        }));
      if (!coins.length) throw new Error("CoinGecko returned no prices");
      return { ok: true, coins, updatedAt: Math.min(...raw.map((c) => Date.parse(c.last_updated))) };
    } catch (err) {
      console.error("[market]", err instanceof Error ? err.message : err);
      return { ok: false };
    }
  };
  return unstable_cache(load, ["market", bucket(CONFIG.marketTtlSeconds)], { revalidate: CONFIG.marketTtlSeconds })();
}

/** One AI call per time window for all visitors, so the page cannot run up the Groq bill. */
export async function getSuggestion(): Promise<SuggestionResult> {
  const load = async (): Promise<SuggestionResult> => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("GROQ_API_KEY is not set");
    const market = await getMarket();
    if (!market.ok) throw new Error("No market data");
    const summary = market.coins
      .map((c) => `${c.symbol}: $${c.current_price} (${c.price_change_percentage_24h.toFixed(2)}% 24h)`)
      .join("\n");
    const completion = await new Groq({ apiKey, timeout: 15_000, maxRetries: 0 }).chat.completions.create({
      model: process.env.GROQ_MODEL || CONFIG.model,
      messages: [{
        role: "user",
        content: `You are Xpulse, a trading agent on X Layer.\nMarket, last 24 hours:\n${summary}\n\nIn two short plain sentences, say what stands out. Then end with exactly one line:\nACTION: [BUY/SELL/HOLD] [${CONFIG.tradable.join("/")}] - [REASON]`,
      }],
      reasoning_effort: "low",
      max_completion_tokens: 1200,
      temperature: 0.4,
    });
    const text = completion.choices[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty AI reply");
    const suggestion = parseSuggestion(text);
    if (!CONFIG.tradable.includes(suggestion.asset)) throw new Error("AI named a token the agent cannot trade");
    return { ok: true, text: text.replace(/[\s*]*ACTION:[\s\S]*$/i, "").trim(), ...suggestion, at: Date.now() };
  };
  // Errors are thrown past the cache, so one failed call is not repeated to every visitor.
  try {
    return await unstable_cache(load, ["suggestion", bucket(CONFIG.suggestionTtlSeconds)], { revalidate: CONFIG.suggestionTtlSeconds })();
  } catch (err) {
    console.error("[suggestion]", err instanceof Error ? err.message : err);
    return { ok: false };
  }
}

export function getWalletOkb(): Promise<number | null> {
  const load = async () => {
    const provider = getProvider();
    try {
      const address = process.env.AGENT_WALLET_ADDRESS || CHAIN.agentWallet;
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("RPC timeout")), 6000));
      return Number(ethers.formatEther(await Promise.race([provider.getBalance(address), timeout])));
    } catch (err) {
      console.error("[wallet]", err instanceof Error ? err.message : err);
      return null;
    } finally {
      provider.destroy();
    }
  };
  return unstable_cache(load, ["wallet", bucket(CONFIG.marketTtlSeconds)], { revalidate: CONFIG.marketTtlSeconds })();
}
