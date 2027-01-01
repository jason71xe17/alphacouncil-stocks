import {
  buildTechnicalSnapshot,
  type Candle,
  type ExchangeBoard,
  type MarketDataSource,
  type MarketType,
  type TechnicalSnapshot,
  type Timeframe,
} from '@council/shared';
import {
  DEMO_PROFILES,
  generateDemoCandles,
  getDemoProfile,
  normalizeSymbolForMarket,
} from './demo-market';

const TF_QUERY_MAP: Record<Timeframe, { range: string; interval: string }> = {
  '15m': { range: '5d', interval: '15m' },
  '1h': { range: '1mo', interval: '60m' },
  '1d': { range: '6mo', interval: '1d' },
  '1w': { range: '2y', interval: '1wk' },
};

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        shortName?: string;
        longName?: string;
        symbol?: string;
        exchangeName?: string;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

async function queryYahooOnce(
  yahooSymbol: string,
  timeframe: Timeframe
): Promise<{ candles: Candle[]; metaName?: string; exchangeName?: string } | null> {
  try {
    const { range, interval } = TF_QUERY_MAP[timeframe];
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${range}&interval=${interval}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AlphaCouncil/1.0',
      },
      cache: 'no-store',
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as YahooChartResponse;
    const result = data.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    if (!result || !quote || timestamps.length < 15) return null;

    const candles: Candle[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i];
      if (o == null || h == null || l == null || c == null) continue;
      candles.push({
        timestamp: new Date(timestamps[i] * 1000).toISOString(),
        open: Math.round(o * 100) / 100,
        high: Math.round(h * 100) / 100,
        low: Math.round(l * 100) / 100,
        close: Math.round(c * 100) / 100,
        volume: Math.round(v ?? 0),
      });
    }

    if (candles.length < 15) return null;
    return {
      candles: candles.slice(-75),
      metaName: result.meta?.shortName ?? result.meta?.longName,
      exchangeName: result.meta?.exchangeName,
    };
  } catch {
    return null;
  }
}

export async function fetchCandles(
  rawSymbol: string,
  timeframe: Timeframe,
  market: MarketType = 'US',
  sourceMode: MarketDataSource = 'live_with_fallback'
): Promise<{
  symbol: string;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  candles: Candle[];
  name: string;
  sector: string;
  dataSource: 'yahoo_live' | 'demo_fallback';
}> {
  const norm = normalizeSymbolForMarket(rawSymbol, market);
  const profile = getDemoProfile(norm.symbol, market);
  const currency = market === 'TW' ? 'TWD' : 'USD';

  if (sourceMode === 'demo_only') {
    return {
      symbol: norm.symbol,
      exchange: norm.exchange,
      currency,
      candles: generateDemoCandles(norm.symbol, timeframe, market),
      name: profile.name,
      sector: profile.sector,
      dataSource: 'demo_fallback',
    };
  }

  // Try primary symbol first; for TW without explicit suffix, automatically probe .TW then .TWO (TPEx 上櫃)
  const candidates: Array<{ sym: string; ex: ExchangeBoard }> = [
    { sym: norm.symbol, ex: norm.exchange },
  ];

  if (market === 'TW' && !rawSymbol.toUpperCase().endsWith('.TW') && !rawSymbol.toUpperCase().endsWith('.TWO')) {
    const altSym = norm.exchange === 'TWSE' ? `${norm.codeOnly}.TWO` : `${norm.codeOnly}.TW`;
    const altEx: ExchangeBoard = norm.exchange === 'TWSE' ? 'TPEx' : 'TWSE';
    candidates.push({ sym: altSym, ex: altEx });
  }

  for (const cand of candidates) {
    const live = await queryYahooOnce(cand.sym, timeframe);
    if (live) {
      const knownDemo = DEMO_PROFILES[cand.sym];
      const detectedExchange: ExchangeBoard =
        market === 'US'
          ? 'NASDAQ/NYSE'
          : cand.sym.endsWith('.TWO') || live.exchangeName === 'TWO'
            ? 'TPEx'
            : 'TWSE';

      return {
        symbol: cand.sym,
        exchange: detectedExchange,
        currency,
        candles: live.candles,
        // Prefer Chinese company name for TW stocks when available in our dictionary
        name: knownDemo?.name ?? live.metaName ?? profile.name,
        sector: knownDemo?.sector ?? profile.sector,
        dataSource: 'yahoo_live',
      };
    }
  }

  return {
    symbol: norm.symbol,
    exchange: norm.exchange,
    currency,
    candles: generateDemoCandles(norm.symbol, timeframe, market),
    name: profile.name,
    sector: profile.sector,
    dataSource: 'demo_fallback',
  };
}

export async function fetchMultiTimeframeData(
  rawSymbol: string,
  market: MarketType = 'US',
  sourceMode: MarketDataSource = 'live_with_fallback'
): Promise<{
  technical: TechnicalSnapshot;
  candlesByTimeframe: Record<Timeframe, Candle[]>;
}> {
  // Resolve daily first so we lock in whether a TW code is .TW (TWSE) or .TWO (TPEx)
  const c1d = await fetchCandles(rawSymbol, '1d', market, sourceMode);
  const resolvedSym = c1d.symbol;

  const [c15m, c1h, c1w] = await Promise.all([
    fetchCandles(resolvedSym, '15m', market, sourceMode),
    fetchCandles(resolvedSym, '1h', market, sourceMode),
    fetchCandles(resolvedSym, '1w', market, sourceMode),
  ]);

  const technical = buildTechnicalSnapshot({
    market,
    exchange: c1d.exchange,
    currency: c1d.currency,
    symbol: resolvedSym,
    name: c1d.name,
    sector: c1d.sector,
    candles: c1d.candles,
    dataSource: c1d.dataSource,
  });

  return {
    technical,
    candlesByTimeframe: {
      '15m': c15m.candles,
      '1h': c1h.candles,
      '1d': c1d.candles,
      '1w': c1w.candles,
    },
  };
}

export async function fetchUniverseSnapshots(
  symbols: string[],
  market: MarketType = 'US',
  sourceMode: MarketDataSource = 'live_with_fallback'
): Promise<TechnicalSnapshot[]> {
  return Promise.all(
    symbols.map(async (sym) => {
      const daily = await fetchCandles(sym, '1d', market, sourceMode);
      return buildTechnicalSnapshot({
        market,
        exchange: daily.exchange,
        currency: daily.currency,
        symbol: daily.symbol,
        name: daily.name,
        sector: daily.sector,
        candles: daily.candles,
        dataSource: daily.dataSource,
      });
    })
  );
}
