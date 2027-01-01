import type { MarketDataSource, MarketType } from '@council/shared';
import { getDemoProfile, normalizeSymbolForMarket } from './demo-market';

export interface RawNewsItem {
  title: string;
  source: string;
  publishedAt: string;
  url?: string;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssItems(xml: string, defaultSource: string): RawNewsItem[] {
  const items: RawNewsItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const titleMatch = /<title>([\s\S]*?)<\/title>/.exec(block);
    const linkMatch = /<link>([\s\S]*?)<\/link>/.exec(block);
    const pubDateMatch = /<pubDate>([\s\S]*?)<\/pubDate>/.exec(block);
    const sourceMatch = /<source[^>]*>([\s\S]*?)<\/source>/.exec(block);

    if (!titleMatch) continue;
    const rawTitle = decodeXmlEntities(titleMatch[1]);
    const parsedDate = pubDateMatch
      ? new Date(decodeXmlEntities(pubDateMatch[1])).toISOString()
      : new Date().toISOString();

    items.push({
      title: rawTitle,
      source: sourceMatch ? decodeXmlEntities(sourceMatch[1]) : defaultSource,
      publishedAt: Number.isNaN(Date.parse(parsedDate)) ? new Date().toISOString() : parsedDate,
      url: linkMatch ? decodeXmlEntities(linkMatch[1]) : undefined,
    });
    if (items.length >= 6) break;
  }

  return items;
}

export async function fetchStockNews(
  rawSymbol: string,
  market: MarketType = 'US',
  sourceMode: MarketDataSource = 'live_with_fallback',
  displayName?: string
): Promise<{ items: RawNewsItem[]; source: 'rss_live' | 'demo_fallback' }> {
  const norm = normalizeSymbolForMarket(rawSymbol, market);
  const profile = getDemoProfile(norm.symbol, market);

  if (sourceMode === 'demo_only') {
    return {
      items: profile.demoNews.map((n) => ({
        title: n.title,
        source: n.source,
        publishedAt: n.publishedAt,
        url: n.url,
      })),
      source: 'demo_fallback',
    };
  }

  try {
    const query =
      market === 'TW'
        ? `${norm.codeOnly} ${displayName || profile.name} 股價 OR 營收 OR 法說會 OR 財報`
        : `${norm.symbol} stock OR earnings OR Fed`;

    const rssUrl =
      market === 'TW'
        ? `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`
        : `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(rssUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 AlphaCouncil/1.0',
      },
      cache: 'no-store',
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`RSS HTTP ${res.status}`);
    const xml = await res.text();
    const parsed = parseRssItems(xml, market === 'TW' ? 'Google 台股財經 RSS' : 'Google Finance RSS');
    if (parsed.length === 0) throw new Error('Empty RSS feed');
    return { items: parsed, source: 'rss_live' };
  } catch {
    return {
      items: profile.demoNews.map((n) => ({
        title: n.title,
        source: n.source,
        publishedAt: n.publishedAt,
        url: n.url,
      })),
      source: 'demo_fallback',
    };
  }
}
