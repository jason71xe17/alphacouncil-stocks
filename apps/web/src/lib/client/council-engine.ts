import {
  analyzeTimeframeTrend,
  buildTechnicalSnapshot,
  detectSupportResistance,
  evaluateTradeRisk,
  formatMoney,
  formatPrice,
  round2,
  type AnalyzedNewsItem,
  type AppSettings,
  type Candle,
  type CouncilPipelineRun,
  type CrossCheckRow,
  type DecisionJournalEntry,
  type ExchangeBoard,
  type FinalAction,
  type LLMProvider,
  type MarketType,
  type NewsCategory,
  type NewsImpact,
  type Role1ScannerReport,
  type Role2NewsReport,
  type Role3SentimentReport,
  type Role4ChartReport,
  type Role5RiskReport,
  type Role6DecisionReport,
  type ScannerCandidate,
  type SocialMention,
  type TechnicalSnapshot,
  type Timeframe,
} from '@council/shared';
import {
  generateDemoCandles,
  getDemoProfile,
  normalizeSymbolForMarket,
} from '../data/demo-market';
import {
  getClientPortfolio,
  getClientSettings,
  saveClientRun,
} from './storage';

interface SnapshotStockRecord {
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  symbol: string;
  name: string;
  sector: string;
  candlesByTimeframe: Record<Timeframe, Candle[]>;
  news?: Array<{ title: string; source: string; publishedAt: string; url?: string }>;
  social?: { mentions: SocialMention[]; buzzChangePct: number };
}

export interface MarketSnapshotPayload {
  generatedAt: string;
  liveSymbolCount: number;
  stocks: Record<string, SnapshotStockRecord>;
}

let cachedSnapshot: MarketSnapshotPayload | null = null;

export async function loadMarketSnapshot(): Promise<MarketSnapshotPayload | null> {
  if (cachedSnapshot) return cachedSnapshot;
  try {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    const res = await fetch(`${basePath}/market-data.json`, { cache: 'no-store' });
    if (!res.ok) return null;
    cachedSnapshot = (await res.json()) as MarketSnapshotPayload;
    return cachedSnapshot;
  } catch {
    return null;
  }
}

const TRIGGER_LABELS: Record<string, string> = {
  VOLUME_SPIKE_2X: '成交量 ≥ 2倍放量',
  GAP_UP: '向上跳空',
  GAP_DOWN: '向下跳空',
  SHARP_RALLY: '盤中急拉',
  SHARP_DROP: '盤中急殺',
};

function resolveStockBundle(
  rawSymbol: string,
  market: MarketType,
  snapshot: MarketSnapshotPayload | null,
  dataSource: AppSettings['dataSource']
): {
  technical: TechnicalSnapshot;
  candlesByTimeframe: Record<Timeframe, Candle[]>;
  rawNews: Array<{ title: string; source: string; publishedAt: string; url?: string }>;
  social: { mentions: SocialMention[]; buzzChangePct: number };
} {
  const norm = normalizeSymbolForMarket(rawSymbol, market);
  const profile = getDemoProfile(norm.symbol, market);
  const liveRec = dataSource === 'live_with_fallback' ? snapshot?.stocks?.[norm.symbol] : undefined;

  const candlesByTimeframe: Record<Timeframe, Candle[]> = liveRec
    ? liveRec.candlesByTimeframe
    : {
        '15m': generateDemoCandles(norm.symbol, '15m', market),
        '1h': generateDemoCandles(norm.symbol, '1h', market),
        '1d': generateDemoCandles(norm.symbol, '1d', market),
        '1w': generateDemoCandles(norm.symbol, '1w', market),
      };

  const technical = buildTechnicalSnapshot({
    market,
    exchange: liveRec?.exchange ?? norm.exchange,
    currency: market === 'TW' ? 'TWD' : 'USD',
    symbol: liveRec?.symbol ?? norm.symbol,
    name: liveRec?.name ?? profile.name,
    sector: liveRec?.sector ?? profile.sector,
    candles: candlesByTimeframe['1d'],
    dataSource: liveRec ? 'yahoo_live' : 'demo_fallback',
  });

  const rawNews =
    liveRec?.news && liveRec.news.length > 0
      ? liveRec.news
      : profile.demoNews.map((n) => ({
          title: n.title,
          source: n.source,
          publishedAt: n.publishedAt,
          url: n.url,
        }));

  const social =
    liveRec?.social && liveRec.social.mentions.length > 0
      ? liveRec.social
      : { mentions: profile.demoSocial, buzzChangePct: profile.buzzChangePct };

  return { technical, candlesByTimeframe, rawNews, social };
}

function scoreCandidate(t: TechnicalSnapshot): ScannerCandidate {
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
  const boardLabel = t.market === 'TW' ? `（${t.exchange === 'TPEx' ? '上櫃' : '上市'}）` : '';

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

function classifyHeadline(title: string): { category: NewsCategory; impact: NewsImpact } {
  const lower = title.toLowerCase();
  let category: NewsCategory = 'macro_sector';
  if (/earn|quarter|eps|revenue|profit|impressions|財報|營收|獲利|法說/.test(lower))
    category = 'earnings';
  else if (/fed|rate|inflation|yield|cpi|fomc|央行|利率|匯率|升息|降息/.test(lower))
    category = 'rate_policy';
  else if (/launch|unveil|product|chip|architecture|rack|發表|新機|晶片|產能|封裝/.test(lower))
    category = 'product_launch';
  else if (/guide|guidance|forecast|margin|sales|valuation|財測|毛利|本益比|展望|庫存/.test(lower))
    category = 'guidance';
  else if (/nhtsa|sec|doj|regulat|probe|lawsuit|tariff|監管|關稅|法規|處置/.test(lower))
    category = 'regulatory';

  let impact: NewsImpact = 'NEUTRAL';
  if (
    /beat|unveil|raises|expands|wins|milestone|ahead|strong|outperform|新高|上修|滿載|暢旺|回補|買超|調升/.test(
      lower
    )
  ) {
    impact = 'BULLISH';
  } else if (
    /below|pressure|cut|probe|requests|48x|warning|miss|drop|走跌|承壓|偏高|下修|賣超|利空/.test(
      lower
    )
  ) {
    impact = 'BEARISH';
  } else if (/minutes|stabilize|offsets|priced|不變|持穩|維持/.test(lower)) {
    impact = 'PRICED_IN';
  }
  return { category, impact };
}

interface BrowserLlmRefinement {
  newsSummary?: string;
  sentimentNarrative?: string;
  chartSummary?: string;
  decisionReasoning?: string;
  ruleFeedbackSuggestion?: string;
}

async function tryBrowserLlmRefinement(
  settings: AppSettings,
  contextPayload: Record<string, unknown>
): Promise<{ result: BrowserLlmRefinement | null; mode: 'llm' | 'simulated'; providerUsed: LLMProvider; modelUsed: string }> {
  const prompt = `你是專業的六角色交易決策委員會（繁體中文）。根據以下已精算的市場指標、新聞、情緒與風控數據，請輸出嚴格 JSON 物件（鍵名必須為 newsSummary, sentimentNarrative, chartSummary, decisionReasoning, ruleFeedbackSuggestion，每個值為 1~2 句精煉專業繁體中文分析，不可杜撰數字）：\n${JSON.stringify(contextPayload)}`;

  if (settings.llmProvider === 'google' && settings.apiKeys.google) {
    try {
      const model = settings.llmModel || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKeys.google)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return {
            result: JSON.parse(text) as BrowserLlmRefinement,
            mode: 'llm',
            providerUsed: 'google',
            modelUsed: model,
          };
        }
      }
    } catch {
      // fall back to deterministic simulation
    }
  }

  if (settings.llmProvider === 'openai' && settings.apiKeys.openai) {
    try {
      const model = settings.llmModel || 'gpt-4.1-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.apiKeys.openai}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content;
        if (text) {
          return {
            result: JSON.parse(text) as BrowserLlmRefinement,
            mode: 'llm',
            providerUsed: 'openai',
            modelUsed: model,
          };
        }
      }
    } catch {
      // fall back to deterministic simulation
    }
  }

  return {
    result: null,
    mode: 'simulated',
    providerUsed: 'demo',
    modelUsed: 'static-council-v2',
  };
}

export async function runClientScan(market: MarketType): Promise<{
  report: Role1ScannerReport;
  snapshotUpdatedAt: string | null;
}> {
  const settings = getClientSettings(market);
  const snapshot = await loadMarketSnapshot();
  const universe = settings.watchlistUniverse.map((s) => normalizeSymbolForMarket(s, market).symbol);

  const scored = universe
    .map((sym) => scoreCandidate(resolveStockBundle(sym, market, snapshot, settings.dataSource).technical))
    .sort((a, b) => b.score - a.score);

  const shortlist = scored.slice(0, Math.min(5, Math.max(3, scored.length)));
  const bullCount = scored.filter((s) => s.momentumDirection === 'BULLISH').length;
  const bearCount = scored.filter((s) => s.momentumDirection === 'BEARISH').length;
  const excluded = scored.slice(shortlist.length).map((s) => s.symbol);

  return {
    snapshotUpdatedAt: snapshot?.generatedAt ?? null,
    report: {
      market,
      role: 'opportunity_scanner',
      agentName: '機會掃描員',
      generatedAt: new Date().toISOString(),
      mode: 'simulated',
      universeScanned: scored.length,
      shortlist,
      rejectedSummary:
        excluded.length > 0
          ? `已過濾 ${excluded.join('、')}：成交量未達 2 倍異常門檻或 RSI/MACD 尚未同向，避免盤整耗損時間。`
          : '所有標的均已依動能強度排序並收斂為精選清單。',
      marketPulse:
        market === 'TW'
          ? `今日掃描 ${scored.length} 檔台股上市櫃標的，多頭動能共振 ${bullCount} 檔、空頭動能 ${bearCount} 檔。`
          : `今日掃描 ${scored.length} 檔活躍美股，多頭動能共振 ${bullCount} 檔、空頭動能 ${bearCount} 檔。`,
      selectedCandidate: shortlist[0],
    },
  };
}

export async function runClientCouncilPipeline(
  market: MarketType,
  requestedSymbol?: string
): Promise<{ run: CouncilPipelineRun; snapshotUpdatedAt: string | null }> {
  const settings = getClientSettings(market);
  const { portfolio } = getClientPortfolio(market);
  const snapshot = await loadMarketSnapshot();
  const isTw = market === 'TW';

  const normReq = requestedSymbol ? normalizeSymbolForMarket(requestedSymbol, market).symbol : undefined;
  const universe = Array.from(
    new Set([
      ...settings.watchlistUniverse.map((s) => normalizeSymbolForMarket(s, market).symbol),
      ...(normReq ? [normReq] : []),
    ])
  );

  // Role 1: Opportunity Scanner
  const scored = universe
    .map((sym) => scoreCandidate(resolveStockBundle(sym, market, snapshot, settings.dataSource).technical))
    .sort((a, b) => b.score - a.score);
  const shortlist = scored.slice(0, Math.min(5, Math.max(3, scored.length)));
  const selected =
    (normReq && scored.find((c) => c.symbol === normReq)) || shortlist[0];

  const bundle = resolveStockBundle(selected.symbol, market, snapshot, settings.dataSource);
  const { technical, candlesByTimeframe, rawNews, social } = bundle;
  const cur = technical.currency;
  const profile = getDemoProfile(technical.symbol, market);
  const now = new Date().toISOString();

  // Role 2: News Analyst
  const items: AnalyzedNewsItem[] = rawNews.slice(0, 4).map((n) => {
    const matchedDemo = profile.demoNews.find((d) => d.title === n.title);
    const inferred = classifyHeadline(n.title);
    const category = matchedDemo?.hintCategory ?? inferred.category;
    const impact = matchedDemo?.hintImpact ?? inferred.impact;
    const pricedInProbability =
      impact === 'PRICED_IN' ? 78 : Math.abs(technical.changePct) > 4 ? 48 : 30;
    return {
      title: n.title,
      source: n.source,
      publishedAt: n.publishedAt,
      url: n.url,
      category,
      impact,
      pricedInProbability,
      summary:
        impact === 'BULLISH'
          ? `具實質基本面或訂單催化，搭配 ${technical.volumeRatio}x 量能顯示${isTw ? '法人' : '機構'}資金正在定價。`
          : impact === 'BEARISH'
            ? `對毛利、估值或籌碼預期構成逆風，需警戒消息面持續發酵。`
            : `市場事前已有相當共識，短線對股價邊際推力有限。`,
    };
  });

  const bullNews = items.filter((i) => i.impact === 'BULLISH').length;
  const bearNews = items.filter((i) => i.impact === 'BEARISH').length;
  const pricedNews = items.filter((i) => i.impact === 'PRICED_IN').length;
  let overallBias: NewsImpact = 'NEUTRAL';
  if (bullNews > bearNews) overallBias = 'BULLISH';
  else if (bearNews > bullNews) overallBias = 'BEARISH';
  else if (pricedNews > 0) overallBias = 'PRICED_IN';

  const newsMatches =
    (technical.momentumDirection === 'BULLISH' && overallBias === 'BULLISH') ||
    (technical.momentumDirection === 'BEARISH' && overallBias === 'BEARISH');
  const newsVerdict: 'PASS' | 'CAUTION' | 'FAIL' = newsMatches
    ? 'PASS'
    : overallBias === 'PRICED_IN' || overallBias === 'NEUTRAL'
      ? 'CAUTION'
      : 'FAIL';

  // Role 3: Market Sentiment Analyst
  const volumeConfirmed = technical.volumeRatio >= 1.35;
  const isHype = social.buzzChangePct >= 180 && !volumeConfirmed;
  const bullMentions = social.mentions.filter((m) => m.tone === 'BULLISH').length;
  const bearMentions = social.mentions.filter((m) => m.tone === 'BEARISH').length;
  const sentimentScore = isHype
    ? Math.max(82, Math.min(95, 72 + Math.round(social.buzzChangePct / 15)))
    : Math.max(
        15,
        Math.min(
          92,
          Math.round(50 + ((bullMentions - bearMentions) / Math.max(social.mentions.length, 1)) * 32)
        )
      );

  const sentimentVerdict: 'PASS' | 'CAUTION' | 'FAIL' = isHype
    ? 'FAIL'
    : sentimentScore >= 86
      ? 'CAUTION'
      : 'PASS';

  // Role 4: Chart Analyst
  const { supports, resistances } = detectSupportResistance(candlesByTimeframe['1d']);
  const primaryTrend = technical.momentumDirection;
  const timeframes: Timeframe[] = ['15m', '1h', '1d', '1w'];
  const multiTimeframe = timeframes.map((tf) =>
    analyzeTimeframeTrend(tf, candlesByTimeframe[tf], primaryTrend)
  );
  const alignedCount = multiTimeframe.filter((t) => t.aligned).length;
  const mtfAligned = alignedCount >= 3;
  const atr = Math.max(technical.atr14, technical.price * 0.015);
  const isShort = primaryTrend === 'BEARISH';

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
  const target1 = round2(isShort ? technical.price - riskDist * 2.2 : technical.price + riskDist * 2.2);
  const target2 = round2(isShort ? technical.price - riskDist * 3.4 : technical.price + riskDist * 3.4);
  const riskRewardRatio = round2(Math.abs(target1 - technical.price) / Math.max(riskDist, 0.01));

  const chartVerdict: 'PASS' | 'CAUTION' | 'FAIL' =
    primaryTrend === 'NEUTRAL'
      ? 'FAIL'
      : mtfAligned && riskRewardRatio >= settings.risk.minRiskRewardRatio
        ? 'PASS'
        : 'CAUTION';

  // Role 5: Risk Manager
  const riskCalc = evaluateTradeRisk({
    market,
    symbol: technical.symbol,
    sector: technical.sector,
    direction: primaryTrend,
    entryPrice: technical.price,
    stopLoss,
    targetPrice: target1,
    portfolio,
    settings: settings.risk,
  });

  // Role 6: Cross-Check & Decision
  const scannerVerdict: 'PASS' | 'CAUTION' | 'FAIL' = selected.passedFilter
    ? 'PASS'
    : selected.score >= 55
      ? 'CAUTION'
      : 'FAIL';

  const crossCheckMatrix: CrossCheckRow[] = [
    {
      dimension: '機會掃描',
      verdict: scannerVerdict,
      keyFinding: `量比 ${selected.volumeRatio}x，RSI+MACD ${selected.momentumAligned ? '同向' : '分歧'}（${selected.score} 分）`,
    },
    {
      dimension: '新聞催化',
      verdict: newsVerdict,
      keyFinding: `傾向 ${overallBias}，催化強度 ${newsMatches ? 82 : 52}/100`,
    },
    {
      dimension: '市場情緒',
      verdict: sentimentVerdict,
      keyFinding: isHype
        ? `標記炒作！熱度 +${social.buzzChangePct}% 但量能未跟上`
        : `分數 ${sentimentScore}/100，量價熱度匹配`,
    },
    {
      dimension: '圖表結構',
      verdict: chartVerdict,
      keyFinding: `主趨勢 ${primaryTrend}，風報比 1:${riskRewardRatio}，多週期${mtfAligned ? '共振' : '分歧'}`,
    },
    {
      dimension: '風險控管',
      verdict: riskCalc.verdict,
      keyFinding: `閘門 ${riskCalc.gateStatus}，建議 ${riskCalc.recommendedShares.toLocaleString()} 股 (${riskCalc.positionPctOfAccount}%)`,
    },
  ];

  const failedLinks = crossCheckMatrix.filter((r) => r.verdict === 'FAIL').map((r) => r.dimension);
  const cautionLinks = crossCheckMatrix
    .filter((r) => r.verdict === 'CAUTION')
    .map((r) => r.dimension);

  const hardBlock =
    riskCalc.gateStatus === 'REJECTED' ||
    isHype ||
    riskRewardRatio < settings.risk.minRiskRewardRatio ||
    failedLinks.length > 0;

  let action: FinalAction = 'PASS';
  let multiplier = 0;
  let confidence = 42;

  if (hardBlock) {
    action = riskCalc.dailyLossHalted || isHype || failedLinks.length >= 2 ? 'PASS' : 'WATCH';
    multiplier = 0;
    confidence = Math.max(18, 45 - failedLinks.length * 12);
  } else if (cautionLinks.length > 0 || riskCalc.gateStatus === 'REDUCED') {
    action = isShort ? 'REDUCE_SIZE_SHORT' : 'REDUCE_SIZE_BUY';
    multiplier = 0.5;
    confidence = 68;
  } else {
    action = isShort ? 'SHORT' : 'BUY';
    multiplier = 1.0;
    confidence = 86;
  }

  const finalShares = Math.floor(riskCalc.recommendedShares * multiplier);

  // Optional BYOK Browser LLM enrichment
  const llmRes = await tryBrowserLlmRefinement(settings, {
    market,
    symbol: technical.symbol,
    name: technical.name,
    price: technical.price,
    changePct: technical.changePct,
    volumeRatio: technical.volumeRatio,
    rsi14: technical.rsi14,
    isHype,
    action,
    crossCheckMatrix,
    newsTitles: items.map((i) => i.title),
  });

  const mode = llmRes.mode;
  const ai = llmRes.result;

  const role1: Role1ScannerReport = {
    market,
    role: 'opportunity_scanner',
    agentName: '機會掃描員',
    generatedAt: now,
    mode,
    universeScanned: scored.length,
    shortlist,
    rejectedSummary: `已過濾 ${scored.slice(shortlist.length).map((s) => s.symbol).join('、') || '無'}。`,
    marketPulse: isTw
      ? `台股上市櫃掃描 ${scored.length} 檔，依量比、跳空與 RSI/MACD 同向篩選出前 ${shortlist.length} 檔。`
      : `美股掃描 ${scored.length} 檔，依量比、跳空與 RSI/MACD 同向篩選出前 ${shortlist.length} 檔。`,
    selectedCandidate: selected,
  };

  const role2: Role2NewsReport = {
    market,
    role: 'news_analyst',
    agentName: '新聞分析員',
    symbol: technical.symbol,
    generatedAt: now,
    mode,
    overallBias,
    catalystStrength: newsMatches ? 82 : overallBias === 'PRICED_IN' ? 46 : 58,
    pricedInAssessment:
      overallBias === 'PRICED_IN'
        ? '股價先前已提前反映部分利多，目前處於「利多出盡」風險區，追高勝率下降。'
        : `最新公告與產業消息屬增量資訊，搭配 ${technical.volumeRatio}x 相對量能顯示主力重新評價中。`,
    macroAndSectorContext: isTw
      ? `放回台股加權指數、櫃買指數與 ${technical.sector} 族群脈絡：外資與投信偏好具實質營收與法說能見度標的。`
      : `放回美股大盤 (SPY/QQQ)、Fed 利率預期與 ${technical.sector} 產業脈絡評估相對強弱。`,
    items,
    verdict: newsVerdict,
    summary:
      ai?.newsSummary ||
      (newsMatches
        ? `消息面與價格動能同向（${overallBias}），屬有效事件驅動催化。`
        : `新聞催化偏向 ${overallBias}，與技術動能（${technical.momentumDirection}）未完全一致。`),
  };

  const role3: Role3SentimentReport = {
    market,
    role: 'market_sentiment',
    agentName: '市場情緒員',
    symbol: technical.symbol,
    generatedAt: now,
    mode,
    sentimentScore,
    buzzChangePct: social.buzzChangePct,
    volumeConfirmed,
    isHype,
    hypeReason: isHype
      ? `警報！社群熱度暴增 +${social.buzzChangePct}%，但實際成交量僅均量 ${technical.volumeRatio}x（未達 1.35x 確認線），標記為散戶炒作背離！`
      : `社群熱度變化 +${social.buzzChangePct}% 搭配 ${technical.volumeRatio}x 實際量能，非無量空喊炒作。`,
    narrativeStage: isHype
      ? 'CROWDED_EUPHORIA'
      : isShort
        ? 'NARRATIVE_REVERSAL'
        : sentimentScore >= 75
          ? 'MOMENTUM_CONSENSUS'
          : 'EARLY_ACCUMULATION',
    narrativeShiftSummary:
      ai?.sentimentNarrative ||
      (isHype
        ? '討論重心已轉向情緒化喊單與追價，極易出現隔日沖倒貨反轉。'
        : '討論聚焦於基本面與法人買盤，風向結構健康。'),
    reversalWarning: isHype || isShort || sentimentScore >= 86,
    topMentions: social.mentions.slice(0, 4),
    verdict: sentimentVerdict,
    summary: isHype
      ? '已標記為「炒作 (Hype)」，禁止追價。'
      : `情緒分數 ${sentimentScore}/100，量能驗證通過。`,
  };

  const invalidationCondition = isShort
    ? `若日線收盤重新站回壓力位 ${formatPrice(stopLoss, cur)} 之上且放量，空方計畫立即失效。`
    : `若日線收盤跌破關鍵支撐 ${formatPrice(stopLoss, cur)} 且跌破 EMA20，多方計畫失效立即離場。`;

  const role4: Role4ChartReport = {
    market,
    role: 'chart_analyst',
    agentName: '圖表分析員',
    symbol: technical.symbol,
    generatedAt: now,
    mode,
    primaryTrend,
    marketStructure:
      primaryTrend === 'BULLISH'
        ? `日線站穩 EMA20 (${formatPrice(technical.ema20, cur)}) 與 EMA50 (${formatPrice(technical.ema50, cur)}) 之上，呈 Higher High / Higher Low 多頭結構。`
        : primaryTrend === 'BEARISH'
          ? `日線受壓於 EMA20 (${formatPrice(technical.ema20, cur)}) 下方，呈 Lower High / Lower Low 空頭排列。`
          : '均線糾結於箱體區間，缺乏明確趨勢方向。',
    multiTimeframe,
    mtfAligned,
    supportLevels: supports,
    resistanceLevels: resistances,
    entryZone: { low: Math.min(entryLow, entryHigh), high: Math.max(entryLow, entryHigh) },
    stopLoss,
    target1,
    target2,
    riskRewardRatio,
    invalidationCondition,
    verdict: chartVerdict,
    summary:
      ai?.chartSummary ||
      `${alignedCount}/4 個時間週期同向共振（${mtfAligned ? '級別一致' : '短長週期仍有分歧'}），預期風報比 1:${riskRewardRatio}。`,
  };

  const role5: Role5RiskReport = {
    market,
    currency: cur,
    role: 'risk_manager',
    agentName: '風險管理員',
    symbol: technical.symbol,
    generatedAt: now,
    mode,
    ...riskCalc,
    summary:
      riskCalc.gateStatus === 'REJECTED'
        ? riskCalc.dailyLossHalted
          ? '【熔斷否決】已觸及單日最大虧損上限，強制停手。'
          : '【風控否決】未通過硬性倉位、總曝險或重複持股檢核。'
        : `【${riskCalc.gateStatus === 'REDUCED' ? '減碼放行' : '風控通過'}】建議 ${riskCalc.recommendedShares.toLocaleString()} 股（${formatMoney(riskCalc.recommendedCapital, cur)}，佔帳戶 ${riskCalc.positionPctOfAccount}%），最大停損 ${formatMoney(riskCalc.maxLossDollar, cur)}。`,
  };

  const role6: Role6DecisionReport = {
    market,
    currency: cur,
    role: 'final_decision',
    agentName: '最終決策員',
    symbol: technical.symbol,
    generatedAt: now,
    mode,
    action,
    confidence,
    positionSizeMultiplier: multiplier,
    finalShares,
    entryPricePlan:
      multiplier > 0
        ? `分批於 ${formatPrice(role4.entryZone.low, cur)} ~ ${formatPrice(role4.entryZone.high, cur)} 承接，跌破 ${formatPrice(stopLoss, cur)} 無條件停損。`
        : `暫不進場；需待未通過環節（${failedLinks.join('、') || '風報比與量能'}）改善後重新評估。`,
    stopLoss,
    targetPrice: target1,
    riskRewardRatio,
    crossCheckMatrix,
    failedLinks,
    reasoning:
      ai?.decisionReasoning ||
      (multiplier === 1
        ? `五關全數達標：${technical.symbol} 具備真實量能、基本面催化、健康情緒、清晰多週期結構與 1:${riskRewardRatio} 風報比，依風控執行標準部位。`
        : multiplier > 0
          ? `主方向成立，但「${cautionLinks.join('、') || '相關性'}」警示，依紀律縮小為半倉並嚴守停損。`
          : `交叉比對發現未通過環節（${failedLinks.join('、') || '風報比不足'}），遵循「任一環節不合格即縮小或放棄」原則選擇 ${action}。`),
    executionChecklist: [
      `確認進場價格落於 ${formatPrice(role4.entryZone.low, cur)} - ${formatPrice(role4.entryZone.high, cur)} 區間內。`,
      `開倉同時設定停損 ${formatPrice(stopLoss, cur)}（${invalidationCondition}）。`,
      `抵達目標價 ${formatPrice(target1, cur)} 時減碼 50% 並移動停損至保本。`,
    ],
    ruleFeedbackSuggestion:
      ai?.ruleFeedbackSuggestion ||
      (isHype
        ? '維持「熱度暴增 + 量比 < 1.35x 即一票否決」條款，5 日後回顧走勢驗證防呆勝率。'
        : '記錄進場後 3 日與 10 日最大浮盈/浮虧，持續微調停損距離與進場區間。'),
  };

  const runId = `run-${market.toLowerCase()}-${Date.now()}`;
  const journalId = `jrn-${market.toLowerCase()}-${Date.now()}`;
  const run: CouncilPipelineRun = {
    id: runId,
    market,
    exchange: technical.exchange,
    currency: cur,
    symbol: technical.symbol,
    createdAt: now,
    providerUsed: llmRes.providerUsed,
    modelUsed: llmRes.modelUsed,
    technical,
    candlesByTimeframe,
    role1,
    role2,
    role3,
    role4,
    role5,
    role6,
    journalId,
  };

  const journalEntry: DecisionJournalEntry = {
    id: journalId,
    market,
    exchange: technical.exchange,
    currency: cur,
    runId,
    createdAt: now,
    symbol: technical.symbol,
    name: technical.name,
    action,
    confidence,
    entryPrice: technical.price,
    stopLoss,
    targetPrice: target1,
    riskRewardRatio,
    shares: finalShares,
    outcome: finalShares > 0 ? 'OPEN' : 'SKIPPED',
    roleVerdicts: {
      scanner: selected.score,
      news: role2.verdict,
      sentiment: role3.verdict,
      chart: role4.verdict,
      risk: role5.verdict,
    },
    decisionSummary: role6.reasoning,
    postMortemNote: '',
    ruleAdjustment: role6.ruleFeedbackSuggestion,
  };

  saveClientRun(market, run, journalEntry);
  return { run, snapshotUpdatedAt: snapshot?.generatedAt ?? null };
}
