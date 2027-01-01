export type MarketType = 'US' | 'TW';

export type ExchangeBoard = 'NASDAQ/NYSE' | 'TWSE' | 'TPEx';

export type LLMProvider = 'demo' | 'google' | 'openai' | 'anthropic';

export type SignalDirection = 'BULLISH' | 'BEARISH' | 'NEUTRAL';

export type MarketDataSource = 'live_with_fallback' | 'demo_only';

export interface Candle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type Timeframe = '15m' | '1h' | '1d' | '1w';

export interface TechnicalSnapshot {
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  symbol: string;
  name: string;
  sector: string;
  price: number;
  prevClose: number;
  changePct: number;
  gapPct: number;
  intradaySwingPct: number;
  volume: number;
  avgVolume20: number;
  volumeRatio: number;
  rsi14: number;
  macdLine: number;
  macdSignal: number;
  macdHistogram: number;
  ema20: number;
  ema50: number;
  ema200: number;
  atr14: number;
  momentumDirection: SignalDirection;
  momentumAligned: boolean;
  triggers: Array<'VOLUME_SPIKE_2X' | 'GAP_UP' | 'GAP_DOWN' | 'SHARP_RALLY' | 'SHARP_DROP'>;
  dataSource: 'yahoo_live' | 'demo_fallback';
}

// ==========================================
// 角色 1：機會掃描員 (Opportunity Scanner)
// ==========================================
export interface ScannerCandidate {
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  symbol: string;
  name: string;
  sector: string;
  price: number;
  changePct: number;
  gapPct: number;
  volumeRatio: number;
  rsi14: number;
  macdHistogram: number;
  momentumDirection: SignalDirection;
  momentumAligned: boolean;
  triggers: string[];
  score: number; // 0-100
  rationale: string;
  passedFilter: boolean;
}

export interface Role1ScannerReport {
  market: MarketType;
  role: 'opportunity_scanner';
  agentName: '機會掃描員';
  generatedAt: string;
  mode: 'llm' | 'simulated';
  universeScanned: number;
  shortlist: ScannerCandidate[]; // 收斂成 3~5 檔
  rejectedSummary: string;
  marketPulse: string;
  selectedCandidate: ScannerCandidate;
}

// ==========================================
// 角色 2：新聞分析員 (News Analyst)
// ==========================================
export type NewsCategory =
  | 'earnings'
  | 'rate_policy'
  | 'product_launch'
  | 'guidance'
  | 'regulatory'
  | 'macro_sector';

export type NewsImpact = 'BULLISH' | 'BEARISH' | 'PRICED_IN' | 'NEUTRAL';

export interface AnalyzedNewsItem {
  title: string;
  source: string;
  publishedAt: string;
  url?: string;
  category: NewsCategory;
  impact: NewsImpact;
  pricedInProbability: number; // 0-100
  summary: string;
}

export interface Role2NewsReport {
  market: MarketType;
  role: 'news_analyst';
  agentName: '新聞分析員';
  symbol: string;
  generatedAt: string;
  mode: 'llm' | 'simulated';
  overallBias: NewsImpact;
  catalystStrength: number; // 0-100
  pricedInAssessment: string;
  macroAndSectorContext: string;
  items: AnalyzedNewsItem[];
  verdict: 'PASS' | 'CAUTION' | 'FAIL';
  summary: string;
}

// ==========================================
// 角色 3：市場情緒員 (Market Sentiment Analyst)
// ==========================================
export interface SocialMention {
  platform: 'Reddit' | 'X/StockTwits' | 'PTT Stock' | 'Dcard/CMoney' | 'Forum';
  community: string;
  author: string;
  snippet: string;
  upvotes: number;
  tone: SignalDirection;
}

export interface Role3SentimentReport {
  market: MarketType;
  role: 'market_sentiment';
  agentName: '市場情緒員';
  symbol: string;
  generatedAt: string;
  mode: 'llm' | 'simulated';
  sentimentScore: number; // 0-100
  buzzChangePct: number;
  volumeConfirmed: boolean;
  isHype: boolean; // 熱度暴增但成交量沒跟上標記為炒作
  hypeReason: string;
  narrativeStage:
    | 'EARLY_ACCUMULATION'
    | 'MOMENTUM_CONSENSUS'
    | 'CROWDED_EUPHORIA'
    | 'NARRATIVE_REVERSAL'
    | 'CAPITULATION';
  narrativeShiftSummary: string;
  reversalWarning: boolean;
  topMentions: SocialMention[];
  verdict: 'PASS' | 'CAUTION' | 'FAIL';
  summary: string;
}

// ==========================================
// 角色 4：圖表分析員 (Chart Analyst)
// ==========================================
export interface TimeframeTrend {
  timeframe: Timeframe;
  trend: SignalDirection;
  structure: string;
  keyLevel: number;
  aligned: boolean;
}

export interface Role4ChartReport {
  market: MarketType;
  role: 'chart_analyst';
  agentName: '圖表分析員';
  symbol: string;
  generatedAt: string;
  mode: 'llm' | 'simulated';
  primaryTrend: SignalDirection;
  marketStructure: string;
  multiTimeframe: TimeframeTrend[];
  mtfAligned: boolean;
  supportLevels: number[];
  resistanceLevels: number[];
  entryZone: { low: number; high: number };
  stopLoss: number;
  target1: number;
  target2: number;
  riskRewardRatio: number;
  invalidationCondition: string;
  verdict: 'PASS' | 'CAUTION' | 'FAIL';
  summary: string;
}

// ==========================================
// 角色 5：風險管理員 (Risk Manager)
// ==========================================
export interface RiskCheckItem {
  rule: string;
  passed: boolean;
  actual: string;
  limit: string;
  detail: string;
}

export interface Role5RiskReport {
  market: MarketType;
  currency: 'USD' | 'TWD';
  role: 'risk_manager';
  agentName: '風險管理員';
  symbol: string;
  generatedAt: string;
  mode: 'llm' | 'simulated';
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
  summary: string;
}

// ==========================================
// 角色 6：最終決策員 (Final Decision Maker)
// ==========================================
export type FinalAction =
  | 'BUY'
  | 'SHORT'
  | 'REDUCE_SIZE_BUY'
  | 'REDUCE_SIZE_SHORT'
  | 'WATCH'
  | 'PASS';

export interface CrossCheckRow {
  dimension: '機會掃描' | '新聞催化' | '市場情緒' | '圖表結構' | '風險控管';
  verdict: 'PASS' | 'CAUTION' | 'FAIL';
  keyFinding: string;
}

export interface Role6DecisionReport {
  market: MarketType;
  currency: 'USD' | 'TWD';
  role: 'final_decision';
  agentName: '最終決策員';
  symbol: string;
  generatedAt: string;
  mode: 'llm' | 'simulated';
  action: FinalAction;
  confidence: number; // 0-100
  positionSizeMultiplier: number;
  finalShares: number;
  entryPricePlan: string;
  stopLoss: number;
  targetPrice: number;
  riskRewardRatio: number;
  crossCheckMatrix: CrossCheckRow[];
  failedLinks: string[];
  reasoning: string;
  executionChecklist: string[];
  ruleFeedbackSuggestion: string;
}

export interface CouncilPipelineRun {
  id: string;
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  symbol: string;
  createdAt: string;
  providerUsed: LLMProvider;
  modelUsed: string;
  technical: TechnicalSnapshot;
  candlesByTimeframe: Record<Timeframe, Candle[]>;
  role1: Role1ScannerReport;
  role2: Role2NewsReport;
  role3: Role3SentimentReport;
  role4: Role4ChartReport;
  role5: Role5RiskReport;
  role6: Role6DecisionReport;
  journalId: string;
}

// ==========================================
// 模擬投資組合與風控設定 (Paper Portfolio & Risk Config)
// ==========================================
export interface PaperPosition {
  id: string;
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  symbol: string;
  name: string;
  sector: string;
  direction: 'LONG' | 'SHORT';
  shares: number;
  avgEntryPrice: number;
  currentPrice: number;
  stopLoss: number;
  targetPrice: number;
  openedAt: string;
  journalId?: string;
}

export interface RiskSettings {
  accountEquity: number;
  maxPositionPct: number;
  maxDailyLossPct: number;
  maxTotalExposurePct: number;
  maxSameDirectionPct: number;
  maxCorrelatedPositions: number;
  minRiskRewardRatio: number;
}

export interface PortfolioState {
  market: MarketType;
  currency: 'USD' | 'TWD';
  accountEquity: number;
  cashBalance: number;
  realizedDailyPnl: number;
  unrealizedPnl: number;
  positions: PaperPosition[];
  updatedAt: string;
}

// ==========================================
// 決策紀錄與規則修正 (Decision Journal & Rule Evolution)
// ==========================================
export type JournalOutcome = 'OPEN' | 'WIN' | 'LOSS' | 'SKIPPED' | 'BREAKEVEN';

export interface DecisionJournalEntry {
  id: string;
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  runId: string;
  createdAt: string;
  symbol: string;
  name: string;
  action: FinalAction;
  confidence: number;
  entryPrice: number;
  stopLoss: number;
  targetPrice: number;
  riskRewardRatio: number;
  shares: number;
  outcome: JournalOutcome;
  realizedPnl?: number;
  roleVerdicts: {
    scanner: number;
    news: 'PASS' | 'CAUTION' | 'FAIL';
    sentiment: 'PASS' | 'CAUTION' | 'FAIL';
    chart: 'PASS' | 'CAUTION' | 'FAIL';
    risk: 'PASS' | 'CAUTION' | 'FAIL';
  };
  decisionSummary: string;
  postMortemNote: string;
  ruleAdjustment: string;
}

export interface AppSettings {
  llmProvider: LLMProvider;
  llmModel: string;
  apiKeys: {
    google?: string;
    openai?: string;
    anthropic?: string;
  };
  dataSource: MarketDataSource;
  watchlistUniverse: string[];
  risk: RiskSettings;
}

export function formatMoney(amount: number, currency: 'USD' | 'TWD' = 'USD'): string {
  const prefix = currency === 'TWD' ? 'NT$' : '$';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const formatted =
    currency === 'TWD'
      ? Math.round(abs).toLocaleString('en-US')
      : abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}${prefix}${formatted}`;
}

export function formatPrice(price: number, currency: 'USD' | 'TWD' = 'USD'): string {
  const prefix = currency === 'TWD' ? 'NT$' : '$';
  return `${prefix}${price.toFixed(2)}`;
}
