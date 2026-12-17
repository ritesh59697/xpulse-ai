import { NextResponse } from "next/server";
import { getMarket } from "@/lib/market";

export const dynamic = "force-dynamic";

export async function GET() {
  const market = await getMarket();
  return NextResponse.json(market, { status: market.ok ? 200 : 503 });
}
