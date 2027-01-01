import { NextResponse } from 'next/server';
import type { JournalOutcome, MarketType } from '@council/shared';
import { parseMarketParam, readStore, writeStore } from '@/lib/store/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const market = parseMarketParam(searchParams.get('market'));
  const store = await readStore();
  return NextResponse.json({ entries: store.markets[market].journal });
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      market?: MarketType;
      id: string;
      outcome?: JournalOutcome;
      realizedPnl?: number;
      postMortemNote?: string;
      ruleAdjustment?: string;
    };

    const market = parseMarketParam(body.market);
    const store = await readStore();
    const part = store.markets[market];
    const entry = part.journal.find((j) => j.id === body.id);
    if (!entry) {
      return NextResponse.json({ error: '找不到決策紀錄' }, { status: 404 });
    }

    if (body.outcome) entry.outcome = body.outcome;
    if (typeof body.realizedPnl === 'number') entry.realizedPnl = body.realizedPnl;
    if (typeof body.postMortemNote === 'string') entry.postMortemNote = body.postMortemNote;
    if (typeof body.ruleAdjustment === 'string') entry.ruleAdjustment = body.ruleAdjustment;

    await writeStore(store);
    return NextResponse.json({ entry });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Update journal failed' },
      { status: 500 }
    );
  }
}
