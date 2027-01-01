import { round2 } from './indicators';
import {
  formatMoney,
  formatPrice,
  type MarketType,
  type PortfolioState,
  type RiskCheckItem,
  type RiskSettings,
  type SignalDirection,
} from './types';

export interface RiskEvaluationInput {
  market: MarketType;
  symbol: string;
  sector: string;
  direction: SignalDirection;
  entryPrice: number;
  stopLoss: number;
  targetPrice: number;
  portfolio: PortfolioState;
  settings: RiskSettings;
}

export interface DeterministicRiskCalculation {
  gateStatus: 'APPROVED' | 'REDUCED' | 'REJECTED';
  dailyLossHalted: boolean;
  recommendedShares: number;
  recommendedCapital: number;
  positionPctOfAccount: number;
  maxLossDollar: number;
  maxLossPctOfAccount: number;
  projectedTotalExposurePct: number;
  projectedSameDirectionPct: number;
  correlationWarning: boolean;
  correlatedHoldings: string[];
  checks: RiskCheckItem[];
  verdict: 'PASS' | 'CAUTION' | 'FAIL';
}

export function evaluateTradeRisk(input: RiskEvaluationInput): DeterministicRiskCalculation {
  const { market, symbol, sector, direction, entryPrice, stopLoss, targetPrice, portfolio, settings } =
    input;

  const currency = market === 'TW' ? 'TWD' : 'USD';
  const equity = Math.max(portfolio.accountEquity, 1);
  const tradeDir = direction === 'BEARISH' ? 'SHORT' : 'LONG';

  // 1. Daily Max Loss Circuit Breaker
  const totalDailyPnl = portfolio.realizedDailyPnl + portfolio.unrealizedPnl;
  const dailyLossPct = totalDailyPnl < 0 ? round2((Math.abs(totalDailyPnl) / equity) * 100) : 0;
  const dailyLossHalted = dailyLossPct >= settings.maxDailyLossPct;

  // 2. Single Position Size Limit (<= n% of account)
  const maxAllowedCapital = equity * (settings.maxPositionPct / 100);
  const riskPerShare = Math.max(Math.abs(entryPrice - stopLoss), entryPrice * 0.01);
  const maxRiskDollar = equity * Math.min(0.01, settings.maxDailyLossPct / 200);
  const sharesByRisk = Math.floor(maxRiskDollar / riskPerShare);
  const sharesByCap = Math.floor(maxAllowedCapital / Math.max(entryPrice, 0.01));
  let recommendedShares = Math.max(0, Math.min(sharesByRisk, sharesByCap));

  // For TW stocks: if >= 1000 shares, round cleanly to 100-share increments (零股/整張皆支援)
  if (market === 'TW' && recommendedShares >= 1000) {
    recommendedShares = Math.floor(recommendedShares / 100) * 100;
  }

  // 3. Existing Exposure & Directional Exposure (isolated to this market's portfolio)
  const currentTotalNotional = portfolio.positions.reduce(
    (sum, p) => sum + Math.abs(p.shares * p.currentPrice),
    0
  );
  const currentSameDirNotional = portfolio.positions
    .filter((p) => p.direction === tradeDir)
    .reduce((sum, p) => sum + Math.abs(p.shares * p.currentPrice), 0);

  // 4. Sector / Correlation Check
  const correlatedPositions = portfolio.positions.filter(
    (p) => p.sector === sector || p.symbol === symbol
  );
  const correlatedHoldings = correlatedPositions.map((p) => `${p.symbol} (${p.sector})`);
  const correlationWarning = correlatedPositions.length >= settings.maxCorrelatedPositions;
  const duplicateSymbol = portfolio.positions.some((p) => p.symbol === symbol);

  if (correlationWarning && recommendedShares > 0) {
    recommendedShares = Math.floor(recommendedShares * 0.5);
  }

  const recommendedCapital = round2(recommendedShares * entryPrice);
  const positionPctOfAccount = round2((recommendedCapital / equity) * 100);
  const maxLossDollar = round2(recommendedShares * riskPerShare);
  const maxLossPctOfAccount = round2((maxLossDollar / equity) * 100);

  const projectedTotalExposurePct = round2(
    ((currentTotalNotional + recommendedCapital) / equity) * 100
  );
  const projectedSameDirectionPct = round2(
    ((currentSameDirNotional + recommendedCapital) / equity) * 100
  );

  const rewardPerShare = Math.abs(targetPrice - entryPrice);
  const rr = riskPerShare > 0 ? round2(rewardPerShare / riskPerShare) : 0;

  const sharesLabel =
    market === 'TW' && recommendedShares >= 1000
      ? `${recommendedShares.toLocaleString()} 股 (${(recommendedShares / 1000).toFixed(1)} 張)`
      : `${recommendedShares.toLocaleString()} 股`;

  const checks: RiskCheckItem[] = [
    {
      rule: '單日最大虧損熔斷',
      passed: !dailyLossHalted,
      actual: `${totalDailyPnl >= 0 ? '+' : ''}${formatMoney(totalDailyPnl, currency)} (${dailyLossPct}%)`,
      limit: `最大虧損 -${settings.maxDailyLossPct}%`,
      detail: dailyLossHalted
        ? `已觸及${market === 'TW' ? '台股' : '美股'}帳戶單日最大虧損線，強制全面停止開新倉！`
        : '單日損益在安全區間內，允許評估新交易。',
    },
    {
      rule: `單筆部位上限 (≤ ${settings.maxPositionPct}%)`,
      passed: positionPctOfAccount <= settings.maxPositionPct && recommendedShares > 0,
      actual: `${positionPctOfAccount}% (${formatMoney(recommendedCapital, currency)} / ${sharesLabel})`,
      limit: `≤ ${settings.maxPositionPct}% (${formatMoney(maxAllowedCapital, currency)})`,
      detail: `依停損距 ${formatPrice(round2(riskPerShare), currency)} 反推，最大潛在停損為 ${formatMoney(maxLossDollar, currency)} (${maxLossPctOfAccount}%)。`,
    },
    {
      rule: '總曝險控管',
      passed: projectedTotalExposurePct <= settings.maxTotalExposurePct,
      actual: `${projectedTotalExposurePct}%`,
      limit: `≤ ${settings.maxTotalExposurePct}%`,
      detail:
        projectedTotalExposurePct <= settings.maxTotalExposurePct
          ? '加入本筆後整體帳戶槓桿與曝險仍在控管內。'
          : '總曝險超過警戒上限，禁止繼續放大倉位。',
    },
    {
      rule: '同方向資金集中度',
      passed: projectedSameDirectionPct <= settings.maxSameDirectionPct,
      actual: `${tradeDir} ${projectedSameDirectionPct}%`,
      limit: `≤ ${settings.maxSameDirectionPct}%`,
      detail:
        projectedSameDirectionPct <= settings.maxSameDirectionPct
          ? '多空方向未過度單邊押注。'
          : '單一方向曝險過高，需縮小部位或先減碼既有同向持股。',
    },
    {
      rule: '部位相關性檢查',
      passed: !correlationWarning && !duplicateSymbol,
      actual:
        correlatedHoldings.length > 0
          ? `${correlatedHoldings.length} 檔重疊 (${correlatedHoldings.join(', ')})`
          : `無同族群重疊 (${sector})`,
      limit: `同族群 < ${settings.maxCorrelatedPositions} 檔且不重複加碼`,
      detail: duplicateSymbol
        ? `已持有 ${symbol}，避免重複下注。`
        : correlationWarning
          ? `帳戶已有 ${correlatedHoldings.length} 檔 ${sector} 高度相關部位，建議減半倉位或放棄。`
          : '與現有持倉相關性低，具分散效果。',
    },
    {
      rule: '最低風險報酬比門檻',
      passed: rr >= settings.minRiskRewardRatio,
      actual: `1 : ${rr}`,
      limit: `≥ 1 : ${settings.minRiskRewardRatio}`,
      detail:
        rr >= settings.minRiskRewardRatio
          ? '風險報酬比符合紀律門檻。'
          : '風報比不足，長期期望值偏低。',
    },
  ];

  const hardReject =
    dailyLossHalted ||
    duplicateSymbol ||
    projectedTotalExposurePct > settings.maxTotalExposurePct ||
    direction === 'NEUTRAL' ||
    recommendedShares === 0;

  const softReduce =
    !hardReject &&
    (correlationWarning ||
      projectedSameDirectionPct > settings.maxSameDirectionPct ||
      rr < settings.minRiskRewardRatio);

  let gateStatus: 'APPROVED' | 'REDUCED' | 'REJECTED' = 'APPROVED';
  let verdict: 'PASS' | 'CAUTION' | 'FAIL' = 'PASS';

  if (hardReject) {
    gateStatus = 'REJECTED';
    verdict = 'FAIL';
    recommendedShares = 0;
  } else if (softReduce) {
    gateStatus = 'REDUCED';
    verdict = 'CAUTION';
  }

  return {
    gateStatus,
    dailyLossHalted,
    recommendedShares,
    recommendedCapital: round2(recommendedShares * entryPrice),
    positionPctOfAccount: round2(((recommendedShares * entryPrice) / equity) * 100),
    maxLossDollar: round2(recommendedShares * riskPerShare),
    maxLossPctOfAccount: round2(((recommendedShares * riskPerShare) / equity) * 100),
    projectedTotalExposurePct,
    projectedSameDirectionPct,
    correlationWarning,
    correlatedHoldings,
    checks,
    verdict,
  };
}
