import { promises as fs } from 'fs';
import path from 'path';
import type {
  AppSettings,
  CouncilPipelineRun,
  DecisionJournalEntry,
  LLMProvider,
  MarketDataSource,
  MarketType,
  PortfolioState,
  RiskSettings,
} from '@council/shared';

export interface MarketPartition {
  watchlistUniverse: string[];
  risk: RiskSettings;
  portfolio: PortfolioState;
  journal: DecisionJournalEntry[];
  runs: CouncilPipelineRun[];
}

export interface StoreSchema {
  version: 2;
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
  markets: Record<MarketType, MarketPartition>;
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'alphacouncil-data')
  : path.join(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export function createUsPartition(): MarketPartition {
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
          currentPrice: 446.2,
          stopLoss: 428.0,
          targetPrice: 465.0,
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
          shares: 30,
          avgEntryPrice: 145.6,
          currentPrice: 158.9,
          stopLoss: 139.0,
          targetPrice: 172.0,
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
        targetPrice: 465.0,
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
        entryPrice: 74.2,
        stopLoss: 69.5,
        targetPrice: 80.0,
        riskRewardRatio: 1.23,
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
          '市場情緒員偵測到熱度暴增 +345% 但量能僅 1.08x，判定為炒作；且風報比僅 1:1.23，最終決策員果斷放棄。',
        postMortemNote: '隔日開高走低回吐 4.2%，成功避開追高套牢。',
        ruleAdjustment: '強化規則：只要情緒員標記「炒作 (isHype)」即自動否決追價突破單。',
      },
    ],
    runs: [],
  };
}

export function createTwPartition(): MarketPartition {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const twoDaysAgo = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

  return {
    // 涵蓋上市 (TWSE .TW) 與上櫃 (TPEx .TWO)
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
      accountEquity: 3000000, // NT$ 300 萬台股模擬專戶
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
          avgEntryPrice: 204.0,
          currentPrice: 214.5,
          stopLoss: 194.0,
          targetPrice: 232.0,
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
          shares: 400,
          avgEntryPrice: 274.5,
          currentPrice: 288.5,
          stopLoss: 262.0,
          targetPrice: 315.0,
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
        entryPrice: 204.0,
        stopLoss: 194.0,
        targetPrice: 232.0,
        riskRewardRatio: 2.8,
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
          '台股上市權值股 2317.TW 六角全數通過：AI 機櫃月營收創高、量比 2.26x、多週期多頭共振，風報比 1:2.80。',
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
        entryPrice: 948.0,
        stopLoss: 902.0,
        targetPrice: 1005.0,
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
          '上櫃標的 3293.TWO 在 PTT/CMoney 討論度暴增 +318%，但櫃買實際成交量僅 1.06x，角色 3 標記炒作並由角色 6 否決追價。',
        postMortemNote: '成功避開融資過熱短線回檔。',
        ruleAdjustment: '上櫃中小型/高價股須嚴格要求量能與討論熱度同步，否則禁止追高。',
      },
    ],
    runs: [],
  };
}

function createInitialStore(): StoreSchema {
  return {
    version: 2,
    shared: {
      llmProvider: 'demo',
      llmModel: 'gemini-2.5-flash',
      apiKeys: {
        google: process.env.GOOGLE_GENERATIVE_AI_API_KEY || '',
        openai: process.env.OPENAI_API_KEY || '',
        anthropic: process.env.ANTHROPIC_API_KEY || '',
      },
      dataSource: 'live_with_fallback',
    },
    markets: {
      US: createUsPartition(),
      TW: createTwPartition(),
    },
  };
}

export function getMarketSettings(store: StoreSchema, market: MarketType): AppSettings {
  const part = store.markets[market];
  return {
    ...store.shared,
    watchlistUniverse: part.watchlistUniverse,
    risk: part.risk,
  };
}

export async function readStore(): Promise<StoreSchema> {
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    if (parsed.version === 2 && parsed.markets?.US && parsed.markets?.TW && parsed.shared) {
      return parsed as StoreSchema;
    }
    // Migrate legacy v1 store seamlessly into v2 while preserving shared API settings
    const fresh = createInitialStore();
    const legacy = parsed as unknown as {
      settings?: AppSettings;
    };
    if (legacy.settings) {
      fresh.shared = {
        llmProvider: legacy.settings.llmProvider ?? 'demo',
        llmModel: legacy.settings.llmModel ?? 'gemini-2.5-flash',
        apiKeys: legacy.settings.apiKeys ?? fresh.shared.apiKeys,
        dataSource: legacy.settings.dataSource ?? 'live_with_fallback',
      };
      if (legacy.settings.risk) fresh.markets.US.risk = legacy.settings.risk;
      if (legacy.settings.watchlistUniverse?.length) {
        fresh.markets.US.watchlistUniverse = legacy.settings.watchlistUniverse;
      }
    }
    await writeStore(fresh);
    return fresh;
  } catch {
    const initial = createInitialStore();
    await writeStore(initial);
    return initial;
  }
}

export async function writeStore(store: StoreSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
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

export function parseMarketParam(value: string | null | undefined): MarketType {
  return value?.toUpperCase() === 'TW' ? 'TW' : 'US';
}
