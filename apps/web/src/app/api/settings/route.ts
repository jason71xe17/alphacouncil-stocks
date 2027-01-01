import { NextResponse } from 'next/server';
import type { AppSettings, MarketType } from '@council/shared';
import { getMarketSettings, parseMarketParam, readStore, writeStore } from '@/lib/store/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const market = parseMarketParam(searchParams.get('market'));
  const store = await readStore();
  return NextResponse.json({ settings: getMarketSettings(store, market) });
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<AppSettings> & { market?: MarketType };
    const market = parseMarketParam(body.market);
    const store = await readStore();
    const part = store.markets[market];

    if (body.llmProvider) store.shared.llmProvider = body.llmProvider;
    if (body.llmModel) store.shared.llmModel = body.llmModel;
    if (body.dataSource) store.shared.dataSource = body.dataSource;
    if (body.apiKeys) {
      store.shared.apiKeys = {
        ...store.shared.apiKeys,
        ...body.apiKeys,
      };
    }

    if (Array.isArray(body.watchlistUniverse) && body.watchlistUniverse.length >= 3) {
      part.watchlistUniverse = body.watchlistUniverse;
    }

    if (body.risk) {
      part.risk = {
        ...part.risk,
        ...body.risk,
      };
      if (body.risk.accountEquity && part.portfolio.positions.length === 0) {
        part.portfolio.accountEquity = body.risk.accountEquity;
        part.portfolio.cashBalance = body.risk.accountEquity;
      }
    }

    await writeStore(store);
    return NextResponse.json({ settings: getMarketSettings(store, market) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Update settings failed' },
      { status: 500 }
    );
  }
}
