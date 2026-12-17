// The fixed rules that decide whether an AI suggestion becomes a trade.
// Pure and shared: the live agent and the page's dry run both call evaluate().
import RULES from "../config/rules.json" with { type: "json" };

export { RULES };

export type Action = "BUY" | "SELL" | "HOLD" | "SWAP";

export interface MarketCoin {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
}

export interface Check {
  id: "price" | "flat" | "momentum" | "confidence" | "size";
  label: string;
  detail: string;
  passed: boolean;
}

export interface Evaluation {
  suggested: Action;
  action: Action;
  asset: string;
  change: number;
  confidence: number;
  checks: Check[];
}

const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${Math.abs(n).toFixed(2)}%`;

export function parseSuggestion(text: string): { action: Action; asset: string } {
  const match = text.match(/ACTION:\s*\[?(BUY|SELL|HOLD|SWAP)\]?\s+\[?(\w+)/i);
  return {
    action: (match?.[1]?.toUpperCase() ?? "HOLD") as Action,
    asset: match?.[2]?.toUpperCase() ?? "OKB",
  };
}

/** Confidence comes from how far the price has moved, not from the AI. */
function score(suggested: Action, change: number): number {
  if (Math.abs(change) < RULES.neutralBand) return 68;
  if (suggested === "BUY") {
    if (change >= RULES.buyThreshold) return Math.min(88, 67 + Math.min(18, Math.round((change - RULES.buyThreshold) * 6)));
    return change > 0 ? Math.min(59, 50 + Math.round(change * 4)) : 45;
  }
  if (suggested === "SELL") {
    if (change <= RULES.sellThreshold) return Math.min(86, 66 + Math.min(16, Math.round(Math.abs(change - RULES.sellThreshold) * 4)));
    return change < 0 ? Math.min(59, 50 + Math.round(Math.abs(change) * 3)) : 44;
  }
  return suggested === "SWAP" ? 65 : 50;
}

export function evaluate(coins: MarketCoin[], suggested: Action, asset: string): Evaluation {
  const coin = coins.find((c) => c.symbol.toUpperCase() === asset.toUpperCase());
  if (!coin) {
    // No price means nothing to check, so never guess with another coin's numbers.
    return {
      suggested, action: "HOLD", asset: asset.toUpperCase(), change: 0, confidence: 0,
      checks: [{ id: "price", label: "A live price for the token", detail: `No price for ${asset.toUpperCase()}`, passed: false }],
    };
  }
  const change = coin.price_change_percentage_24h;
  const symbol = coin.symbol.toUpperCase();
  const confidence = score(suggested, change);

  const momentum =
    suggested === "BUY" ? change >= RULES.buyThreshold
    : suggested === "SELL" ? change <= RULES.sellThreshold
    : true;

  const checks: Check[] = suggested === "HOLD" ? [] : [
    {
      id: "flat",
      label: `Price moved at least ${RULES.neutralBand}%`,
      detail: `${symbol} moved ${pct(change)} in 24 hours`,
      passed: Math.abs(change) >= RULES.neutralBand,
    },
    {
      id: "momentum",
      label: suggested === "SELL" ? `Down ${Math.abs(RULES.sellThreshold)}% or more to sell` : `Up ${RULES.buyThreshold}% or more to buy`,
      detail: momentum ? "The move supports the trade" : `${pct(change)} is not enough to ${suggested.toLowerCase()}`,
      passed: momentum,
    },
    {
      id: "confidence",
      label: `Confidence of ${RULES.minConfidence}% or more`,
      detail: `Scored ${confidence}% from the size of the move`,
      passed: confidence >= RULES.minConfidence,
    },
    {
      id: "size",
      label: `No more than ${RULES.maxTradeOkb} OKB per trade`,
      detail: `Trade size is ${RULES.tradeOkb} OKB`,
      passed: RULES.tradeOkb <= RULES.maxTradeOkb,
    },
  ];

  return {
    suggested,
    action: checks.every((c) => c.passed) ? suggested : "HOLD",
    asset: symbol,
    change,
    confidence,
    checks,
  };
}

/** What the rules allow for a coin at this price move, whatever the AI says. */
export function allowedAction(change: number): "BUY" | "SELL" | null {
  if (Math.abs(change) < RULES.neutralBand) return null;
  if (change >= RULES.buyThreshold) return "BUY";
  if (change <= RULES.sellThreshold) return "SELL";
  return null;
}
