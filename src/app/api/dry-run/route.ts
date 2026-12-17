import { NextRequest, NextResponse } from "next/server";
import CONFIG from "@/config/market.json";
import { getMarket, getSuggestion, getWalletOkb } from "@/lib/market";
import { evaluate, RULES, type Action } from "@/lib/rules";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Runs the agent's real rules on real prices and stops before the trade.
// It never loads a key or sends a transaction.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { source?: string; action?: string; asset?: string } | null;
  const manual = body?.source === "manual";
  if (!body || (!manual && body.source !== "ai")) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (manual && (!["BUY", "SELL"].includes(body.action ?? "") || !CONFIG.tradable.includes(body.asset ?? ""))) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const [market, walletOkb, ai] = await Promise.all([getMarket(), getWalletOkb(), manual ? null : getSuggestion()]);
  if (!market.ok) return NextResponse.json({ error: "Live prices are unavailable right now" }, { status: 503 });
  if (ai && !ai.ok) return NextResponse.json({ error: "The AI is unavailable right now. Pick a trade yourself to test the rules" }, { status: 503 });

  const action = (ai?.ok ? ai.action : body.action) as Action;
  const asset = (ai?.ok ? ai.asset : body.asset) as string;
  return NextResponse.json({
    source: manual ? "manual" : "ai",
    text: ai?.ok ? ai.text : null,
    suggestedAt: ai?.ok ? ai.at : null,
    evaluation: evaluate(market.coins, action, asset),
    wallet: { okb: walletOkb, needed: RULES.tradeOkb + RULES.gasBufferOkb },
  });
}
