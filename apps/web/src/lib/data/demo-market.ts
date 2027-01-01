import type { Candle, ExchangeBoard, MarketType, SocialMention, Timeframe } from '@council/shared';

export interface DemoStockProfile {
  market: MarketType;
  exchange: ExchangeBoard;
  currency: 'USD' | 'TWD';
  symbol: string;
  name: string;
  sector: string;
  basePrice: number;
  trendBias: 'up' | 'down' | 'range' | 'hype_fade';
  lastDayGapPct: number;
  lastDayChangePct: number;
  lastDayVolMultiplier: number;
  buzzChangePct: number;
  demoNews: Array<{
    title: string;
    source: string;
    publishedAt: string;
    url?: string;
    hintCategory:
      | 'earnings'
      | 'rate_policy'
      | 'product_launch'
      | 'guidance'
      | 'regulatory'
      | 'macro_sector';
    hintImpact: 'BULLISH' | 'BEARISH' | 'PRICED_IN' | 'NEUTRAL';
  }>;
  demoSocial: SocialMention[];
}

const nowIso = (hoursAgo: number) =>
  new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();

export const KNOWN_TPEX_CODES = new Set([
  '8069',
  '3293',
  '6488',
  '3529',
  '5274',
  '3105',
  '6187',
  '5347',
  '8299',
  '3680',
  '6446',
  '3324',
  '5483',
  '3131',
  '6510',
]);

export function normalizeSymbolForMarket(raw: string, market: MarketType): {
  symbol: string;
  exchange: ExchangeBoard;
  codeOnly: string;
} {
  const cleaned = raw.trim().toUpperCase();
  if (market === 'US') {
    const sym = cleaned.replace(/\.(TW|TWO)$/, '');
    return { symbol: sym, exchange: 'NASDAQ/NYSE', codeOnly: sym };
  }

  // TW Market: handle 2330, 2330.TW, 8069, 8069.TWO
  if (cleaned.endsWith('.TWO')) {
    return { symbol: cleaned, exchange: 'TPEx', codeOnly: cleaned.replace(/\.TWO$/, '') };
  }
  if (cleaned.endsWith('.TW')) {
    return { symbol: cleaned, exchange: 'TWSE', codeOnly: cleaned.replace(/\.TW$/, '') };
  }

  const codeOnly = cleaned;
  if (KNOWN_TPEX_CODES.has(codeOnly)) {
    return { symbol: `${codeOnly}.TWO`, exchange: 'TPEx', codeOnly };
  }
  return { symbol: `${codeOnly}.TW`, exchange: 'TWSE', codeOnly };
}

export const DEMO_PROFILES: Record<string, DemoStockProfile> = {
  // ===========================
  // 美股 (US)
  // ===========================
  NVDA: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    sector: 'Semiconductors',
    basePrice: 142.5,
    trendBias: 'up',
    lastDayGapPct: 2.6,
    lastDayChangePct: 4.8,
    lastDayVolMultiplier: 2.55,
    buzzChangePct: 168,
    demoNews: [
      {
        title: 'NVIDIA Unveils Next-Gen Rubin Rack Architecture Ahead of Schedule With Tier-1 Cloud Commitments',
        source: 'Reuters Finance',
        publishedAt: nowIso(2),
        hintCategory: 'product_launch',
        hintImpact: 'BULLISH',
      },
      {
        title: 'Hyperscaler AI CapEx Survey Raises 2027 GPU Server Spending Forecast by 18%',
        source: 'Bloomberg Tech',
        publishedAt: nowIso(5),
        hintCategory: 'macro_sector',
        hintImpact: 'BULLISH',
      },
      {
        title: 'Fed Minutes Signal Data-Dependent Rate Path; Growth Tech Multiples Stabilize',
        source: 'WSJ Markets',
        publishedAt: nowIso(11),
        hintCategory: 'rate_policy',
        hintImpact: 'PRICED_IN',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/stocks',
        author: 'u/semi_quant',
        snippet: 'NVDA volume is actually backing the breakout today (>2.5x avg). Hyperscaler capex guide removes Q1 digestion fears.',
        upvotes: 412,
        tone: 'BULLISH',
      },
      {
        platform: 'Reddit',
        community: 'r/wallstreetbets',
        author: 'u/leatherjacket_calls',
        snippet: 'Clean break over resistance on heavy institutional tape, watching pullback to VWAP/EMA20 for entry.',
        upvotes: 289,
        tone: 'BULLISH',
      },
    ],
  },
  PLTR: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'PLTR',
    name: 'Palantir Technologies',
    sector: 'AI Software',
    basePrice: 74.2,
    trendBias: 'hype_fade',
    lastDayGapPct: 2.1,
    lastDayChangePct: 3.9,
    lastDayVolMultiplier: 1.08,
    buzzChangePct: 345,
    demoNews: [
      {
        title: 'Palantir Commercial AI Bootcamp Pipeline Expands Across Mid-Market Enterprises',
        source: 'CNBC',
        publishedAt: nowIso(3),
        hintCategory: 'product_launch',
        hintImpact: 'PRICED_IN',
      },
      {
        title: 'Analyst Notes Palantir Trades at 48x Forward Sales After 3-Month Retail-Driven Surge',
        source: 'Barron’s',
        publishedAt: nowIso(8),
        hintCategory: 'guidance',
        hintImpact: 'BEARISH',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/wallstreetbets',
        author: 'u/yolo_aip_moon',
        snippet: 'PLTR TO $150 NEXT WEEK!! Everyone in my group chat is buying weekly calls!',
        upvotes: 980,
        tone: 'BULLISH',
      },
      {
        platform: 'Reddit',
        community: 'r/stocks',
        author: 'u/tape_reader_ny',
        snippet: 'Warning: social chatter is 3.5x normal yet volume is barely 1.08x average. Classic retail hype divergence.',
        upvotes: 185,
        tone: 'BEARISH',
      },
    ],
  },
  TSLA: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    sector: 'Auto & Robotics',
    basePrice: 368.4,
    trendBias: 'up',
    lastDayGapPct: 3.1,
    lastDayChangePct: 4.4,
    lastDayVolMultiplier: 2.25,
    buzzChangePct: 210,
    demoNews: [
      {
        title: 'Tesla Reports Higher-Than-Expected Energy Storage Deployments and FSD Fleet Mileage Milestone',
        source: 'MarketWatch',
        publishedAt: nowIso(4),
        hintCategory: 'earnings',
        hintImpact: 'BULLISH',
      },
      {
        title: 'NHTSA Requests Additional Telemetry Data on Unsupervised Robotaxi Pilot Corridors',
        source: 'Reuters',
        publishedAt: nowIso(9),
        hintCategory: 'regulatory',
        hintImpact: 'BEARISH',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/wallstreetbets',
        author: 'u/megapack_bull',
        snippet: 'Energy margin is the real story here, volume finally expanded above 2x on the gap.',
        upvotes: 520,
        tone: 'BULLISH',
      },
    ],
  },
  AMD: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'AMD',
    name: 'Advanced Micro Devices',
    sector: 'Semiconductors',
    basePrice: 158.9,
    trendBias: 'up',
    lastDayGapPct: 2.2,
    lastDayChangePct: 3.7,
    lastDayVolMultiplier: 2.18,
    buzzChangePct: 125,
    demoNews: [
      {
        title: 'AMD Instinct MI350 Data Center Adoption Gains Two New Enterprise Cloud Wins',
        source: 'Yahoo Finance',
        publishedAt: nowIso(3),
        hintCategory: 'product_launch',
        hintImpact: 'BULLISH',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/stocks',
        author: 'u/chip_cycle',
        snippet: 'AMD finally catching a bid with >2x volume and MACD crossing positive.',
        upvotes: 310,
        tone: 'BULLISH',
      },
    ],
  },
  SMCI: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'SMCI',
    name: 'Super Micro Computer',
    sector: 'Semiconductors',
    basePrice: 38.6,
    trendBias: 'down',
    lastDayGapPct: -3.2,
    lastDayChangePct: -5.4,
    lastDayVolMultiplier: 2.48,
    buzzChangePct: 195,
    demoNews: [
      {
        title: 'Super Micro Guides Gross Margin Below Consensus Amid Liquid-Cooling Price Competition',
        source: 'Bloomberg',
        publishedAt: nowIso(2),
        hintCategory: 'guidance',
        hintImpact: 'BEARISH',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/wallstreetbets',
        author: 'u/margin_compress',
        snippet: 'Gap down on 2.5x volume with margin guide cut. Narrative flipped fast.',
        upvotes: 430,
        tone: 'BEARISH',
      },
    ],
  },
  META: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'META',
    name: 'Meta Platforms, Inc.',
    sector: 'Communication Services',
    basePrice: 612.8,
    trendBias: 'up',
    lastDayGapPct: 1.9,
    lastDayChangePct: 3.6,
    lastDayVolMultiplier: 2.12,
    buzzChangePct: 112,
    demoNews: [
      {
        title: 'Meta Ad Impressions and AI Recommendation Engagement Beat Street Estimates',
        source: 'CNBC',
        publishedAt: nowIso(4),
        hintCategory: 'earnings',
        hintImpact: 'BULLISH',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/investing',
        author: 'u/ad_tech_pro',
        snippet: 'META quietly breaks out of a 3-week flag with strong volume and almost no retail FOMO.',
        upvotes: 265,
        tone: 'BULLISH',
      },
    ],
  },
  MSFT: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    sector: 'Cloud & Enterprise',
    basePrice: 446.2,
    trendBias: 'range',
    lastDayGapPct: 0.4,
    lastDayChangePct: 0.9,
    lastDayVolMultiplier: 1.15,
    buzzChangePct: 32,
    demoNews: [
      {
        title: 'Microsoft Azure AI Foundry Adds Multi-Model Enterprise Governance Tools',
        source: 'TechCrunch',
        publishedAt: nowIso(6),
        hintCategory: 'product_launch',
        hintImpact: 'NEUTRAL',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/investing',
        author: 'u/steady_compounder',
        snippet: 'MSFT consolidating neatly near 20-EMA, waiting for earnings catalyst.',
        upvotes: 118,
        tone: 'NEUTRAL',
      },
    ],
  },
  AAPL: {
    market: 'US',
    exchange: 'NASDAQ/NYSE',
    currency: 'USD',
    symbol: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Consumer Tech',
    basePrice: 238.5,
    trendBias: 'range',
    lastDayGapPct: 0.3,
    lastDayChangePct: -0.6,
    lastDayVolMultiplier: 0.94,
    buzzChangePct: 48,
    demoNews: [
      {
        title: 'Apple Services Revenue Growth Offsets Mixed Asia Smartphone Sell-Through Data',
        source: 'WSJ',
        publishedAt: nowIso(8),
        hintCategory: 'earnings',
        hintImpact: 'PRICED_IN',
      },
    ],
    demoSocial: [
      {
        platform: 'Reddit',
        community: 'r/stocks',
        author: 'u/cupertino_watch',
        snippet: 'Range-bound tape on light volume, better opportunities elsewhere right now.',
        upvotes: 96,
        tone: 'NEUTRAL',
      },
    ],
  },

  // ===========================
  // 台股上市 (TWSE .TW) 與 上櫃 (TPEx .TWO)
  // ===========================
  '2330.TW': {
    market: 'TW',
    exchange: 'TWSE',
    currency: 'TWD',
    symbol: '2330.TW',
    name: '台積電',
    sector: '半導體晶圓代工',
    basePrice: 1085.0,
    trendBias: 'up',
    lastDayGapPct: 2.3,
    lastDayChangePct: 4.1,
    lastDayVolMultiplier: 2.42,
    buzzChangePct: 162,
    demoNews: [
      {
        title: '台積電 2 奈米與 CoWoS 先進封裝產能滿載，法說上修全年美元營收成長預期',
        source: '經濟日報',
        publishedAt: nowIso(2),
        hintCategory: 'earnings',
        hintImpact: 'BULLISH',
      },
      {
        title: '外資單日回補台股半導體權值股逾 240 億元，加權指數站回月線之上',
        source: '工商時報',
        publishedAt: nowIso(5),
        hintCategory: 'macro_sector',
        hintImpact: 'BULLISH',
      },
      {
        title: '台灣央行維持政策利率不變，強調新台幣匯率動態穩定',
        source: '鉅亨網',
        publishedAt: nowIso(10),
        hintCategory: 'rate_policy',
        hintImpact: 'PRICED_IN',
      },
    ],
    demoSocial: [
      {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author: 'tsmc_cowos',
        snippet: '今天2330量能放大到2.4倍不是散戶拉的，外資連買搭配法說上修毛利率，結構很紮實。',
        upvotes: 388,
        tone: 'BULLISH',
      },
      {
        platform: 'Dcard/CMoney',
        community: 'CMoney 股市爆料同學會',
        author: '晶圓觀察家',
        snippet: '日線跟週線同步多頭排列，回測十日線或EMA20都有承接力道，守好停損即可。',
        upvotes: 215,
        tone: 'BULLISH',
      },
    ],
  },
  '2317.TW': {
    market: 'TW',
    exchange: 'TWSE',
    currency: 'TWD',
    symbol: '2317.TW',
    name: '鴻海',
    sector: 'AI 伺服器與組裝',
    basePrice: 214.5,
    trendBias: 'up',
    lastDayGapPct: 2.1,
    lastDayChangePct: 3.8,
    lastDayVolMultiplier: 2.26,
    buzzChangePct: 145,
    demoNews: [
      {
        title: '鴻海月營收創歷年同期新高，AI 機櫃出貨逐季放量帶動毛利結構優化',
        source: '鉅亨網',
        publishedAt: nowIso(3),
        hintCategory: 'earnings',
        hintImpact: 'BULLISH',
      },
      {
        title: '北美雲端大廠擴大液冷伺服器拉貨，台系代工供應鏈受惠',
        source: '財訊快報',
        publishedAt: nowIso(7),
        hintCategory: 'macro_sector',
        hintImpact: 'BULLISH',
      },
    ],
    demoSocial: [
      {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author: 'honhai_server',
        snippet: '公公今天出量超過均量兩倍直接過前高，投信跟外資同站買方，RSI與MACD同步翻強。',
        upvotes: 294,
        tone: 'BULLISH',
      },
    ],
  },
  '2454.TW': {
    market: 'TW',
    exchange: 'TWSE',
    currency: 'TWD',
    symbol: '2454.TW',
    name: '聯發科',
    sector: '半導體 IC 設計',
    basePrice: 1365.0,
    trendBias: 'up',
    lastDayGapPct: 1.8,
    lastDayChangePct: 3.2,
    lastDayVolMultiplier: 2.08,
    buzzChangePct: 118,
    demoNews: [
      {
        title: '聯發科發表新一代旗艦 AI 手機晶片與雲端 ASIC 合作進展，獲多家外資調升目標價',
        source: '經濟日報',
        publishedAt: nowIso(4),
        hintCategory: 'product_launch',
        hintImpact: 'BULLISH',
      },
    ],
    demoSocial: [
      {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author: 'ic_design_tw',
        snippet: '發哥跨入資料中心 ASIC 題材發酵，量能健康溫和放大，沒有過度散戶喊單。',
        upvotes: 176,
        tone: 'BULLISH',
      },
    ],
  },
  '2382.TW': {
    market: 'TW',
    exchange: 'TWSE',
    currency: 'TWD',
    symbol: '2382.TW',
    name: '廣達',
    sector: 'AI 伺服器與組裝',
    basePrice: 296.0,
    trendBias: 'range',
    lastDayGapPct: 0.5,
    lastDayChangePct: 1.1,
    lastDayVolMultiplier: 1.22,
    buzzChangePct: 58,
    demoNews: [
      {
        title: '廣達伺服器出貨維持高檔，法人關注匯率波動對單季業外影響',
        source: '工商時報',
        publishedAt: nowIso(6),
        hintCategory: 'guidance',
        hintImpact: 'PRICED_IN',
      },
    ],
    demoSocial: [
      {
        platform: 'Dcard/CMoney',
        community: 'Dcard 股票版',
        author: '肉鬆股東',
        snippet: '目前在箱型區間整理，成交量還沒放大出來，先觀察是否帶量站上季線。',
        upvotes: 88,
        tone: 'NEUTRAL',
      },
    ],
  },
  '2603.TW': {
    market: 'TW',
    exchange: 'TWSE',
    currency: 'TWD',
    symbol: '2603.TW',
    name: '長榮',
    sector: '航運海運',
    basePrice: 198.5,
    trendBias: 'down',
    lastDayGapPct: -2.6,
    lastDayChangePct: -4.5,
    lastDayVolMultiplier: 2.38,
    buzzChangePct: 184,
    demoNews: [
      {
        title: 'SCFI 上海出口集裝箱運價指數連三週走跌，歐洲線現貨運價承壓',
        source: '鉅亨網',
        publishedAt: nowIso(2),
        hintCategory: 'macro_sector',
        hintImpact: 'BEARISH',
      },
    ],
    demoSocial: [
      {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author: 'maritime_watch',
        snippet: '運價指數續跌加上今日帶量跳空跌破月線，水手先別急著接刀，等止跌訊號。',
        upvotes: 420,
        tone: 'BEARISH',
      },
    ],
  },
  '8069.TWO': {
    market: 'TW',
    exchange: 'TPEx',
    currency: 'TWD',
    symbol: '8069.TWO',
    name: '元太',
    sector: '光電電子紙 (上櫃)',
    basePrice: 288.5,
    trendBias: 'up',
    lastDayGapPct: 2.4,
    lastDayChangePct: 4.6,
    lastDayVolMultiplier: 2.34,
    buzzChangePct: 140,
    demoNews: [
      {
        title: '上櫃權值股元太彩色電子紙大尺寸看板出貨暢旺，歐美零售電子標籤訂單能見度看至下半年',
        source: '經濟日報',
        publishedAt: nowIso(3),
        hintCategory: 'earnings',
        hintImpact: 'BULLISH',
      },
      {
        title: '櫃買指數 OTC 放量突破整理區間，內資投信鎖碼中大型績優上櫃股',
        source: '財訊快報',
        publishedAt: nowIso(7),
        hintCategory: 'macro_sector',
        hintImpact: 'BULLISH',
      },
    ],
    demoSocial: [
      {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author: 'otc_alpha',
        snippet: '元太上櫃龍頭今天跳空放量 2.3 倍，投信連買且櫃買大盤同步轉強，技術面很漂亮。',
        upvotes: 248,
        tone: 'BULLISH',
      },
    ],
  },
  '3293.TWO': {
    market: 'TW',
    exchange: 'TPEx',
    currency: 'TWD',
    symbol: '3293.TWO',
    name: '鈊象',
    sector: '文創遊戲 (上櫃)',
    basePrice: 948.0,
    trendBias: 'hype_fade',
    lastDayGapPct: 2.0,
    lastDayChangePct: 3.6,
    lastDayVolMultiplier: 1.06, // 低量 vs 超高討論度 -> 觸發角色 3 炒作偵測
    buzzChangePct: 318,
    demoNews: [
      {
        title: '上櫃遊戲股王鈊象單月自結獲利持穩，市場關注海外授權成長基期墊高',
        source: '工商時報',
        publishedAt: nowIso(4),
        hintCategory: 'earnings',
        hintImpact: 'PRICED_IN',
      },
      {
        title: '法人提醒高價上櫃股短線本益比偏高，融資餘額連續攀升須留意籌碼凌亂',
        source: '鉅亨網',
        publishedAt: nowIso(9),
        hintCategory: 'guidance',
        hintImpact: 'BEARISH',
      },
    ],
    demoSocial: [
      {
        platform: 'Dcard/CMoney',
        community: 'CMoney 股市爆料同學會',
        author: '上櫃飆股衝衝衝',
        snippet: '3293 準備直接衝破 1200 啦！！全倉融資歐印不要怕，明天開盤直接鎖漲停！',
        upvotes: 860,
        tone: 'BULLISH',
      },
      {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author: 'chip_analyst_tw',
        snippet: '小心！社群討論度暴增三倍多，但櫃買實際成交量只有均量 1.06 倍，明顯無量喊單炒作背離。',
        upvotes: 192,
        tone: 'BEARISH',
      },
    ],
  },
  '6488.TWO': {
    market: 'TW',
    exchange: 'TPEx',
    currency: 'TWD',
    symbol: '6488.TWO',
    name: '環球晶',
    sector: '半導體矽晶圓 (上櫃)',
    basePrice: 422.0,
    trendBias: 'range',
    lastDayGapPct: 0.4,
    lastDayChangePct: -0.8,
    lastDayVolMultiplier: 0.92,
    buzzChangePct: 44,
    demoNews: [
      {
        title: '環球晶美國新廠持續推進認證，矽晶圓庫存去化仍需觀察成熟製程復甦步調',
        source: '經濟日報',
        publishedAt: nowIso(8),
        hintCategory: 'guidance',
        hintImpact: 'NEUTRAL',
      },
    ],
    demoSocial: [
      {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author: 'wafer_holder',
        snippet: '上櫃矽晶圓族群量能偏冷，目前還在底部整理尚未表態。',
        upvotes: 75,
        tone: 'NEUTRAL',
      },
    ],
  },
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashSymbol(str: string): number {
  let h = 1337;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 1000000;
  }
  return h;
}

export function getDemoProfile(rawSymbol: string, market: MarketType = 'US'): DemoStockProfile {
  const norm = normalizeSymbolForMarket(rawSymbol, market);
  if (DEMO_PROFILES[norm.symbol]) return DEMO_PROFILES[norm.symbol];

  const isTw = market === 'TW';
  return {
    market,
    exchange: norm.exchange,
    currency: isTw ? 'TWD' : 'USD',
    symbol: norm.symbol,
    name: isTw ? `台股 ${norm.codeOnly} (${norm.exchange === 'TPEx' ? '上櫃' : '上市'})` : `${norm.symbol} Inc.`,
    sector: isTw ? (norm.exchange === 'TPEx' ? '上櫃電子科技' : '上市電子工業') : 'US Equities',
    basePrice: isTw ? 85 + (hashSymbol(norm.symbol) % 260) : 125.0,
    trendBias: 'up',
    lastDayGapPct: 2.0,
    lastDayChangePct: 3.1,
    lastDayVolMultiplier: 2.05,
    buzzChangePct: 115,
    demoNews: [
      {
        title: isTw
          ? `${norm.codeOnly} 公布最新單月營收年增雙位數，法人關注法說會展望`
          : `${norm.symbol} Draws Institutional Accumulation Ahead of Quarterly Business Update`,
        source: isTw ? '鉅亨網' : 'MarketWire',
        publishedAt: nowIso(4),
        hintCategory: 'earnings',
        hintImpact: 'BULLISH',
      },
    ],
    demoSocial: [
      {
        platform: isTw ? 'PTT Stock' : 'Reddit',
        community: isTw ? 'PTT Stock 板' : 'r/stocks',
        author: isTw ? 'tw_trader' : 'u/us_equity_desk',
        snippet: isTw
          ? `持續追蹤 ${norm.codeOnly}，近五日量能與技術指標同步轉強。`
          : `Watching ${norm.symbol} closely as relative volume expands above 20-day average.`,
        upvotes: 84,
        tone: 'BULLISH',
      },
    ],
  };
}

export function generateDemoCandles(
  symbol: string,
  timeframe: Timeframe,
  market: MarketType = 'US',
  count = 65
): Candle[] {
  const profile = getDemoProfile(symbol, market);
  const rand = seededRandom(hashSymbol(`${profile.symbol}_${timeframe}`));
  const stepMsMap: Record<Timeframe, number> = {
    '15m': 15 * 60 * 1000,
    '1h': 60 * 60 * 1000,
    '1d': 24 * 60 * 60 * 1000,
    '1w': 7 * 24 * 60 * 60 * 1000,
  };
  const stepMs = stepMsMap[timeframe];
  const volatilityMap: Record<Timeframe, number> = {
    '15m': 0.0045,
    '1h': 0.0085,
    '1d': 0.017,
    '1w': 0.03,
  };
  const volScale = volatilityMap[timeframe];

  const driftPerBar =
    profile.trendBias === 'up'
      ? 0.0026
      : profile.trendBias === 'down'
        ? -0.0029
        : profile.trendBias === 'hype_fade'
          ? 0.0017
          : 0.0002;

  const startPrice = profile.basePrice / Math.pow(1 + driftPerBar, count * 0.7);
  let price = startPrice;
  const baseVolume =
    market === 'TW'
      ? 6_500_000 + (hashSymbol(profile.symbol) % 18_000_000)
      : 12_000_000 + (hashSymbol(profile.symbol) % 25_000_000);
  const candles: Candle[] = [];
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    const ts = new Date(now - (count - 1 - i) * stepMs).toISOString();
    const isLast = i === count - 1;
    const wave = Math.sin(i / 6) * volScale * 0.45;
    const noise = (rand() - 0.48) * volScale * 1.4;

    let open = price * (1 + (rand() - 0.5) * volScale * 0.35);
    let close = open * (1 + driftPerBar + wave + noise);
    let volume = Math.round(baseVolume * (0.75 + rand() * 0.55));

    if (isLast && (timeframe === '1d' || timeframe === '1h')) {
      const gapFactor =
        timeframe === '1d' ? profile.lastDayGapPct / 100 : (profile.lastDayGapPct / 100) * 0.35;
      const chgFactor =
        timeframe === '1d'
          ? profile.lastDayChangePct / 100
          : (profile.lastDayChangePct / 100) * 0.45;
      open = price * (1 + gapFactor);
      close = price * (1 + chgFactor);
      volume = Math.round(baseVolume * profile.lastDayVolMultiplier);
    }

    const high = Math.max(open, close) * (1 + rand() * volScale * 0.55);
    const low = Math.min(open, close) * (1 - rand() * volScale * 0.55);

    candles.push({
      timestamp: ts,
      open: Math.round(open * 100) / 100,
      high: Math.round(high * 100) / 100,
      low: Math.round(low * 100) / 100,
      close: Math.round(close * 100) / 100,
      volume,
    });

    price = close;
  }

  return candles;
}
