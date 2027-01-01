import type {
  AppSettings,
  CouncilPipelineRun,
  DecisionJournalEntry,
  ExchangeBoard,
  MarketType,
  PortfolioState,
  Role1ScannerReport,
} from './types';

export class CouncilApiClient {
  constructor(private readonly baseUrl: string = '') {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`API ${res.status}: ${text}`);
    }
    return res.json() as Promise<T>;
  }

  scanOpportunities(market: MarketType = 'US', symbols?: string[]) {
    return this.request<{ report: Role1ScannerReport }>('/api/scan', {
      method: 'POST',
      body: JSON.stringify({ market, symbols }),
    });
  }

  runCouncilPipeline(market: MarketType = 'US', symbol?: string) {
    return this.request<{ run: CouncilPipelineRun }>('/api/pipeline', {
      method: 'POST',
      body: JSON.stringify({ market, symbol }),
    });
  }

  getLatestRuns(market: MarketType = 'US') {
    return this.request<{ runs: CouncilPipelineRun[] }>(`/api/pipeline?market=${market}`);
  }

  getPortfolio(market: MarketType = 'US') {
    return this.request<{ portfolio: PortfolioState; risk: AppSettings['risk'] }>(
      `/api/portfolio?market=${market}`
    );
  }

  executePaperTrade(payload: {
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
  }) {
    return this.request<{ portfolio: PortfolioState }>('/api/portfolio', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  closePaperPosition(market: MarketType, positionId: string, exitPrice?: number) {
    return this.request<{ portfolio: PortfolioState; realizedPnl: number }>('/api/portfolio', {
      method: 'PATCH',
      body: JSON.stringify({ market, action: 'close', positionId, exitPrice }),
    });
  }

  updatePaperPosition(payload: {
    market: MarketType;
    positionId: string;
    shares?: number;
    avgEntryPrice?: number;
    currentPrice?: number;
    stopLoss?: number;
    targetPrice?: number;
  }) {
    return this.request<{ portfolio: PortfolioState }>('/api/portfolio', {
      method: 'PATCH',
      body: JSON.stringify({ ...payload, action: 'update_position' }),
    });
  }

  deletePaperPosition(market: MarketType, positionId: string) {
    return this.request<{ portfolio: PortfolioState }>('/api/portfolio', {
      method: 'PATCH',
      body: JSON.stringify({ market, action: 'delete_position', positionId }),
    });
  }

  resetPortfolio(payload: {
    market: MarketType;
    mode: 'empty' | 'demo_seed';
    startingEquity?: number;
    clearJournal?: boolean;
  }) {
    return this.request<{ portfolio: PortfolioState; risk: AppSettings['risk'] }>('/api/portfolio', {
      method: 'PATCH',
      body: JSON.stringify({ ...payload, action: 'reset' }),
    });
  }

  simulateDailyPnl(market: MarketType, simulateDailyPnl: number) {
    return this.request<{ portfolio: PortfolioState; realizedPnl: number }>('/api/portfolio', {
      method: 'PATCH',
      body: JSON.stringify({ market, simulateDailyPnl }),
    });
  }

  getJournal(market: MarketType = 'US') {
    return this.request<{ entries: DecisionJournalEntry[] }>(`/api/journal?market=${market}`);
  }

  updateJournalEntry(payload: {
    market: MarketType;
    id: string;
    outcome?: DecisionJournalEntry['outcome'];
    realizedPnl?: number;
    postMortemNote?: string;
    ruleAdjustment?: string;
  }) {
    return this.request<{ entry: DecisionJournalEntry }>('/api/journal', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  getSettings(market: MarketType = 'US') {
    return this.request<{ settings: AppSettings }>(`/api/settings?market=${market}`);
  }

  updateSettings(market: MarketType, settings: Partial<AppSettings>) {
    return this.request<{ settings: AppSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ market, ...settings }),
    });
  }
}
