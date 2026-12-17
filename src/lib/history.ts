import raw from "../../data/onchain-history.json";

export interface Trade {
  hash: string;
  type: "swap" | "wrap";
  timestamp: number;
  spent: { symbol: string; amount: string };
  received: { symbol: string; amount: string } | null;
}

export const trades = raw.trades as Trade[];
export const readAt = raw.readAt;
export const wallet = raw.wallet;
export const swapCount = trades.filter((t) => t.type === "swap").length;
export const wrapCount = trades.length - swapCount;
export const lastTradeAt = trades[0].timestamp;
