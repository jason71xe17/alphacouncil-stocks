import { z } from 'zod';
import {
  analyzeTimeframeTrend,
  detectSupportResistance,
  formatPrice,
  round2,
  type AppSettings,
  type Candle,
  type Role4ChartReport,
  type TechnicalSnapshot,
  type Timeframe,
} from '@council/shared';
import { runStructuredAgent } from './llm';

const chartSchema = z.object({
  marketStructure: z.string(),
  invalidationCondition: z.string(),
  verdict: z.enum(['PASS', 'CAUTION', 'FAIL']),
  summary: z.string(),
});

export async function runRole4Chart(params: {
  settings: AppSettings;
  technical: TechnicalSnapshot;
  candlesByTimeframe: Record<Timeframe, Candle[]>;
}): Promise<Role4ChartReport> {
  const { settings, technical, candlesByTimeframe } = params;
  const dailyCandles = candlesByTimeframe['1d'];
  const { supports, resistances } = detectSupportResistance(dailyCandles);

  const primaryTrend = technical.momentumDirection;
  const timeframes: Timeframe[] = ['15m', '1h', '1d', '1w'];
  const multiTimeframe = timeframes.map((tf) =>
    analyzeTimeframeTrend(tf, candlesByTimeframe[tf], primaryTrend)
  );
  const alignedCount = multiTimeframe.filter((t) => t.aligned).length;
  const mtfAligned = alignedCount >= 3;

  const atr = Math.max(technical.atr14, technical.price * 0.015);
  const isShort = primaryTrend === 'BEARISH';
  const cur = technical.currency;

  const entryLow = round2(
    isShort ? technical.price * 0.996 : Math.max(technical.ema20, technical.price - atr * 0.45)
  );
  const entryHigh = round2(isShort ? technical.price + atr * 0.4 : technical.price * 1.006);

  const stopLoss = round2(
    isShort
      ? Math.max(resistances[0] ?? technical.price + atr * 1.4, technical.price + atr * 1.25)
      : Math.min(supports[0] ?? technical.price - atr * 1.4, technical.price - atr * 1.25)
  );

  const riskDist = Math.max(Math.abs(technical.price - stopLoss), atr);
  const target1 = round2(
    isShort ? technical.price - riskDist * 2.2 : technical.price + riskDist * 2.2
  );
  const target2 = round2(
    isShort ? technical.price - riskDist * 3.4 : technical.price + riskDist * 3.4
  );
  const riskRewardRatio = round2(Math.abs(target1 - technical.price) / Math.max(riskDist, 0.01));

  const { data, mode } = await runStructuredAgent({
    settings,
    schema: chartSchema,
    system: `你是${technical.market === 'TW' ? '台股上市櫃' : '美股'}六角色交易委員會的「角色 4：圖表分析員 (Chart Analyst)」。
你的職責：
1. 判斷趨勢方向與市場結構（HH/HL、LH/LL、箱體整理）。
2. 標出關鍵支撐、壓力、進場區間、停損價、目標價與明確的「計畫失效條件」。
3. 透過 15m / 1H / 1D / 1W 多時間週期交叉確認，避免看錯級別。
4. 全程使用繁體中文，條理清晰。`,
    prompt: `標的：${technical.symbol} (${technical.name})，現價 ${formatPrice(technical.price, cur)}，EMA20 ${formatPrice(technical.ema20, cur)}，EMA50 ${formatPrice(technical.ema50, cur)}，ATR14 ${formatPrice(atr, cur)}
主趨勢判定：${primaryTrend}
支撐位：${supports.join(', ')}；壓力位：${resistances.join(', ')}
計算之交易計畫：進場區間 ${formatPrice(entryLow, cur)} - ${formatPrice(entryHigh, cur)}，停損 ${formatPrice(stopLoss, cur)}，目標 T1 ${formatPrice(target1, cur)} / T2 ${formatPrice(target2, cur)}，風報比 1:${riskRewardRatio}
多週期掃描結果：
${JSON.stringify(multiTimeframe, null, 2)}

請評估市場結構、明確的計畫失效條件、關卡判定（PASS/CAUTION/FAIL）與摘要。`,
    fallback: () => {
      const verdict: 'PASS' | 'CAUTION' | 'FAIL' =
        primaryTrend === 'NEUTRAL'
          ? 'FAIL'
          : mtfAligned && riskRewardRatio >= settings.risk.minRiskRewardRatio
            ? 'PASS'
            : 'CAUTION';

      return {
        marketStructure:
          primaryTrend === 'BULLISH'
            ? `日線站穩 EMA20 (${formatPrice(technical.ema20, cur)}) 與 EMA50 (${formatPrice(technical.ema50, cur)}) 之上，形成 Higher High / Higher Low 多頭推升結構。`
            : primaryTrend === 'BEARISH'
              ? `日線跌破關鍵均線且受壓於 EMA20 (${formatPrice(technical.ema20, cur)}) 下方，呈 Lower High / Lower Low 空頭排列。`
              : `均線糾結於區間中軸，缺乏明確趨勢方向，容易雙巴。`,
        invalidationCondition: isShort
          ? `若日線收盤重新站回壓力位 ${formatPrice(stopLoss, cur)} 之上且量能放大，空方結構即刻失效並嚴格停損。`
          : `若日線收盤跌破關鍵支撐 ${formatPrice(stopLoss, cur)} 且跌破 EMA20，代表突破假訊號，計畫失效立即離場。`,
        verdict,
        summary: `${alignedCount}/4 個時間週期同向共振（${mtfAligned ? '級別一致' : '短長週期仍有分歧'}），預期風報比 1:${riskRewardRatio}。`,
      };
    },
  });

  return {
    market: technical.market,
    role: 'chart_analyst',
    agentName: '圖表分析員',
    symbol: technical.symbol,
    generatedAt: new Date().toISOString(),
    mode,
    primaryTrend,
    marketStructure: data.marketStructure,
    multiTimeframe,
    mtfAligned,
    supportLevels: supports,
    resistanceLevels: resistances,
    entryZone: { low: Math.min(entryLow, entryHigh), high: Math.max(entryLow, entryHigh) },
    stopLoss,
    target1,
    target2,
    riskRewardRatio,
    invalidationCondition: data.invalidationCondition,
    verdict: data.verdict,
    summary: data.summary,
  };
}
