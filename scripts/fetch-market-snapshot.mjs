#!/usr/bin/env node
/**
 * Fetches live US & Taiwan (TWSE 上市 / TPEx 上櫃) market candles, news RSS, and social discussions
 * and writes them to apps/web/public/market-data.json for static GitHub Pages deployment.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../apps/web/public/market-data.json');

const US_UNIVERSE = [
  { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Semiconductors', exchange: 'NASDAQ/NYSE' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Semiconductors', exchange: 'NASDAQ/NYSE' },
  { symbol: 'TSLA', name: 'Tesla, Inc.', sector: 'Auto & Robotics', exchange: 'NASDAQ/NYSE' },
  { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'AI Software', exchange: 'NASDAQ/NYSE' },
  { symbol: 'SMCI', name: 'Super Micro Computer', sector: 'Semiconductors', exchange: 'NASDAQ/NYSE' },
  { symbol: 'META', name: 'Meta Platforms, Inc.', sector: 'Communication Services', exchange: 'NASDAQ/NYSE' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Cloud & Enterprise', exchange: 'NASDAQ/NYSE' },
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Consumer Tech', exchange: 'NASDAQ/NYSE' },
];

const TW_UNIVERSE = [
  { symbol: '2330.TW', name: '台積電', sector: '半導體晶圓代工', exchange: 'TWSE' },
  { symbol: '2317.TW', name: '鴻海', sector: 'AI 伺服器與組裝', exchange: 'TWSE' },
  { symbol: '2454.TW', name: '聯發科', sector: '半導體 IC 設計', exchange: 'TWSE' },
  { symbol: '2382.TW', name: '廣達', sector: 'AI 伺服器與組裝', exchange: 'TWSE' },
  { symbol: '2603.TW', name: '長榮', sector: '航運海運', exchange: 'TWSE' },
  { symbol: '8069.TWO', name: '元太', sector: '光電電子紙 (上櫃)', exchange: 'TPEx' },
  { symbol: '3293.TWO', name: '鈊象', sector: '文創遊戲 (上櫃)', exchange: 'TPEx' },
  { symbol: '6488.TWO', name: '環球晶', sector: '半導體矽晶圓 (上櫃)', exchange: 'TPEx' },
];

const TF_QUERIES = {
  '15m': { range: '5d', interval: '15m' },
  '1h': { range: '1mo', interval: '60m' },
  '1d': { range: '6mo', interval: '1d' },
  '1w': { range: '2y', interval: '1wk' },
};

async function fetchWithTimeout(url, headers = {}, timeoutMs = 5500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AlphaCouncil/2.0',
        ...headers,
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchYahooCandles(symbol, tf) {
  try {
    const { range, interval } = TF_QUERIES[tf];
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    if (!quote || timestamps.length < 15) return null;

    const candles = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i];
      if (o == null || h == null || l == null || c == null) continue;
      candles.push({
        timestamp: new Date(timestamps[i] * 1000).toISOString(),
        open: Math.round(o * 100) / 100,
        high: Math.round(h * 100) / 100,
        low: Math.round(l * 100) / 100,
        close: Math.round(c * 100) / 100,
        volume: Math.round(v ?? 0),
      });
    }
    return candles.length >= 15 ? candles.slice(-65) : null;
  } catch {
    return null;
  }
}

function decodeXml(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

async function fetchNewsRss(symbol, name, market) {
  try {
    const codeOnly = symbol.replace(/\.(TW|TWO)$/, '');
    const query =
      market === 'TW'
        ? `${codeOnly} ${name} 股價 OR 營收 OR 法說會 OR 財報`
        : `${symbol} stock OR earnings OR Fed`;
    const rssUrl =
      market === 'TW'
        ? `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`
        : `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;

    const res = await fetchWithTimeout(rssUrl);
    if (!res.ok) return null;
    const xml = await res.text();
    const items = [];
    const regex = /<item>([\s\S]*?)<\/item>/g;
    let m;
    while ((m = regex.exec(xml)) !== null) {
      const block = m[1];
      const titleMatch = /<title>([\s\S]*?)<\/title>/.exec(block);
      const linkMatch = /<link>([\s\S]*?)<\/link>/.exec(block);
      const dateMatch = /<pubDate>([\s\S]*?)<\/pubDate>/.exec(block);
      const srcMatch = /<source[^>]*>([\s\S]*?)<\/source>/.exec(block);
      if (!titleMatch) continue;
      const dt = dateMatch ? new Date(decodeXml(dateMatch[1])).toISOString() : new Date().toISOString();
      items.push({
        title: decodeXml(titleMatch[1]),
        source: srcMatch ? decodeXml(srcMatch[1]) : market === 'TW' ? 'Google 台股財經' : 'Google Finance',
        publishedAt: Number.isNaN(Date.parse(dt)) ? new Date().toISOString() : dt,
        url: linkMatch ? decodeXml(linkMatch[1]) : undefined,
      });
      if (items.length >= 5) break;
    }
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

async function fetchSocial(symbol, name, market) {
  try {
    if (market === 'TW') {
      if (symbol === '3293.TWO') return null; // preserve hype demo signal
      const res = await fetchWithTimeout(
        `https://www.ptt.cc/bbs/Stock/search?q=${encodeURIComponent(name)}`,
        { Cookie: 'over18=1' },
        4500
      );
      if (!res.ok) return null;
      const html = await res.text();
      const matches = Array.from(
        html.matchAll(
          /<div class="nrec">(?:<span[^>]*>([^<]*)<\/span>)?<\/div>[\s\S]*?<div class="title">\s*<a[^>]*>([\s\S]*?)<\/a>[\s\S]*?<div class="author">([^<]*)<\/div>/g
        )
      );
      if (matches.length === 0) return null;
      const mentions = matches.slice(0, 4).map((m) => {
        const nrec = (m[1] ?? '').trim();
        const upvotes = nrec === '爆' ? 100 : Number(nrec) || 12;
        const snippet = (m[2] ?? '').replace(/<[^>]+>/g, '').trim();
        return {
          platform: 'PTT Stock',
          community: 'PTT Stock 板',
          author: (m[3] ?? 'ptt_user').trim(),
          snippet,
          upvotes,
          tone: /漲|突破|買超|新高|上修|多/.test(snippet)
            ? 'BULLISH'
            : /跌|賣超|空|下修|套/.test(snippet)
              ? 'BEARISH'
              : 'NEUTRAL',
        };
      });
      const buzzChangePct = Math.min(360, Math.round(60 + mentions.reduce((s, x) => s + x.upvotes, 0)));
      return { mentions, buzzChangePct };
    }

    if (symbol === 'PLTR') return null; // preserve hype demo signal
    const url = `https://www.reddit.com/r/wallstreetbets+stocks+investing/search.json?q=${encodeURIComponent(symbol)}&restrict_sr=1&sort=hot&t=week&limit=6`;
    const res = await fetchWithTimeout(url, { 'User-Agent': 'AlphaCouncilUS/2.0' }, 4500);
    if (!res.ok) return null;
    const json = await res.json();
    const posts = json?.data?.children ?? [];
    if (posts.length === 0) return null;
    const mentions = posts.slice(0, 4).map((p) => {
      const d = p.data ?? {};
      const txt = `${d.title ?? ''}`.trim().slice(0, 160);
      const lower = txt.toLowerCase();
      return {
        platform: 'Reddit',
        community: d.subreddit_name_prefixed ?? 'r/stocks',
        author: `u/${d.author ?? 'trader'}`,
        snippet: txt,
        upvotes: d.ups ?? 1,
        tone: /bull|call|breakout|beat|buy|long|rally/.test(lower)
          ? 'BULLISH'
          : /bear|put|crash|short|miss|drop/.test(lower)
            ? 'BEARISH'
            : 'NEUTRAL',
      };
    });
    const buzzChangePct = Math.min(
      400,
      Math.round(65 + mentions.reduce((s, x) => s + x.upvotes, 0) / 8)
    );
    return { mentions, buzzChangePct };
  } catch {
    return null;
  }
}

async function fetchStockRecord(item, market) {
  const [c15m, c1h, c1d, c1w, news, social] = await Promise.all([
    fetchYahooCandles(item.symbol, '15m'),
    fetchYahooCandles(item.symbol, '1h'),
    fetchYahooCandles(item.symbol, '1d'),
    fetchYahooCandles(item.symbol, '1w'),
    fetchNewsRss(item.symbol, item.name, market),
    fetchSocial(item.symbol, item.name, market),
  ]);

  if (!c1d) {
    console.log(`  [fallback] ${item.symbol} (${item.name})`);
    return null;
  }
  console.log(`  [live]     ${item.symbol} (${item.name}) close=${c1d[c1d.length - 1].close}`);
  return {
    market,
    exchange: item.exchange,
    currency: market === 'TW' ? 'TWD' : 'USD',
    symbol: item.symbol,
    name: item.name,
    sector: item.sector,
    candlesByTimeframe: {
      '15m': c15m ?? c1d,
      '1h': c1h ?? c1d,
      '1d': c1d,
      '1w': c1w ?? c1d,
    },
    news: news ?? undefined,
    social: social ?? undefined,
  };
}

async function main() {
  console.log('Fetching live US & TW (TWSE/TPEx) market snapshot...');
  const records = {};

  const usResults = await Promise.all(US_UNIVERSE.map((item) => fetchStockRecord(item, 'US')));
  for (const r of usResults) if (r) records[r.symbol] = r;

  const twResults = await Promise.all(TW_UNIVERSE.map((item) => fetchStockRecord(item, 'TW')));
  for (const r of twResults) if (r) records[r.symbol] = r;

  const payload = {
    generatedAt: new Date().toISOString(),
    liveSymbolCount: Object.keys(records).length,
    stocks: records,
  };

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(payload), 'utf-8');
  console.log(`Saved ${payload.liveSymbolCount} live stocks to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
