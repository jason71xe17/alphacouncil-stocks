import type {
  AppSettings,
  CouncilPipelineRun,
  DecisionJournalEntry,
  ExchangeBoard,
  JournalOutcome,
  LLMProvider,
  MarketDataSource,
  MarketType,
  PortfolioState,
  RiskSettings,
} from '@council/shared';
import { getDemoProfile, normalizeSymbolForMarket } from '../data/demo-market';

export interface ClientMarketPartition {
  watchlistUniverse: string[];
  risk: RiskSettings;
  portfolio: PortfolioState;
  journal: DecisionJournalEntry[];
  runs: CouncilPipelineRun[];
}

export interface ClientStoreSchema {
  version: 3;
  shared: {
    llmProvider: LLMProvider;
    llmModel: string;
    apiKeys: {
      google?: string;
      openai?: string;
      anthropic?: string;
    };
    dataSource: MarketDataSource;
  };
  markets: Record<MarketType, ClientMarketPartition>;
}

const STORAGE_KEY = 'alphacouncil_static_v3';

export function createUsPartition(): ClientMarketPartition {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const twoDaysAgo = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

  return {
    watchlistUniverse: ['NVDA', 'AMD', 'TSLA', 'PLTR', 'SMCI', 'META', 'MSFT', 'AAPL'],
    risk: {
      accountEquity: 100000,
      maxPositionPct: 5,
      maxDailyLossPct: 2,
      maxTotalExposurePct: 60,
      maxSameDirectionPct: 40,
      maxCorrelatedPositions: 2,
      minRiskRewardRatio: 2.0,
    },
    portfolio: {
      market: 'US',
      currency: 'USD',
      accountEquity: 100000,
      cashBalance: 90450,
      realizedDailyPnl: -320,
      unrealizedPnl: 485,
      updatedAt: now,
      positions: [
        {
          id: 'pos-us-msft',
          market: 'US',
          exchange: 'NASDAQ/NYSE',
          currency: 'USD',
          symbol: 'MSFT',
          name: 'Microsoft Corporation',
          sector: 'Cloud & Enterprise',
          direction: 'LONG',
          shares: 11,
          avgEntryPrice: 438.5,
          currentPrice: 457.31,
          stopLoss: 428.0,
          targetPrice: 475.0,
          openedAt: twoDaysAgo,
          journalId: 'jrn-us-1',
        },
        {
          id: 'pos-us-amd',
          market: 'US',
          exchange: 'NASDAQ/NYSE',
          currency: 'USD',
          symbol: 'AMD',
          name: 'Advanced Micro Devices',
          sector: 'Semiconductors',
          direction: 'LONG',
          shares: 10,
          avgEntryPrice: 448.0,
          currentPrice: 466.37,
          stopLoss: 425.0,
          targetPrice: 510.0,
          openedAt: yesterday,
          journalId: 'jrn-us-2',
        },
      ],
    },
    journal: [
      {
        id: 'jrn-us-1',
        market: 'US',
        exchange: 'NASDAQ/NYSE',
        currency: 'USD',
        runId: 'run-us-1',
        createdAt: twoDaysAgo,
        symbol: 'MSFT',
        name: 'Microsoft Corporation',
        action: 'BUY',
        confidence: 82,
        entryPrice: 438.5,
        stopLoss: 428.0,
        targetPrice: 475.0,
        riskRewardRatio: 2.52,
        shares: 11,
        outcome: 'OPEN',
        roleVerdicts: {
          scanner: 84,
          news: 'PASS',
          sentiment: 'PASS',
          chart: 'PASS',
          risk: 'PASS',
        },
        decisionSummary: '六角色一致通過：突破盤整區間且無散戶過度炒作，風報比 1:2.52。',
        postMortemNote: '進場後沿 EMA20 穩定推進，持續移動停損保護利潤。',
        ruleAdjustment: '維持「低社群 FOMO + 高機構量能」優先排序權重。',
      },
      {
        id: 'jrn-us-2',
        market: 'US',
        exchange: 'NASDAQ/NYSE',
        currency: 'USD',
        runId: 'run-us-2',
        createdAt: yesterday,
        symbol: 'PLTR',
        name: 'Palantir Technologies',
        action: 'PASS',
        confidence: 34,
        entryPrice: 210.54,
        stopLoss: 196.0,
        targetPrice: 228.0,
        riskRewardRatio: 1.2,
        shares: 0,
        outcome: 'SKIPPED',
        realizedPnl: 0,
        roleVerdicts: {
          scanner: 62,
          news: 'CAUTION',
          sentiment: 'FAIL',
          chart: 'CAUTION',
          risk: 'FAIL',
        },
        decisionSummary:
          '市場情緒員偵測到熱度暴增 +345% 但量能未跟上，判定為炒作；最終決策員果斷放棄。',
        postMortemNote: '成功避開散戶 FOMO 追高回檔。',
        ruleAdjustment: '強化規則：只要情緒員標記「炒作 (isHype)」即自動否決追價突破單。',
      },
    ],
    runs: [],
  };
}

export function createTwPartition(): ClientMarketPartition {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const twoDaysAgo = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

  return {
    watchlistUniverse: [
      '2330.TW',
      '2317.TW',
      '2454.TW',
      '2382.TW',
      '2603.TW',
      '8069.TWO',
      '3293.TWO',
      '6488.TWO',
    ],
    risk: {
      accountEquity: 3000000,
      maxPositionPct: 5,
      maxDailyLossPct: 2,
      maxTotalExposurePct: 60,
      maxSameDirectionPct: 40,
      maxCorrelatedPositions: 2,
      minRiskRewardRatio: 2.0,
    },
    portfolio: {
      market: 'TW',
      currency: 'TWD',
      accountEquity: 3000000,
      cashBalance: 2742000,
      realizedDailyPnl: -8500,
      unrealizedPnl: 14500,
      updatedAt: now,
      positions: [
        {
          id: 'pos-tw-2317',
          market: 'TW',
          exchange: 'TWSE',
          currency: 'TWD',
          symbol: '2317.TW',
          name: '鴻海',
          sector: 'AI 伺服器與組裝',
          direction: 'LONG',
          shares: 700,
          avgEntryPrice: 214.0,
          currentPrice: 224.5,
          stopLoss: 202.0,
          targetPrice: 245.0,
          openedAt: twoDaysAgo,
          journalId: 'jrn-tw-1',
        },
        {
          id: 'pos-tw-8069',
          market: 'TW',
          exchange: 'TPEx',
          currency: 'TWD',
          symbol: '8069.TWO',
          name: '元太',
          sector: '光電電子紙 (上櫃)',
          direction: 'LONG',
          shares: 700,
          avgEntryPrice: 142.0,
          currentPrice: 149.5,
          stopLoss: 134.0,
          targetPrice: 168.0,
          openedAt: yesterday,
          journalId: 'jrn-tw-2',
        },
      ],
    },
    journal: [
      {
        id: 'jrn-tw-1',
        market: 'TW',
        exchange: 'TWSE',
        currency: 'TWD',
        runId: 'run-tw-1',
        createdAt: twoDaysAgo,
        symbol: '2317.TW',
        name: '鴻海',
        action: 'BUY',
        confidence: 84,
        entryPrice: 214.0,
        stopLoss: 202.0,
        targetPrice: 245.0,
        riskRewardRatio: 2.58,
        shares: 700,
        outcome: 'OPEN',
        roleVerdicts: {
          scanner: 86,
          news: 'PASS',
          sentiment: 'PASS',
          chart: 'PASS',
          risk: 'PASS',
        },
        decisionSummary:
          '台股上市權值股 2317.TW 六角全數通過：AI 機櫃月營收創高、量能放大、多週期多頭共振，風報比 1:2.58。',
        postMortemNote: '進場後量價溫和推升，外資連買支撐結構。',
        ruleAdjustment: '台股權值股突破搭配「月營收創高 + 量比 > 2x」勝率顯著提升。',
      },
      {
        id: 'jrn-tw-2',
        market: 'TW',
        exchange: 'TPEx',
        currency: 'TWD',
        runId: 'run-tw-2',
        createdAt: yesterday,
        symbol: '3293.TWO',
        name: '鈊象',
        action: 'PASS',
        confidence: 31,
        entryPrice: 808.0,
        stopLoss: 770.0,
        targetPrice: 855.0,
        riskRewardRatio: 1.24,
        shares: 0,
        outcome: 'SKIPPED',
        realizedPnl: 0,
        roleVerdicts: {
          scanner: 58,
          news: 'CAUTION',
          sentiment: 'FAIL',
          chart: 'CAUTION',
          risk: 'FAIL',
        },
        decisionSummary:
          '上櫃標的 3293.TWO 在 PTT/CMoney 討論度暴增 +318%，但櫃買實際成交量未跟上，角色 3 標記炒作並由角色 6 否決追價。',
        postMortemNote: '成功避開融資過熱短線回檔。',
        ruleAdjustment: '上櫃中小型/高價股須嚴格要求量能與討論熱度同步，否則禁止追高。',
      },
    ],
    runs: [],
  };
}

function createInitialClientStore(): ClientStoreSchema {
  return {
    version: 3,
    shared: {
      llmProvider: 'demo',
      llmModel: 'gemini-2.5-flash',
      apiKeys: {},
      dataSource: 'live_with_fallback',
    },
    markets: {
      US: createUsPartition(),
      TW: createTwPartition(),
    },
  };
}

export function recalcPortfolio(portfolio: PortfolioState): PortfolioState {
  const unrealized = portfolio.positions.reduce((sum, p) => {
    const diff =
      p.direction === 'LONG' ? p.currentPrice - p.avgEntryPrice : p.avgEntryPrice - p.currentPrice;
    return sum + diff * p.shares;
  }, 0);
  const invested = portfolio.positions.reduce((sum, p) => sum + p.avgEntryPrice * p.shares, 0);
  return {
    ...portfolio,
    unrealizedPnl: Math.round(unrealized * 100) / 100,
    accountEquity: Math.round((portfolio.cashBalance + invested + unrealized) * 100) / 100,
    updatedAt: new Date().toISOString(),
  };
}

export function readClientStore(): ClientStoreSchema {
  if (typeof window === 'undefined') return createInitialClientStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialClientStore();
      writeClientStore(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<ClientStoreSchema>;
    if (parsed.version === 3 && parsed.markets?.US && parsed.markets?.TW && parsed.shared) {
      return parsed as ClientStoreSchema;
    }
    const fresh = createInitialClientStore();
    writeClientStore(fresh);
    return fresh;
  } catch {
    return createInitialClientStore();
  }
}

export function writeClientStore(store: ClientStoreSchema): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function getClientSettings(market: MarketType): AppSettings {
  const store = readClientStore();
  const part = store.markets[market];
  return {
    ...store.shared,
    watchlistUniverse: part.watchlistUniverse,
    risk: part.risk,
  };
}

export function saveClientSettings(market: MarketType, patch: Partial<AppSettings>): AppSettings {
  const store = readClientStore();
  const part = store.markets[market];
  if (patch.llmProvider) store.shared.llmProvider = patch.llmProvider;
  if (patch.llmModel) store.shared.llmModel = patch.llmModel;
  if (patch.dataSource) store.shared.dataSource = patch.dataSource;
  if (patch.apiKeys) {
    store.shared.apiKeys = { ...store.shared.apiKeys, ...patch.apiKeys };
  }
  if (Array.isArray(patch.watchlistUniverse) && patch.watchlistUniverse.length >= 3) {
    part.watchlistUniverse = patch.watchlistUniverse;
  }
  if (patch.risk) {
    part.risk = { ...part.risk, ...patch.risk };
    if (patch.risk.accountEquity && part.portfolio.positions.length === 0) {
      part.portfolio.accountEquity = patch.risk.accountEquity;
      part.portfolio.cashBalance = patch.risk.accountEquity;
    }
  }
  writeClientStore(store);
  return getClientSettings(market);
}

export function getClientPortfolio(market: MarketType): {
  portfolio: PortfolioState;
  risk: RiskSettings;
} {
  const store = readClientStore();
  const part = store.markets[market];
  return {
    portfolio: recalcPortfolio(part.portfolio),
    risk: part.risk,
  };
}

export function executeClientPaperTrade(payload: {
  market: MarketType;
  exchange?: ExchangeBoard;
  symbol: string;
  name?: string;
  sector?: string;
  direction: 'LONG' | 'SHORT';
  shares: number;
  entryPrice: number;
  stopLoss: number;
  targetPrice: number;
  journalId?: string;
  manualEntry?: boolean;
}): PortfolioState {
  const store = readClientStore();
  const part = store.markets[payload.market];
  const { portfolio, risk } = part;

  if (!payload.symbol || !payload.shares || payload.shares <= 0 || !payload.entryPrice || payload.entryPrice <= 0) {
    throw new Error('無效的模擬下單股數、標的或價格');
  }

  if (!payload.manualEntry) {
    const totalDailyPnl = portfolio.realizedDailyPnl + portfolio.unrealizedPnl;
    const dailyLossPct =
      totalDailyPnl < 0
        ? (Math.abs(totalDailyPnl) / Math.max(portfolio.accountEquity, 1)) * 100
        : 0;
    if (dailyLossPct >= risk.maxDailyLossPct) {
      throw new Error(
        `已觸發${payload.market === 'TW' ? '台股' : '美股'}專戶單日最大虧損熔斷 (-${risk.maxDailyLossPct}%)，禁止開新倉！`
      );
    }

    const costCheck = Math.round(payload.shares * payload.entryPrice * 100) / 100;
    const positionPct = (costCheck / Math.max(portfolio.accountEquity, 1)) * 100;
    if (positionPct > risk.maxPositionPct + 0.5) {
      throw new Error(`單筆部位 ${positionPct.toFixed(1)}% 超過設定上限 ${risk.maxPositionPct}%`);
    }
  }

  const norm = normalizeSymbolForMarket(payload.symbol, payload.market);
  const profile = getDemoProfile(norm.symbol, payload.market);
  const cost = Math.round(payload.shares * payload.entryPrice * 100) / 100;

  portfolio.cashBalance = Math.round((portfolio.cashBalance - cost) * 100) / 100;
  portfolio.positions.unshift({
    id: `pos-${payload.market.toLowerCase()}-${Date.now()}`,
    market: payload.market,
    exchange: payload.exchange || norm.exchange,
    currency: payload.market === 'TW' ? 'TWD' : 'USD',
    symbol: norm.symbol,
    name: payload.name || profile.name,
    sector: payload.sector || profile.sector,
    direction: payload.direction || 'LONG',
    shares: payload.shares,
    avgEntryPrice: payload.entryPrice,
    currentPrice: payload.entryPrice,
    stopLoss: payload.stopLoss || Math.round(payload.entryPrice * 0.95 * 100) / 100,
    targetPrice: payload.targetPrice || Math.round(payload.entryPrice * 1.12 * 100) / 100,
    openedAt: new Date().toISOString(),
    journalId: payload.journalId,
  });

  part.portfolio = recalcPortfolio(portfolio);
  writeClientStore(store);
  return part.portfolio;
}

export function updateClientPosition(payload: {
  market: MarketType;
  positionId: string;
  shares?: number;
  avgEntryPrice?: number;
  currentPrice?: number;
  stopLoss?: number;
  targetPrice?: number;
}): PortfolioState {
  const store = readClientStore();
  const part = store.markets[payload.market];
  const pos = part.portfolio.positions.find((p) => p.id === payload.positionId);
  if (!pos) throw new Error('找不到指定的模擬部位');

  const oldCost = pos.shares * pos.avgEntryPrice;
  if (typeof payload.shares === 'number' && payload.shares > 0) pos.shares = payload.shares;
  if (typeof payload.avgEntryPrice === 'number' && payload.avgEntryPrice > 0) {
    pos.avgEntryPrice = payload.avgEntryPrice;
  }
  if (typeof payload.currentPrice === 'number' && payload.currentPrice > 0) {
    pos.currentPrice = payload.currentPrice;
  }
  if (typeof payload.stopLoss === 'number' && payload.stopLoss > 0) pos.stopLoss = payload.stopLoss;
  if (typeof payload.targetPrice === 'number' && payload.targetPrice > 0) {
    pos.targetPrice = payload.targetPrice;
  }
  const newCost = pos.shares * pos.avgEntryPrice;
  part.portfolio.cashBalance =
    Math.round((part.portfolio.cashBalance + (oldCost - newCost)) * 100) / 100;
  part.portfolio = recalcPortfolio(part.portfolio);
  writeClientStore(store);
  return part.portfolio;
}

export function deleteClientPosition(market: MarketType, positionId: string): PortfolioState {
  const store = readClientStore();
  const part = store.markets[market];
  const idx = part.portfolio.positions.findIndex((p) => p.id === positionId);
  if (idx === -1) throw new Error('找不到指定的模擬部位');
  const pos = part.portfolio.positions[idx];
  part.portfolio.cashBalance =
    Math.round((part.portfolio.cashBalance + pos.avgEntryPrice * pos.shares) * 100) / 100;
  part.portfolio.positions.splice(idx, 1);
  part.portfolio = recalcPortfolio(part.portfolio);
  writeClientStore(store);
  return part.portfolio;
}

export function closeClientPosition(
  market: MarketType,
  positionId: string,
  exitPrice?: number
): { portfolio: PortfolioState; realizedPnl: number } {
  const store = readClientStore();
  const part = store.markets[market];
  const idx = part.portfolio.positions.findIndex((p) => p.id === positionId);
  if (idx === -1) throw new Error('找不到指定的模擬部位');
  const pos = part.portfolio.positions[idx];
  const exit = typeof exitPrice === 'number' && exitPrice > 0 ? exitPrice : pos.currentPrice;
  const diff = pos.direction === 'LONG' ? exit - pos.avgEntryPrice : pos.avgEntryPrice - exit;
  const realizedPnl = Math.round(diff * pos.shares * 100) / 100;

  part.portfolio.cashBalance =
    Math.round((part.portfolio.cashBalance + pos.avgEntryPrice * pos.shares + realizedPnl) * 100) /
    100;
  part.portfolio.realizedDailyPnl =
    Math.round((part.portfolio.realizedDailyPnl + realizedPnl) * 100) / 100;
  part.portfolio.positions.splice(idx, 1);

  if (pos.journalId) {
    const j = part.journal.find((entry) => entry.id === pos.journalId);
    if (j) {
      j.realizedPnl = realizedPnl;
      j.outcome = realizedPnl > 0 ? 'WIN' : realizedPnl < 0 ? 'LOSS' : 'BREAKEVEN';
    }
  }

  part.portfolio = recalcPortfolio(part.portfolio);
  writeClientStore(store);
  return { portfolio: part.portfolio, realizedPnl };
}

export function resetClientPortfolio(payload: {
  market: MarketType;
  mode: 'empty' | 'demo_seed';
  startingEquity?: number;
  clearJournal?: boolean;
}): { portfolio: PortfolioState; risk: RiskSettings } {
  const store = readClientStore();
  const part = store.markets[payload.market];
  const fresh = payload.market === 'TW' ? createTwPartition() : createUsPartition();
  const targetEquity =
    typeof payload.startingEquity === 'number' && payload.startingEquity > 0
      ? payload.startingEquity
      : fresh.risk.accountEquity;

  if (payload.mode === 'empty') {
    part.risk.accountEquity = targetEquity;
    part.portfolio = {
      market: payload.market,
      currency: payload.market === 'TW' ? 'TWD' : 'USD',
      accountEquity: targetEquity,
      cashBalance: targetEquity,
      realizedDailyPnl: 0,
      unrealizedPnl: 0,
      positions: [],
      updatedAt: new Date().toISOString(),
    };
  } else {
    part.risk.accountEquity = targetEquity;
    part.portfolio = {
      ...fresh.portfolio,
      accountEquity: targetEquity,
      updatedAt: new Date().toISOString(),
    };
    const invested = part.portfolio.positions.reduce((s, p) => s + p.avgEntryPrice * p.shares, 0);
    part.portfolio.cashBalance = Math.max(0, Math.round((targetEquity - invested) * 100) / 100);
    part.portfolio = recalcPortfolio(part.portfolio);
  }

  if (payload.clearJournal) {
    part.journal = [];
    part.runs = [];
  }

  writeClientStore(store);
  return { portfolio: part.portfolio, risk: part.risk };
}

export function simulateClientDailyPnl(market: MarketType, pnl: number): PortfolioState {
  const store = readClientStore();
  const part = store.markets[market];
  part.portfolio.realizedDailyPnl = pnl;
  part.portfolio = recalcPortfolio(part.portfolio);
  writeClientStore(store);
  return part.portfolio;
}

export function getClientJournal(market: MarketType): DecisionJournalEntry[] {
  return readClientStore().markets[market].journal;
}

export function updateClientJournal(payload: {
  market: MarketType;
  id: string;
  outcome?: JournalOutcome;
  realizedPnl?: number;
  postMortemNote?: string;
  ruleAdjustment?: string;
}): DecisionJournalEntry {
  const store = readClientStore();
  const entry = store.markets[payload.market].journal.find((j) => j.id === payload.id);
  if (!entry) throw new Error('找不到決策紀錄');
  if (payload.outcome) entry.outcome = payload.outcome;
  if (typeof payload.realizedPnl === 'number') entry.realizedPnl = payload.realizedPnl;
  if (typeof payload.postMortemNote === 'string') entry.postMortemNote = payload.postMortemNote;
  if (typeof payload.ruleAdjustment === 'string') entry.ruleAdjustment = payload.ruleAdjustment;
  writeClientStore(store);
  return entry;
}

export function getClientRuns(market: MarketType): CouncilPipelineRun[] {
  return readClientStore().markets[market].runs;
}

export function saveClientRun(
  market: MarketType,
  run: CouncilPipelineRun,
  journalEntry: DecisionJournalEntry
): void {
  const store = readClientStore();
  const part = store.markets[market];
  part.runs = [run, ...part.runs].slice(0, 12);
  part.journal = [journalEntry, ...part.journal].slice(0, 100);
  writeClientStore(store);
}
