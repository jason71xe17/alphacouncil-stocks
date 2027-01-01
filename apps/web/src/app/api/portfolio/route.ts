import { NextResponse } from 'next/server';
import type { ExchangeBoard, MarketType } from '@council/shared';
import {
  createTwPartition,
  createUsPartition,
  parseMarketParam,
  recalcPortfolio,
  readStore,
  writeStore,
} from '@/lib/store/db';
import { getDemoProfile, normalizeSymbolForMarket } from '@/lib/data/demo-market';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const market = parseMarketParam(searchParams.get('market'));
  const store = await readStore();
  const part = store.markets[market];
  return NextResponse.json({
    portfolio: recalcPortfolio(part.portfolio),
    risk: part.risk,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      market?: MarketType;
      exchange?: ExchangeBoard;
      symbol: string;
      name?: string;
      sector?: string;
      direction: 'LONG' | 'SHORT';
      shares: number;
      entryPrice: number;
      stopLoss: number;
      targetPrice: number;
      journalId?: string;
      manualEntry?: boolean;
    };

    const market = parseMarketParam(body.market);
    const store = await readStore();
    const part = store.markets[market];
    const { portfolio, risk } = part;

    if (!body.symbol || !body.shares || body.shares <= 0 || !body.entryPrice || body.entryPrice <= 0) {
      return NextResponse.json({ error: '無效的模擬下單股數、標的或價格' }, { status: 400 });
    }

    if (!body.manualEntry) {
      const totalDailyPnl = portfolio.realizedDailyPnl + portfolio.unrealizedPnl;
      const dailyLossPct =
        totalDailyPnl < 0
          ? (Math.abs(totalDailyPnl) / Math.max(portfolio.accountEquity, 1)) * 100
          : 0;

      if (dailyLossPct >= risk.maxDailyLossPct) {
        return NextResponse.json(
          {
            error: `已觸發${market === 'TW' ? '台股' : '美股'}專戶單日最大虧損熔斷 (-${risk.maxDailyLossPct}%)，禁止開新倉！`,
          },
          { status: 403 }
        );
      }

      const costCheck = Math.round(body.shares * body.entryPrice * 100) / 100;
      const positionPct = (costCheck / Math.max(portfolio.accountEquity, 1)) * 100;
      if (positionPct > risk.maxPositionPct + 0.5) {
        return NextResponse.json(
          { error: `單筆部位 ${positionPct.toFixed(1)}% 超過設定上限 ${risk.maxPositionPct}%` },
          { status: 403 }
        );
      }
    }

    const norm = normalizeSymbolForMarket(body.symbol, market);
    const profile = getDemoProfile(norm.symbol, market);
    const cost = Math.round(body.shares * body.entryPrice * 100) / 100;

    portfolio.cashBalance = Math.round((portfolio.cashBalance - cost) * 100) / 100;
    portfolio.positions.unshift({
      id: `pos-${market.toLowerCase()}-${Date.now()}`,
      market,
      exchange: body.exchange || norm.exchange,
      currency: market === 'TW' ? 'TWD' : 'USD',
      symbol: norm.symbol,
      name: body.name || profile.name,
      sector: body.sector || profile.sector,
      direction: body.direction || 'LONG',
      shares: body.shares,
      avgEntryPrice: body.entryPrice,
      currentPrice: body.entryPrice,
      stopLoss: body.stopLoss || Math.round(body.entryPrice * 0.95 * 100) / 100,
      targetPrice: body.targetPrice || Math.round(body.entryPrice * 1.1 * 100) / 100,
      openedAt: new Date().toISOString(),
      journalId: body.journalId,
    });

    part.portfolio = recalcPortfolio(portfolio);
    await writeStore(store);

    return NextResponse.json({ portfolio: part.portfolio });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Paper trade failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      market?: MarketType;
      action?: 'close' | 'update_position' | 'delete_position' | 'reset';
      positionId?: string;
      exitPrice?: number;
      shares?: number;
      avgEntryPrice?: number;
      currentPrice?: number;
      stopLoss?: number;
      targetPrice?: number;
      mode?: 'empty' | 'demo_seed';
      startingEquity?: number;
      clearJournal?: boolean;
      simulateDailyPnl?: number;
    };

    const market = parseMarketParam(body.market);
    const store = await readStore();
    const part = store.markets[market];

    // 1. Reset Portfolio (Isolated to selected market)
    if (body.action === 'reset') {
      const fresh = market === 'TW' ? createTwPartition() : createUsPartition();
      const targetEquity =
        typeof body.startingEquity === 'number' && body.startingEquity > 0
          ? body.startingEquity
          : fresh.risk.accountEquity;

      if (body.mode === 'empty') {
        part.risk.accountEquity = targetEquity;
        part.portfolio = {
          market,
          currency: market === 'TW' ? 'TWD' : 'USD',
          accountEquity: targetEquity,
          cashBalance: targetEquity,
          realizedDailyPnl: 0,
          unrealizedPnl: 0,
          positions: [],
          updatedAt: new Date().toISOString(),
        };
      } else {
        part.risk.accountEquity = targetEquity;
        part.portfolio = {
          ...fresh.portfolio,
          accountEquity: targetEquity,
          updatedAt: new Date().toISOString(),
        };
        const invested = part.portfolio.positions.reduce(
          (s, p) => s + p.avgEntryPrice * p.shares,
          0
        );
        part.portfolio.cashBalance = Math.max(0, Math.round((targetEquity - invested) * 100) / 100);
        part.portfolio = recalcPortfolio(part.portfolio);
      }

      if (body.clearJournal) {
        part.journal = [];
        part.runs = [];
      }

      await writeStore(store);
      return NextResponse.json({ portfolio: part.portfolio, risk: part.risk });
    }

    // 2. Edit an existing position's shares / entry / current / stopLoss / target
    if (body.action === 'update_position') {
      const pos = part.portfolio.positions.find((p) => p.id === body.positionId);
      if (!pos) {
        return NextResponse.json({ error: '找不到指定的模擬部位' }, { status: 404 });
      }
      const oldCost = pos.shares * pos.avgEntryPrice;
      if (typeof body.shares === 'number' && body.shares > 0) pos.shares = body.shares;
      if (typeof body.avgEntryPrice === 'number' && body.avgEntryPrice > 0) {
        pos.avgEntryPrice = body.avgEntryPrice;
      }
      if (typeof body.currentPrice === 'number' && body.currentPrice > 0) {
        pos.currentPrice = body.currentPrice;
      }
      if (typeof body.stopLoss === 'number' && body.stopLoss > 0) pos.stopLoss = body.stopLoss;
      if (typeof body.targetPrice === 'number' && body.targetPrice > 0) {
        pos.targetPrice = body.targetPrice;
      }
      const newCost = pos.shares * pos.avgEntryPrice;
      part.portfolio.cashBalance =
        Math.round((part.portfolio.cashBalance + (oldCost - newCost)) * 100) / 100;
      part.portfolio = recalcPortfolio(part.portfolio);
      await writeStore(store);
      return NextResponse.json({ portfolio: part.portfolio });
    }

    // 3. Delete a position without booking realized PnL (undo/remove mistake)
    if (body.action === 'delete_position') {
      const idx = part.portfolio.positions.findIndex((p) => p.id === body.positionId);
      if (idx === -1) {
        return NextResponse.json({ error: '找不到指定的模擬部位' }, { status: 404 });
      }
      const pos = part.portfolio.positions[idx];
      part.portfolio.cashBalance =
        Math.round((part.portfolio.cashBalance + pos.avgEntryPrice * pos.shares) * 100) / 100;
      part.portfolio.positions.splice(idx, 1);
      part.portfolio = recalcPortfolio(part.portfolio);
      await writeStore(store);
      return NextResponse.json({ portfolio: part.portfolio });
    }

    // 4. Simulate daily PnL for circuit-breaker testing
    if (typeof body.simulateDailyPnl === 'number') {
      part.portfolio.realizedDailyPnl = body.simulateDailyPnl;
      part.portfolio = recalcPortfolio(part.portfolio);
      await writeStore(store);
      return NextResponse.json({ portfolio: part.portfolio, realizedPnl: body.simulateDailyPnl });
    }

    // 5. Close position at exitPrice and record realized PnL
    const idx = part.portfolio.positions.findIndex((p) => p.id === body.positionId);
    if (idx === -1) {
      return NextResponse.json({ error: '找不到指定的模擬部位' }, { status: 404 });
    }

    const pos = part.portfolio.positions[idx];
    const exit =
      typeof body.exitPrice === 'number' && body.exitPrice > 0 ? body.exitPrice : pos.currentPrice;
    const diff = pos.direction === 'LONG' ? exit - pos.avgEntryPrice : pos.avgEntryPrice - exit;
    const realizedPnl = Math.round(diff * pos.shares * 100) / 100;

    part.portfolio.cashBalance =
      Math.round((part.portfolio.cashBalance + pos.avgEntryPrice * pos.shares + realizedPnl) * 100) /
      100;
    part.portfolio.realizedDailyPnl =
      Math.round((part.portfolio.realizedDailyPnl + realizedPnl) * 100) / 100;
    part.portfolio.positions.splice(idx, 1);

    if (pos.journalId) {
      const j = part.journal.find((entry) => entry.id === pos.journalId);
      if (j) {
        j.realizedPnl = realizedPnl;
        j.outcome = realizedPnl > 0 ? 'WIN' : realizedPnl < 0 ? 'LOSS' : 'BREAKEVEN';
      }
    }

    part.portfolio = recalcPortfolio(part.portfolio);
    await writeStore(store);

    return NextResponse.json({ portfolio: part.portfolio, realizedPnl });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Portfolio update failed' },
      { status: 500 }
    );
  }
}
