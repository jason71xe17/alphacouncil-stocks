import type { CouncilPipelineRun, DecisionJournalEntry, MarketType } from '@council/shared';
import { fetchMultiTimeframeData, fetchUniverseSnapshots } from '../data/yahoo';
import { fetchStockNews } from '../data/news';
import { fetchSocialDiscussions } from '../data/reddit';
import { normalizeSymbolForMarket } from '../data/demo-market';
import { getMarketSettings, readStore, writeStore } from '../store/db';
import { resolveModelConfig } from './llm';
import { runRole1Scanner } from './role1-scanner';
import { runRole2News } from './role2-news';
import { runRole3Sentiment } from './role3-sentiment';
import { runRole4Chart } from './role4-chart';
import { runRole5Risk } from './role5-risk';
import { runRole6Decision } from './role6-decision';

export async function executeCouncilPipeline(
  market: MarketType = 'US',
  requestedSymbol?: string
): Promise<CouncilPipelineRun> {
  const store = await readStore();
  const partition = store.markets[market];
  const settings = getMarketSettings(store, market);
  const { portfolio } = partition;

  const normalizedRequested = requestedSymbol
    ? normalizeSymbolForMarket(requestedSymbol, market).symbol
    : undefined;

  const universe = Array.from(
    new Set([
      ...partition.watchlistUniverse.map((s) => normalizeSymbolForMarket(s, market).symbol),
      ...(normalizedRequested ? [normalizedRequested] : []),
    ])
  );

  // Stage 1: Role 1 — Opportunity Scanner within the selected market ONLY
  const snapshots = await fetchUniverseSnapshots(universe, market, settings.dataSource);
  const role1 = await runRole1Scanner({
    market,
    settings,
    snapshots,
    focusSymbol: requestedSymbol,
  });

  const targetSymbol = role1.selectedCandidate.symbol;

  // Fetch deep multi-timeframe candles, 24hr news RSS, and social forum mentions in parallel
  const marketDetail = await fetchMultiTimeframeData(targetSymbol, market, settings.dataSource);
  const [newsFeed, socialFeed] = await Promise.all([
    fetchStockNews(
      marketDetail.technical.symbol,
      market,
      settings.dataSource,
      marketDetail.technical.name
    ),
    fetchSocialDiscussions(
      marketDetail.technical.symbol,
      market,
      settings.dataSource,
      marketDetail.technical.name
    ),
  ]);

  // Stage 2: Role 2 (News), Role 3 (Sentiment), Role 4 (Chart) run in parallel
  const [role2, role3, role4] = await Promise.all([
    runRole2News({
      settings,
      technical: marketDetail.technical,
      rawNews: newsFeed.items,
    }),
    runRole3Sentiment({
      settings,
      technical: marketDetail.technical,
      mentions: socialFeed.mentions,
      buzzChangePct: socialFeed.buzzChangePct,
    }),
    runRole4Chart({
      settings,
      technical: marketDetail.technical,
      candlesByTimeframe: marketDetail.candlesByTimeframe,
    }),
  ]);

  // Stage 3: Role 5 — Risk Manager (isolated to this market's portfolio & limits)
  const role5 = await runRole5Risk({
    settings,
    technical: marketDetail.technical,
    chartReport: role4,
    portfolio,
  });

  // Stage 4: Role 6 — Final Decision Maker
  const role6 = await runRole6Decision({
    settings,
    role1,
    role2,
    role3,
    role4,
    role5,
  });

  const runId = `run-${market.toLowerCase()}-${Date.now()}`;
  const journalId = `jrn-${market.toLowerCase()}-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const modelCfg = resolveModelConfig(settings);

  const run: CouncilPipelineRun = {
    id: runId,
    market,
    exchange: marketDetail.technical.exchange,
    currency: marketDetail.technical.currency,
    symbol: marketDetail.technical.symbol,
    createdAt,
    providerUsed: modelCfg.provider,
    modelUsed: modelCfg.model,
    technical: marketDetail.technical,
    candlesByTimeframe: marketDetail.candlesByTimeframe,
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
    exchange: marketDetail.technical.exchange,
    currency: marketDetail.technical.currency,
    runId,
    createdAt,
    symbol: marketDetail.technical.symbol,
    name: marketDetail.technical.name,
    action: role6.action,
    confidence: role6.confidence,
    entryPrice: marketDetail.technical.price,
    stopLoss: role6.stopLoss,
    targetPrice: role6.targetPrice,
    riskRewardRatio: role6.riskRewardRatio,
    shares: role6.finalShares,
    outcome: role6.finalShares > 0 ? 'OPEN' : 'SKIPPED',
    roleVerdicts: {
      scanner: role1.selectedCandidate.score,
      news: role2.verdict,
      sentiment: role3.verdict,
      chart: role4.verdict,
      risk: role5.verdict,
    },
    decisionSummary: role6.reasoning,
    postMortemNote: '',
    ruleAdjustment: role6.ruleFeedbackSuggestion,
  };

  partition.runs = [run, ...partition.runs].slice(0, 15);
  partition.journal = [journalEntry, ...partition.journal].slice(0, 100);
  await writeStore(store);

  return run;
}
