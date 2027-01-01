'use client';

import { useMemo, useState } from 'react';
import { calculateEMA, type Candle, type Role4ChartReport, type Timeframe } from '@council/shared';

interface CandlestickChartProps {
  symbol: string;
  currency?: 'USD' | 'TWD';
  candlesByTimeframe: Record<Timeframe, Candle[]>;
  chartReport?: Role4ChartReport;
}

const TIMEFRAMES: Array<{ key: Timeframe; label: string }> = [
  { key: '15m', label: '15分' },
  { key: '1h', label: '1小時' },
  { key: '1d', label: '日線' },
  { key: '1w', label: '週線' },
];

export function CandlestickChart({
  symbol,
  currency = 'USD',
  candlesByTimeframe,
  chartReport,
}: CandlestickChartProps) {
  const cur = currency === 'TWD' ? 'NT$' : '$';
  const [tf, setTf] = useState<Timeframe>('1d');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const candles = useMemo(() => (candlesByTimeframe[tf] ?? []).slice(-55), [candlesByTimeframe, tf]);

  const { minPrice, maxPrice, maxVol, ema20, ema50 } = useMemo(() => {
    if (candles.length === 0) {
      return { minPrice: 0, maxPrice: 100, maxVol: 1, ema20: [], ema50: [] };
    }
    const closes = candles.map((c) => c.close);
    const e20 = calculateEMA(closes, Math.min(20, closes.length));
    const e50 = calculateEMA(closes, Math.min(50, closes.length));

    let low = Math.min(...candles.map((c) => c.low));
    let high = Math.max(...candles.map((c) => c.high));

    if (chartReport && tf === '1d') {
      low = Math.min(low, chartReport.stopLoss, ...chartReport.supportLevels);
      high = Math.max(high, chartReport.target1, ...chartReport.resistanceLevels);
    }

    const pad = (high - low) * 0.08 || 1;
    return {
      minPrice: low - pad,
      maxPrice: high + pad,
      maxVol: Math.max(...candles.map((c) => c.volume), 1),
      ema20: e20,
      ema50: e50,
    };
  }, [candles, chartReport, tf]);

  const width = 920;
  const height = 360;
  const chartBottom = 275;
  const volTop = 290;
  const volBottom = 342;
  const padLeft = 14;
  const padRight = 76;
  const plotW = width - padLeft - padRight;

  const yOf = (price: number) => {
    const ratio = (price - minPrice) / Math.max(maxPrice - minPrice, 0.001);
    return chartBottom - ratio * (chartBottom - 20);
  };

  const xOf = (idx: number) => {
    if (candles.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (candles.length - 1)) * plotW;
  };

  const buildPolyline = (series: number[]) =>
    series.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');

  const hovered = hoverIdx !== null ? candles[hoverIdx] : candles[candles.length - 1];
  const barW = Math.max(4, Math.min(11, (plotW / Math.max(candles.length, 1)) * 0.65));

  const gridPrices = [0, 0.25, 0.5, 0.75, 1].map(
    (p) => minPrice + (maxPrice - minPrice) * p
  );

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-white">{symbol} 多週期技術結構圖</h3>
            <span className="rounded-md bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-300">
              EMA20 / EMA50 + 風控價位標註
            </span>
          </div>
          {hovered && (
            <div className="font-mono-num mt-1 flex flex-wrap gap-3 text-xs text-slate-400">
              <span>{new Date(hovered.timestamp).toLocaleDateString('zh-TW')}</span>
              <span>
                開 <strong className="text-slate-200">{cur}{hovered.open.toFixed(2)}</strong>
              </span>
              <span>
                高 <strong className="text-emerald-400">{cur}{hovered.high.toFixed(2)}</strong>
              </span>
              <span>
                低 <strong className="text-rose-400">{cur}{hovered.low.toFixed(2)}</strong>
              </span>
              <span>
                收 <strong className="text-white">{cur}{hovered.close.toFixed(2)}</strong>
              </span>
              <span>
                量 <strong className="text-cyan-300">{(hovered.volume / 1e6).toFixed(2)}M</strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#080e1c] p-1">
          {TIMEFRAMES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTf(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tf === t.key
                  ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[600px] select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Price Grid Lines */}
          {gridPrices.map((gp, i) => {
            const y = yOf(gp);
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#17233b"
                  strokeDasharray="3 3"
                />
                <text
                  x={width - padRight + 8}
                  y={y + 4}
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {cur}{gp.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Entry Zone Band (on 1D view) */}
          {chartReport && tf === '1d' && (
            <>
              <rect
                x={padLeft}
                y={yOf(chartReport.entryZone.high)}
                width={plotW}
                height={Math.max(4, yOf(chartReport.entryZone.low) - yOf(chartReport.entryZone.high))}
                fill="rgba(56, 189, 248, 0.12)"
              />
              {/* Target 1 */}
              <line
                x1={padLeft}
                y1={yOf(chartReport.target1)}
                x2={width - padRight}
                y2={yOf(chartReport.target1)}
                stroke="#10b981"
                strokeWidth="1.3"
                strokeDasharray="5 3"
              />
              <text
                x={padLeft + 6}
                y={yOf(chartReport.target1) - 4}
                fill="#34d399"
                fontSize="10"
                fontWeight="600"
              >
                目標價 T1 {cur}{chartReport.target1.toFixed(2)}
              </text>

              {/* Stop Loss */}
              <line
                x1={padLeft}
                y1={yOf(chartReport.stopLoss)}
                x2={width - padRight}
                y2={yOf(chartReport.stopLoss)}
                stroke="#f43f5e"
                strokeWidth="1.4"
                strokeDasharray="5 3"
              />
              <text
                x={padLeft + 6}
                y={yOf(chartReport.stopLoss) - 4}
                fill="#fb7185"
                fontSize="10"
                fontWeight="600"
              >
                停損價 SL {cur}{chartReport.stopLoss.toFixed(2)}
              </text>

              {/* Primary Support */}
              {chartReport.supportLevels[0] && (
                <line
                  x1={padLeft}
                  y1={yOf(chartReport.supportLevels[0])}
                  x2={width - padRight}
                  y2={yOf(chartReport.supportLevels[0])}
                  stroke="#0ea5e9"
                  strokeOpacity="0.65"
                  strokeDasharray="2 4"
                />
              )}

              {/* Primary Resistance */}
              {chartReport.resistanceLevels[0] && (
                <line
                  x1={padLeft}
                  y1={yOf(chartReport.resistanceLevels[0])}
                  x2={width - padRight}
                  y2={yOf(chartReport.resistanceLevels[0])}
                  stroke="#f59e0b"
                  strokeOpacity="0.7"
                  strokeDasharray="2 4"
                />
              )}
            </>
          )}

          {/* EMA Lines */}
          {ema50.length > 1 && (
            <polyline
              fill="none"
              stroke="#a855f7"
              strokeWidth="1.5"
              strokeOpacity="0.85"
              points={buildPolyline(ema50)}
            />
          )}
          {ema20.length > 1 && (
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.6"
              points={buildPolyline(ema20)}
            />
          )}

          {/* Candles & Volume Bars */}
          {candles.map((c, idx) => {
            const x = xOf(idx);
            const isUp = c.close >= c.open;
            const color = isUp ? '#10b981' : '#f43f5e';
            const bodyTop = yOf(Math.max(c.open, c.close));
            const bodyBottom = yOf(Math.min(c.open, c.close));
            const bodyH = Math.max(1.5, bodyBottom - bodyTop);
            const volH = ((c.volume / maxVol) * (volBottom - volTop));

            return (
              <g
                key={c.timestamp + idx}
                onMouseEnter={() => setHoverIdx(idx)}
                className="cursor-crosshair"
              >
                {/* Invisible hit strip */}
                <rect
                  x={x - barW}
                  y={16}
                  width={barW * 2}
                  height={volBottom - 16}
                  fill="transparent"
                />
                {hoverIdx === idx && (
                  <line
                    x1={x}
                    y1={16}
                    x2={x}
                    y2={volBottom}
                    stroke="#475569"
                    strokeDasharray="2 2"
                  />
                )}
                {/* Wick */}
                <line x1={x} y1={yOf(c.high)} x2={x} y2={yOf(c.low)} stroke={color} strokeWidth="1.3" />
                {/* Body */}
                <rect
                  x={x - barW / 2}
                  y={bodyTop}
                  width={barW}
                  height={bodyH}
                  fill={color}
                  rx="1"
                />
                {/* Volume */}
                <rect
                  x={x - barW / 2}
                  y={volBottom - volH}
                  width={barW}
                  height={Math.max(1, volH)}
                  fill={color}
                  fillOpacity="0.4"
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400" /> EMA20
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-purple-400" /> EMA50
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-sm bg-sky-400/25" /> 進場區間
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-emerald-400" /> 目標價
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-rose-500" /> 停損價
        </span>
      </div>
    </div>
  );
}
