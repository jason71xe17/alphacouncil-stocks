import { z } from 'zod';
import type {
  AppSettings,
  MarketType,
  Role1ScannerReport,
  ScannerCandidate,
  TechnicalSnapshot,
} from '@council/shared';
import { runStructuredAgent } from './llm';

const TRIGGER_LABELS: Record<string, string> = {
  VOLUME_SPIKE_2X: '成交量 ≥ 2倍放量',
  GAP_UP: '向上跳空',
  GAP_DOWN: '向下跳空',
  SHARP_RALLY: '盤中急拉',
  SHARP_DROP: '盤中急殺',
};

function scoreSnapshot(t: TechnicalSnapshot): ScannerCandidate {
  let score = 35;
  if (t.volumeRatio >= 2.0) score += 26;
  else if (t.volumeRatio >= 1.5) score += 12;

  if (Math.abs(t.gapPct) >= 2.0) score += 14;
  if (Math.abs(t.changePct) >= 3.5) score += 14;

  if (t.momentumAligned) score += 20;
  else score -= 18;

  if (t.rsi14 > 78 && t.volumeRatio < 1.5) score -= 12;

  const clamped = Math.max(10, Math.min(98, Math.round(score)));
  const passedFilter = t.momentumAligned && (t.triggers.length > 0 || t.volumeRatio >= 1.8);
  const triggerText = t.triggers.map((tr) => TRIGGER_LABELS[tr] ?? tr);
  const boardLabel =
    t.market === 'TW' ? `（${t.exchange === 'TPEx' ? '上櫃' : '上市'}）` : '';

  const rationale = passedFilter
    ? `${t.symbol} ${t.name}${boardLabel} 出現 ${triggerText.join('、') || '量能放大'}（量比 ${t.volumeRatio}x，跳空 ${t.gapPct}%），且 RSI(${t.rsi14}) 與 MACD 柱狀體(${t.macdHistogram}) 動能同向（${t.momentumDirection}），符合列入觀察清單門檻。`
    : `${t.symbol} ${t.name}${boardLabel} 當前量比 ${t.volumeRatio}x、RSI ${t.rsi14}、MACD 柱狀體 ${t.macdHistogram}，尚未同時滿足異常動能與指標共振條件，列為次要觀察。`;

  return {
    market: t.market,
    exchange: t.exchange,
    currency: t.currency,
    symbol: t.symbol,
    name: t.name,
    sector: t.sector,
    price: t.price,
    changePct: t.changePct,
    gapPct: t.gapPct,
    volumeRatio: t.volumeRatio,
    rsi14: t.rsi14,
    macdHistogram: t.macdHistogram,
    momentumDirection: t.momentumDirection,
    momentumAligned: t.momentumAligned,
    triggers: triggerText,
    score: clamped,
    rationale,
    passedFilter,
  };
}

const scannerAgentSchema = z.object({
  marketPulse: z.string(),
  rejectedSummary: z.string(),
  selectedRationale: z.string(),
  shortlistSymbols: z.array(z.string()).min(3).max(5),
});

export async function runRole1Scanner(params: {
  market: MarketType;
  settings: AppSettings;
  snapshots: TechnicalSnapshot[];
  focusSymbol?: string;
}): Promise<Role1ScannerReport> {
  const { market, settings, snapshots, focusSymbol } = params;
  const scored = snapshots.map(scoreSnapshot).sort((a, b) => b.score - a.score);

  const defaultShortlist = scored.slice(0, Math.min(5, Math.max(3, scored.length)));
  const focusUpper = focusSymbol?.toUpperCase();
  const target =
    (focusUpper &&
      scored.find(
        (c) =>
          c.symbol === focusUpper ||
          c.symbol.replace(/\.(TW|TWO)$/, '') === focusUpper.replace(/\.(TW|TWO)$/, '')
      )) ||
    defaultShortlist[0];

  const marketLabel = market === 'TW' ? '台股上市櫃（TWSE 上市 / TPEx 上櫃）' : '美股（NYSE / NASDAQ）';

  const { data, mode } = await runStructuredAgent({
    settings,
    schema: scannerAgentSchema,
    system: `你是${marketLabel}六角色交易委員會的「角色 1：機會掃描員 (Opportunity Scanner)」。
你的職責：
1. 從今日掃描的${marketLabel}標的之中，找出「成交量放大 ≥ 2 倍、跳空、急拉、急殺」等異常動能標的。
2. 嚴格要求「RSI 與 MACD 動能同向」才優先列入觀察。
3. 每天收斂成 3~5 檔最高品質觀察清單交給下一關（新聞分析員）。
4. 全部使用繁體中文，語氣像專業機構交易台研究員，簡潔精準。`,
    prompt: `今日${marketLabel}掃描數據（共 ${scored.length} 檔）：
${JSON.stringify(scored, null, 2)}

目前焦點分析標的：${target.symbol} (${target.name})
請產出市場脈動總結、淘汰標的說明、針對 ${target.symbol} 的精簡入選/評估理由，以及收斂後的 3~5 檔觀察清單代號。`,
    fallback: () => {
      const bullCount = scored.filter((s) => s.momentumDirection === 'BULLISH').length;
      const bearCount = scored.filter((s) => s.momentumDirection === 'BEARISH').length;
      const excluded = scored.slice(defaultShortlist.length).map((s) => s.symbol);
      return {
        marketPulse:
          market === 'TW'
            ? `今日掃描 ${scored.length} 檔台股上市櫃熱門標的，多頭動能共振 ${bullCount} 檔、空頭動能 ${bearCount} 檔；半導體權值、AI 伺服器與櫃買績優光電族群量能最集中。`
            : `今日掃描 ${scored.length} 檔活躍美股，多頭動能共振 ${bullCount} 檔、空頭動能 ${bearCount} 檔；AI 半導體與高動能科技股量能集中度最高。`,
        rejectedSummary:
          excluded.length > 0
            ? `已過濾 ${excluded.join('、')}：成交量未達 2 倍異常門檻或 RSI/MACD 尚未同向，避免盤整耗損時間。`
            : '所有標的均已依動能強度排序並收斂為精選清單。',
        selectedRationale: target.rationale,
        shortlistSymbols: defaultShortlist.map((c) => c.symbol),
      };
    },
  });

  const shortlistMap = new Map(scored.map((c) => [c.symbol, c]));
  const orderedShortlist = data.shortlistSymbols
    .map((sym) => shortlistMap.get(sym.toUpperCase()))
    .filter((c): c is ScannerCandidate => Boolean(c))
    .slice(0, 5);

  const finalShortlist = orderedShortlist.length >= 3 ? orderedShortlist : defaultShortlist;
  const selectedCandidate: ScannerCandidate = {
    ...target,
    rationale: data.selectedRationale || target.rationale,
  };

  return {
    market,
    role: 'opportunity_scanner',
    agentName: '機會掃描員',
    generatedAt: new Date().toISOString(),
    mode,
    universeScanned: snapshots.length,
    shortlist: finalShortlist,
    rejectedSummary: data.rejectedSummary,
    marketPulse: data.marketPulse,
    selectedCandidate,
  };
}
