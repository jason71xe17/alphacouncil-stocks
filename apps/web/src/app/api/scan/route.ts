import { NextResponse } from 'next/server';
import type { MarketType } from '@council/shared';
import { getMarketSettings, parseMarketParam, readStore } from '@/lib/store/db';
import { fetchUniverseSnapshots } from '@/lib/data/yahoo';
import { runRole1Scanner } from '@/lib/agents/role1-scanner';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      market?: MarketType;
      symbols?: string[];
    };
    const market = parseMarketParam(body.market);
    const store = await readStore();
    const settings = getMarketSettings(store, market);
    const symbols =
      Array.isArray(body.symbols) && body.symbols.length > 0
        ? body.symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)
        : settings.watchlistUniverse;

    const snapshots = await fetchUniverseSnapshots(symbols, market, settings.dataSource);
    const report = await runRole1Scanner({
      market,
      settings,
      snapshots,
    });

    return NextResponse.json({ report });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Scan failed' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const market = parseMarketParam(searchParams.get('market'));
  const store = await readStore();
  const settings = getMarketSettings(store, market);
  const snapshots = await fetchUniverseSnapshots(
    settings.watchlistUniverse,
    market,
    settings.dataSource
  );
  const report = await runRole1Scanner({
    market,
    settings,
    snapshots,
  });
  return NextResponse.json({ report });
}
