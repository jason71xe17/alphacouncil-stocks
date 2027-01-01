import type {
  Candle,
  ExchangeBoard,
  MarketType,
  SignalDirection,
  TechnicalSnapshot,
  Timeframe,
  TimeframeTrend,
} from './types';

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateEMA(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const result: number[] = [];
  let ema = values[0];
  for (let i = 0; i < values.length; i++) {
    if (i === 0) {
      ema = values[0];
    } else {
      ema = values[i] * k + ema * (1 - k);
    }
    result.push(ema);
  }
  return result;
}

export function calculateRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return round2(100 - 100 / (1 + rs));
}

export function calculateMACD(closes: number[]): {
  macdLine: number;
  signalLine: number;
  histogram: number;
} {
  if (closes.length < 26) {
    return { macdLine: 0, signalLine: 0, histogram: 0 };
  }
  const ema12 = calculateEMA(closes, 12);
  const ema26 = calculateEMA(closes, 26);
  const macdSeries = closes.map((_, i) => ema12[i] - ema26[i]);
  const signalSeries = calculateEMA(macdSeries, 9);
  const last = closes.length - 1;
  const macdLine = macdSeries[last];
  const signalLine = signalSeries[last];
  return {
    macdLine: round2(macdLine),
    signalLine: round2(signalLine),
    histogram: round2(macdLine - signalLine),
  };
}

export function calculateATR(candles: Candle[], period = 14): number {
  if (candles.length < 2) return 0;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose)
    );
    trs.push(tr);
  }
  const slice = trs.slice(-period);
  const sum = slice.reduce((acc, v) => acc + v, 0);
  return round2(sum / Math.max(slice.length, 1));
}

export function buildTechnicalSnapshot(params: {
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  symbol: string;
  name: string;
  sector: string;
  candles: Candle[];
  dataSource: 'yahoo_live' | 'demo_fallback';
}): TechnicalSnapshot {
  const { market, exchange, currency, symbol, name, sector, candles, dataSource } = params;
  const closes = candles.map((c) => c.close);
  const last = candles[candles.length - 1];
  const prev = candles[Math.max(0, candles.length - 2)];

  const recentVolumes = candles.slice(-21, -1).map((c) => c.volume);
  const avgVolume20 =
    recentVolumes.length > 0
      ? Math.round(recentVolumes.reduce((a, b) => a + b, 0) / recentVolumes.length)
      : last.volume;
  const volumeRatio = avgVolume20 > 0 ? round2(last.volume / avgVolume20) : 1;

  const changePct = prev.close > 0 ? round2(((last.close - prev.close) / prev.close) * 100) : 0;
  const gapPct = prev.close > 0 ? round2(((last.open - prev.close) / prev.close) * 100) : 0;
  const intradaySwingPct =
    last.open > 0 ? round2(((last.close - last.open) / last.open) * 100) : 0;

  const rsi14 = calculateRSI(closes, 14);
  const macd = calculateMACD(closes);
  const ema20Arr = calculateEMA(closes, 20);
  const ema50Arr = calculateEMA(closes, 50);
  const ema200Arr = calculateEMA(closes, Math.min(200, closes.length));
  const atr14 = calculateATR(candles, 14);

  const triggers: TechnicalSnapshot['triggers'] = [];
  if (volumeRatio >= 2.0) triggers.push('VOLUME_SPIKE_2X');
  if (gapPct >= 2.0) triggers.push('GAP_UP');
  if (gapPct <= -2.0) triggers.push('GAP_DOWN');
  if (changePct >= 3.5 || intradaySwingPct >= 3.0) triggers.push('SHARP_RALLY');
  if (changePct <= -3.5 || intradaySwingPct <= -3.0) triggers.push('SHARP_DROP');

  const bullishAligned = rsi14 >= 52 && macd.histogram > 0 && macd.macdLine >= macd.signalLine;
  const bearishAligned = rsi14 <= 48 && macd.histogram < 0 && macd.macdLine <= macd.signalLine;

  let momentumDirection: SignalDirection = 'NEUTRAL';
  let momentumAligned = false;
  if (bullishAligned) {
    momentumDirection = 'BULLISH';
    momentumAligned = true;
  } else if (bearishAligned) {
    momentumDirection = 'BEARISH';
    momentumAligned = true;
  }

  return {
    market,
    exchange,
    currency,
    symbol,
    name,
    sector,
    price: round2(last.close),
    prevClose: round2(prev.close),
    changePct,
    gapPct,
    intradaySwingPct,
    volume: Math.round(last.volume),
    avgVolume20,
    volumeRatio,
    rsi14,
    macdLine: macd.macdLine,
    macdSignal: macd.signalLine,
    macdHistogram: macd.histogram,
    ema20: round2(ema20Arr[ema20Arr.length - 1] ?? last.close),
    ema50: round2(ema50Arr[ema50Arr.length - 1] ?? last.close),
    ema200: round2(ema200Arr[ema200Arr.length - 1] ?? last.close),
    atr14,
    momentumDirection,
    momentumAligned,
    triggers,
    dataSource,
  };
}

export function detectSupportResistance(candles: Candle[]): {
  supports: number[];
  resistances: number[];
} {
  const recent = candles.slice(-40);
  if (recent.length === 0) return { supports: [], resistances: [] };
  const lastClose = recent[recent.length - 1].close;

  const swingLows: number[] = [];
  const swingHighs: number[] = [];

  for (let i = 2; i < recent.length - 2; i++) {
    const low = recent[i].low;
    const high = recent[i].high;
    if (
      low <= recent[i - 1].low &&
      low <= recent[i - 2].low &&
      low <= recent[i + 1].low &&
      low <= recent[i + 2].low
    ) {
      swingLows.push(round2(low));
    }
    if (
      high >= recent[i - 1].high &&
      high >= recent[i - 2].high &&
      high >= recent[i + 1].high &&
      high >= recent[i + 2].high
    ) {
      swingHighs.push(round2(high));
    }
  }

  const below = swingLows.filter((v) => v < lastClose).sort((a, b) => b - a);
  const above = swingHighs.filter((v) => v > lastClose).sort((a, b) => a - b);

  const minLow = round2(Math.min(...recent.map((c) => c.low)));
  const maxHigh = round2(Math.max(...recent.map((c) => c.high)));

  const supports = Array.from(
    new Set([below[0] ?? round2(lastClose * 0.965), below[1] ?? minLow])
  )
    .filter((v) => v < lastClose)
    .sort((a, b) => b - a)
    .slice(0, 2);

  const resistances = Array.from(
    new Set([above[0] ?? round2(lastClose * 1.045), above[1] ?? round2(Math.max(maxHigh, lastClose * 1.08))])
  )
    .filter((v) => v > lastClose)
    .sort((a, b) => a - b)
    .slice(0, 2);

  return {
    supports: supports.length > 0 ? supports : [round2(lastClose * 0.96)],
    resistances: resistances.length > 0 ? resistances : [round2(lastClose * 1.05)],
  };
}

export function analyzeTimeframeTrend(
  timeframe: Timeframe,
  candles: Candle[],
  referenceDirection: SignalDirection
): TimeframeTrend {
  const closes = candles.map((c) => c.close);
  const last = closes[closes.length - 1] ?? 0;
  const ema20 = calculateEMA(closes, Math.min(20, closes.length));
  const ema50 = calculateEMA(closes, Math.min(50, closes.length));
  const e20 = ema20[ema20.length - 1] ?? last;
  const e50 = ema50[ema50.length - 1] ?? last;

  let trend: SignalDirection = 'NEUTRAL';
  let structure = '區間箱體整理，等待表態';

  if (last > e20 && e20 > e50 * 0.998) {
    trend = 'BULLISH';
    structure = 'Higher High / Higher Low 多頭排列';
  } else if (last < e20 && e20 < e50 * 1.002) {
    trend = 'BEARISH';
    structure = 'Lower High / Lower Low 空頭壓制';
  }

  return {
    timeframe,
    trend,
    structure,
    keyLevel: round2(e20),
    aligned: trend === referenceDirection && trend !== 'NEUTRAL',
  };
}
