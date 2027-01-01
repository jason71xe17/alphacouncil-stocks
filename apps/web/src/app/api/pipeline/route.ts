import { NextResponse } from 'next/server';
import type { MarketType } from '@council/shared';
import { executeCouncilPipeline } from '@/lib/agents/orchestrator';
import { parseMarketParam, readStore } from '@/lib/store/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const market = parseMarketParam(searchParams.get('market'));
  const store = await readStore();
  return NextResponse.json({ runs: store.markets[market].runs });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      market?: MarketType;
      symbol?: string;
    };
    const market = parseMarketParam(body.market);
    const cleanSymbol = body.symbol?.trim().toUpperCase() || undefined;
    const run = await executeCouncilPipeline(market, cleanSymbol);
    return NextResponse.json({ run });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Pipeline execution failed' },
      { status: 500 }
    );
  }
}
