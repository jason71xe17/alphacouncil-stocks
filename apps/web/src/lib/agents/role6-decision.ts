import { z } from 'zod';
import {
  formatPrice,
  type AppSettings,
  type CrossCheckRow,
  type FinalAction,
  type Role1ScannerReport,
  type Role2NewsReport,
  type Role3SentimentReport,
  type Role4ChartReport,
  type Role5RiskReport,
  type Role6DecisionReport,
} from '@council/shared';
import { runStructuredAgent } from './llm';

const decisionSchema = z.object({
  action: z.enum(['BUY', 'SHORT', 'REDUCE_SIZE_BUY', 'REDUCE_SIZE_SHORT', 'WATCH', 'PASS']),
  confidence: z.number().min(0).max(100),
  positionSizeMultiplier: z.number().min(0).max(1),
  entryPricePlan: z.string(),
  reasoning: z.string(),
  executionChecklist: z.array(z.string()).min(2).max(5),
  ruleFeedbackSuggestion: z.string(),
});

export async function runRole6Decision(params: {
  settings: AppSettings;
  role1: Role1ScannerReport;
  role2: Role2NewsReport;
  role3: Role3SentimentReport;
  role4: Role4ChartReport;
  role5: Role5RiskReport;
}): Promise<Role6DecisionReport> {
  const { settings, role1, role2, role3, role4, role5 } = params;
  const sel = role1.selectedCandidate;
  const symbol = sel.symbol;
  const cur = sel.currency;
  const marketLabel = sel.market === 'TW' ? '台股上市櫃' : '美股';

  const scannerVerdict: 'PASS' | 'CAUTION' | 'FAIL' = sel.passedFilter
    ? 'PASS'
    : sel.score >= 55
      ? 'CAUTION'
      : 'FAIL';

  const crossCheckMatrix: CrossCheckRow[] = [
    {
      dimension: '機會掃描',
      verdict: scannerVerdict,
      keyFinding: `量比 ${sel.volumeRatio}x，RSI+MACD ${sel.momentumAligned ? '同向' : '分歧'}（${sel.score} 分）`,
    },
    {
      dimension: '新聞催化',
      verdict: role2.verdict,
      keyFinding: `傾向 ${role2.overallBias}，催化強度 ${role2.catalystStrength}/100`,
    },
    {
      dimension: '市場情緒',
      verdict: role3.verdict,
      keyFinding: role3.isHype
        ? `標記炒作！熱度 +${role3.buzzChangePct}% 但量能未跟上`
        : `分數 ${role3.sentimentScore}/100，${role3.narrativeStage}`,
    },
    {
      dimension: '圖表結構',
      verdict: role4.verdict,
      keyFinding: `主趨勢 ${role4.primaryTrend}，風報比 1:${role4.riskRewardRatio}，多週期${role4.mtfAligned ? '共振' : '分歧'}`,
    },
    {
      dimension: '風險控管',
      verdict: role5.verdict,
      keyFinding: `閘門 ${role5.gateStatus}，建議 ${role5.recommendedShares.toLocaleString()} 股 (${role5.positionPctOfAccount}%)`,
    },
  ];

  const failedLinks = crossCheckMatrix
    .filter((r) => r.verdict === 'FAIL')
    .map((r) => r.dimension);
  const cautionLinks = crossCheckMatrix
    .filter((r) => r.verdict === 'CAUTION')
    .map((r) => r.dimension);

  const hardBlock =
    role5.gateStatus === 'REJECTED' ||
    role3.isHype ||
    role4.riskRewardRatio < settings.risk.minRiskRewardRatio ||
    failedLinks.length > 0;

  const isShort = role4.primaryTrend === 'BEARISH';

  let deterministicAction: FinalAction = 'PASS';
  let deterministicMultiplier = 0;
  let deterministicConfidence = 42;

  if (hardBlock) {
    deterministicAction =
      role5.dailyLossHalted || role3.isHype || failedLinks.length >= 2 ? 'PASS' : 'WATCH';
    deterministicMultiplier = 0;
    deterministicConfidence = Math.max(18, 45 - failedLinks.length * 12);
  } else if (cautionLinks.length > 0 || role5.gateStatus === 'REDUCED') {
    deterministicAction = isShort ? 'REDUCE_SIZE_SHORT' : 'REDUCE_SIZE_BUY';
    deterministicMultiplier = 0.5;
    deterministicConfidence = 68;
  } else {
    deterministicAction = isShort ? 'SHORT' : 'BUY';
    deterministicMultiplier = 1.0;
    deterministicConfidence = 86;
  }

  const { data, mode } = await runStructuredAgent({
    settings,
    schema: decisionSchema,
    system: `你是${marketLabel}六角色交易委員會的「角色 6：最終決策員 (Final Decision Maker)」。
你的核心鐵律：
1. 必須收齊前五個角色報告後才做決定，交叉比對機會、消息、情緒、圖表與風控。
2. 任一關鍵環節 FAIL（例如風控拒絕、市場情緒員標記炒作、或風報比低於 1:${settings.risk.minRiskRewardRatio}）就必須放棄(PASS)或觀察(WATCH)，絕不硬做！
3. 若有環節為 CAUTION（警示）或相關性重疊，必須縮小部位（REDUCE_SIZE_BUY / REDUCE_SIZE_SHORT，multiplier = 0.5）。
4. 每筆決策皆會寫入${marketLabel}專屬決策日誌，請提出具體可執行的「規則修正建議 (ruleFeedbackSuggestion)」供未來迭代。
5. 全程使用繁體中文。`,
    prompt: `市場：${marketLabel}，標的：${symbol} (${sel.name})
前五角色交叉檢核表：
${JSON.stringify(crossCheckMatrix, null, 2)}

硬性紀律基準（不可放寬於此）：
- 系統基準動作：${deterministicAction}
- 風險管理員核准上限股數：${role5.recommendedShares} 股
- 進場區間：${formatPrice(role4.entryZone.low, cur)} - ${formatPrice(role4.entryZone.high, cur)}
- 停損價：${formatPrice(role4.stopLoss, cur)}，目標價 T1：${formatPrice(role4.target1, cur)}，風報比：1:${role4.riskRewardRatio}

各角色摘要：
- 角色1(掃描)：${sel.rationale}
- 角色2(新聞)：${role2.summary}
- 角色3(情緒)：${role3.summary}
- 角色4(圖表)：${role4.summary}
- 角色5(風控)：${role5.summary}

請產出最終裁決報告。`,
    fallback: () => ({
      action: deterministicAction,
      confidence: deterministicConfidence,
      positionSizeMultiplier: deterministicMultiplier,
      entryPricePlan:
        deterministicMultiplier > 0
          ? `分批於 ${formatPrice(role4.entryZone.low, cur)} ~ ${formatPrice(role4.entryZone.high, cur)} 區間承接，跌破 ${formatPrice(role4.stopLoss, cur)} 無條件停損。`
          : `暫不進場；需待未通過環節（${failedLinks.join('、') || '風報比與量能'}）改善後重新評估。`,
      reasoning:
        deterministicMultiplier === 1
          ? `五關全數達標：${symbol} (${sel.name}) 具備 ${sel.volumeRatio}x 真實放量與動能共振、基本面消息同步催化、社群無虛假炒作、多週期結構清晰且風報比達 1:${role4.riskRewardRatio}，依風控上限執行標準部位。`
          : deterministicMultiplier > 0
            ? `主要方向成立，但「${cautionLinks.join('、') || '部位相關性'}」出現警示訊號。遵循委員會紀律縮小為半倉執行，並嚴守 ${formatPrice(role4.stopLoss, cur)} 停損底線。`
            : `交叉比對發現關鍵缺陷（${failedLinks.join('、') || '風控/風報比未達門檻'}）。依「任一環節不合格即縮小或放棄」原則，本次選擇 ${deterministicAction} 以保護${marketLabel}資金曲線。`,
      executionChecklist: [
        `確認進場價格落於 ${formatPrice(role4.entryZone.low, cur)} - ${formatPrice(role4.entryZone.high, cur)} 區間內，不盲目追價。`,
        `開倉同時設定停損條件 ${formatPrice(role4.stopLoss, cur)}（失效條件：${role4.invalidationCondition}）。`,
        `抵達第一目標價 ${formatPrice(role4.target1, cur)} 時減碼 50% 並將停損移至保本價。`,
      ],
      ruleFeedbackSuggestion: role3.isHype
        ? '保留「熱度暴增 + 量比 < 1.35x 即一票否決」條款，並於 5 個交易日後追蹤被否決標的走勢驗證防呆勝率。'
        : role5.correlationWarning
          ? `檢視 ${sel.sector} 族群總曝險，考慮為同產業設定合併停損預算上限。`
          : '記錄進場後 3 日與 10 日最大浮盈/浮虧 (MFE/MAE)，微調進場區間寬度與 T1 停利比例。',
    }),
  });

  let finalAction: FinalAction = data.action;
  let finalMultiplier = data.positionSizeMultiplier;
  if (hardBlock) {
    finalAction = deterministicAction;
    finalMultiplier = 0;
  } else if (role5.gateStatus === 'REDUCED' || cautionLinks.length > 0) {
    finalMultiplier = Math.min(finalMultiplier, 0.5);
    if (finalAction === 'BUY') finalAction = 'REDUCE_SIZE_BUY';
    if (finalAction === 'SHORT') finalAction = 'REDUCE_SIZE_SHORT';
  }

  const finalShares = Math.floor(role5.recommendedShares * finalMultiplier);

  return {
    market: sel.market,
    currency: cur,
    role: 'final_decision',
    agentName: '最終決策員',
    symbol,
    generatedAt: new Date().toISOString(),
    mode,
    action: finalAction,
    confidence: data.confidence,
    positionSizeMultiplier: finalMultiplier,
    finalShares,
    entryPricePlan: data.entryPricePlan,
    stopLoss: role4.stopLoss,
    targetPrice: role4.target1,
    riskRewardRatio: role4.riskRewardRatio,
    crossCheckMatrix,
    failedLinks,
    reasoning: data.reasoning,
    executionChecklist: data.executionChecklist,
    ruleFeedbackSuggestion: data.ruleFeedbackSuggestion,
  };
}
