import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

// Runs one real cycle, which can spend real OKB. Only callers with AGENT_TRIGGER_SECRET get in,
// and with no secret set nobody does. There is no GET: a link or crawler must never trade.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const digest = (value: string) => createHash("sha256").update(value).digest();

function authorized(req: NextRequest): boolean {
  const secret = process.env.AGENT_TRIGGER_SECRET;
  if (!secret) return false;
  return timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`));
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { runAgentCycle } = await import("../../../agent/xpulse-agent");
    const result = await runAgentCycle();
    return NextResponse.json({ success: true, decision: result.decision, txHash: result.txHash ?? null });
  } catch (err: unknown) {
    console.error("[agent]", err instanceof Error ? err.message : err);
    return NextResponse.json({ success: false, error: "Cycle failed" }, { status: 500 });
  }
}
