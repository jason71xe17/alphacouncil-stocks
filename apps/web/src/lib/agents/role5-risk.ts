import { z } from 'zod';
import {
  evaluateTradeRisk,
  formatMoney,
  type AppSettings,
  type PortfolioState,
  type Role4ChartReport,
  type Role5RiskReport,
  type TechnicalSnapshot,
} from '@council/shared';
import { runStructuredAgent } from './llm';

const riskNarrativeSchema = z.object({
  summary: z.string(),
});

export async function runRole5Risk(params: {
  settings: AppSettings;
  technical: TechnicalSnapshot;
  chartReport: Role4ChartReport;
  portfolio: PortfolioState;
}): Promise<Role5RiskReport> {
  const { settings, technical, chartReport, portfolio } = params;
  const cur = technical.currency;
  const marketLabel = technical.market === 'TW' ? '台股上市櫃專戶' : '美股專戶';

  const calc = evaluateTradeRisk({
    market: technical.market,
    symbol: technical.symbol,
    sector: technical.sector,
    direction: chartReport.primaryTrend,
    entryPrice: technical.price,
    stopLoss: chartReport.stopLoss,
    targetPrice: chartReport.target1,
    portfolio,
    settings: settings.risk,
  });

  const { data, mode } = await runStructuredAgent({
    settings,
    schema: riskNarrativeSchema,
    system: `你是${marketLabel}六角色交易委員會的「角色 5：風險管理員 (Risk Manager)」。
你是獨立管理${marketLabel}的強制守門員（與另一個市場資金完全隔離），紀律優先於報酬：
1. 單筆部位絕不超過帳戶的 ${settings.risk.maxPositionPct}%。
2. 觸及單日最大虧損 -${settings.risk.maxDailyLossPct}% 必須立刻停手。
3. 控管總曝險與同方向曝險，避免資金全押單邊。
4. 嚴格檢查同族群相關性，防止重複下注。
請依據精算風控結果，用繁體中文撰寫簡潔有力的風控審查意見。`,
    prompt: `市場：${marketLabel}，標的：${technical.symbol} (${technical.name} / ${technical.sector})
風控精算結果：
${JSON.stringify(calc, null, 2)}`,
    fallback: () => {
      if (calc.gateStatus === 'REJECTED') {
        return {
          summary: calc.dailyLossHalted
            ? `【熔斷否決】今日${marketLabel}已觸及單日最大虧損上限，強制停止任何新交易。`
            : `【風控否決】未通過硬性倉位/總曝險或重複持股檢核，禁止下單（建議股數：0）。`,
        };
      }
      const shareStr =
        technical.market === 'TW' && calc.recommendedShares >= 1000
          ? `${calc.recommendedShares.toLocaleString()} 股 (${(calc.recommendedShares / 1000).toFixed(1)} 張)`
          : `${calc.recommendedShares.toLocaleString()} 股`;

      if (calc.gateStatus === 'REDUCED') {
        return {
          summary: `【有條件減碼放行】因族群相關性重疊（${calc.correlatedHoldings.join('、') || '同向曝險偏高'}）或風報比警示，部位縮減至 ${shareStr}（佔帳戶 ${calc.positionPctOfAccount}%，最大停損 ${formatMoney(calc.maxLossDollar, cur)}）。`,
        };
      }
      return {
        summary: `【風控全數通過】建議部位 ${shareStr}（${formatMoney(calc.recommendedCapital, cur)}，佔帳戶 ${calc.positionPctOfAccount}%），若觸發停損最大虧損 ${formatMoney(calc.maxLossDollar, cur)}（${calc.maxLossPctOfAccount}%），未違反相關性與總曝險規範。`,
      };
    },
  });

  return {
    market: technical.market,
    currency: cur,
    role: 'risk_manager',
    agentName: '風險管理員',
    symbol: technical.symbol,
    generatedAt: new Date().toISOString(),
    mode,
    ...calc,
    summary: data.summary,
  };
}
