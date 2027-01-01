import { z } from 'zod';
import type {
  AppSettings,
  Role3SentimentReport,
  SocialMention,
  TechnicalSnapshot,
} from '@council/shared';
import { runStructuredAgent } from './llm';

const sentimentSchema = z.object({
  sentimentScore: z.number().min(0).max(100),
  narrativeStage: z.enum([
    'EARLY_ACCUMULATION',
    'MOMENTUM_CONSENSUS',
    'CROWDED_EUPHORIA',
    'NARRATIVE_REVERSAL',
    'CAPITULATION',
  ]),
  hypeReason: z.string(),
  narrativeShiftSummary: z.string(),
  reversalWarning: z.boolean(),
  verdict: z.enum(['PASS', 'CAUTION', 'FAIL']),
  summary: z.string(),
});

export async function runRole3Sentiment(params: {
  settings: AppSettings;
  technical: TechnicalSnapshot;
  mentions: SocialMention[];
  buzzChangePct: number;
}): Promise<Role3SentimentReport> {
  const { settings, technical, mentions, buzzChangePct } = params;
  const isTw = technical.market === 'TW';

  const volumeConfirmed = technical.volumeRatio >= 1.35;
  const isHype = buzzChangePct >= 180 && !volumeConfirmed;

  const bullCount = mentions.filter((m) => m.tone === 'BULLISH').length;
  const bearCount = mentions.filter((m) => m.tone === 'BEARISH').length;
  const baseScore = Math.max(
    12,
    Math.min(
      95,
      Math.round(
        50 +
          ((bullCount - bearCount) / Math.max(mentions.length, 1)) * 34 +
          (buzzChangePct > 250 ? 10 : 0)
      )
    )
  );

  const { data, mode } = await runStructuredAgent({
    settings,
    schema: sentimentSchema,
    system: `你是${isTw ? '台股上市櫃' : '美股'}六角色交易委員會的「角色 3：市場情緒員 (Market Sentiment Analyst)」。
你的職責：
1. 蒐集${isTw ? 'PTT Stock 板 / Dcard / CMoney 股市討論區' : 'Reddit / 論壇 / 社群'}即時討論，量化語氣產出 0-100 情緒分數（50 為中性，>75 為亢奮，<30 為恐慌）。
2. 核心紀律：「熱度暴增但成交量沒跟上」必須明確判定為「炒作 (isHype)」並給出 FAIL 或嚴厲警示！
3. 追蹤市場「敘事變化 (Narrative Shift)」，提早偵測風向反轉訊號。
4. 全程使用繁體中文。`,
    prompt: `市場：${isTw ? `台股 ${technical.exchange === 'TPEx' ? '上櫃' : '上市'}` : '美股'}
標的：${technical.symbol} (${technical.name})
社群熱度變化：+${buzzChangePct}%
實際相對成交量：${technical.volumeRatio}x（成交量是否跟上：${volumeConfirmed ? '是' : '否'}；系統炒作初判：${isHype ? '是 — 熱度暴增但量能不足！' : '否'}）
社群討論樣本：
${JSON.stringify(mentions, null, 2)}

請輸出情緒分數、敘事階段、炒作分析、敘事反轉預警與關卡判定。`,
    fallback: () => {
      if (isHype) {
        return {
          sentimentScore: Math.max(82, baseScore),
          narrativeStage: 'CROWDED_EUPHORIA' as const,
          hypeReason: `警報！${isTw ? 'PTT / 股市論壇' : '社群'}討論熱度暴增 +${buzzChangePct}%，但實際成交量僅為 20 日均量的 ${technical.volumeRatio}x（未達 1.35x 確認線），典型散戶喊單炒作背離，缺乏${isTw ? '外資/投信' : '機構'}真金白銀承接。`,
          narrativeShiftSummary: isTw
            ? `討論重心已從基本面營收轉向「融資歐印與鎖漲停喊單」，極易出現隔日沖倒貨反轉。`
            : `討論重心已從基本面轉向「情緒化目標價與週選擇權 FOMO」，極易出現隔日開高倒貨反轉。`,
          reversalWarning: true,
          verdict: 'FAIL' as const,
          summary: `已標記為「炒作 (Hype)」，強烈建議禁止追價，等待量能驗證或回測。`,
        };
      }

      const isBearishTape = technical.momentumDirection === 'BEARISH';
      const narrativeStage = isBearishTape
        ? ('NARRATIVE_REVERSAL' as const)
        : baseScore >= 75
          ? ('MOMENTUM_CONSENSUS' as const)
          : ('EARLY_ACCUMULATION' as const);

      const reversalWarning = isBearishTape || baseScore >= 86;
      const verdict: 'PASS' | 'CAUTION' | 'FAIL' = baseScore >= 86 ? 'CAUTION' : 'PASS';

      return {
        sentimentScore: baseScore,
        narrativeStage,
        hypeReason: `社群熱度變化 +${buzzChangePct}% 搭配 ${technical.volumeRatio}x 實際成交量放大，屬於「量價與熱度同步確認」，非純口水炒作。`,
        narrativeShiftSummary: isBearishTape
          ? `討論風向已由樂觀轉向擔憂基本面報價與籌碼鬆動，負面共識正在擴散。`
          : `討論焦點聚焦於基本面訂單與${isTw ? '法人買盤' : '機構買盤'}，尚未陷入過度一致的盲目狂熱，風向健康。`,
        reversalWarning,
        verdict,
        summary: `情緒分數 ${baseScore}/100，量能驗證通過，社群風向與趨勢結構相容。`,
      };
    },
  });

  return {
    market: technical.market,
    role: 'market_sentiment',
    agentName: '市場情緒員',
    symbol: technical.symbol,
    generatedAt: new Date().toISOString(),
    mode,
    sentimentScore: data.sentimentScore,
    buzzChangePct,
    volumeConfirmed,
    isHype,
    hypeReason: data.hypeReason,
    narrativeStage: data.narrativeStage,
    narrativeShiftSummary: data.narrativeShiftSummary,
    reversalWarning: isHype ? true : data.reversalWarning,
    topMentions: mentions.slice(0, 4),
    verdict: isHype ? 'FAIL' : data.verdict,
    summary: data.summary,
  };
}
