import type { MarketDataSource, MarketType, SignalDirection, SocialMention } from '@council/shared';
import { getDemoProfile, normalizeSymbolForMarket } from './demo-market';

interface RedditListing {
  data?: {
    children?: Array<{
      data?: {
        title?: string;
        selftext?: string;
        subreddit_name_prefixed?: string;
        author?: string;
        ups?: number;
      };
    }>;
  };
}

function quickTone(text: string): SignalDirection {
  const lower = text.toLowerCase();
  const bullWords = [
    'calls',
    'breakout',
    'bull',
    'moon',
    'beat',
    'buy',
    'long',
    'growth',
    'rally',
    'strong',
    '漲停',
    '買超',
    '突破',
    '創高',
    '多頭',
    '利多',
    '法說',
    '上修',
  ];
  const bearWords = [
    'puts',
    'short',
    'crash',
    'dump',
    'overvalued',
    'bear',
    'miss',
    'hype',
    'bubble',
    'drop',
    '跌停',
    '賣超',
    '跌破',
    '空頭',
    '利空',
    '下修',
    '炒作',
    '套牢',
  ];
  let score = 0;
  for (const w of bullWords) if (lower.includes(w)) score++;
  for (const w of bearWords) if (lower.includes(w)) score--;
  if (score > 0) return 'BULLISH';
  if (score < 0) return 'BEARISH';
  return 'NEUTRAL';
}

async function fetchPttStockDiscussions(codeOnly: string, displayName: string): Promise<{
  mentions: SocialMention[];
  buzzChangePct: number;
} | null> {
  try {
    const query = encodeURIComponent(displayName && !displayName.startsWith('台股 ') ? displayName : codeOnly);
    const url = `https://www.ptt.cc/bbs/Stock/search?q=${query}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 AlphaCouncilTW/1.0',
        Cookie: 'over18=1',
      },
      cache: 'no-store',
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = await res.text();

    const matches = Array.from(
      html.matchAll(
        /<div class="nrec">(?:<span[^>]*>([^<]*)<\/span>)?<\/div>[\s\S]*?<div class="title">\s*<a[^>]*>([\s\S]*?)<\/a>[\s\S]*?<div class="author">([^<]*)<\/div>/g
      )
    );

    if (matches.length === 0) return null;

    const mentions: SocialMention[] = matches.slice(0, 5).map((m) => {
      const nrec = (m[1] ?? '').trim();
      const upvotes = nrec === '爆' ? 100 : nrec.startsWith('X') ? 5 : Number(nrec) || 12;
      const title = (m[2] ?? '').replace(/<[^>]+>/g, '').trim();
      const author = (m[3] ?? 'ptt_user').trim();
      return {
        platform: 'PTT Stock',
        community: 'PTT Stock 板',
        author,
        snippet: title,
        upvotes,
        tone: quickTone(title),
      };
    });

    const totalHeat = mentions.reduce((s, x) => s + x.upvotes, 0);
    const buzzChangePct = Math.min(380, Math.round(55 + totalHeat * 0.9));
    return { mentions, buzzChangePct };
  } catch {
    return null;
  }
}

export async function fetchSocialDiscussions(
  rawSymbol: string,
  market: MarketType = 'US',
  sourceMode: MarketDataSource = 'live_with_fallback',
  displayName?: string
): Promise<{
  mentions: SocialMention[];
  buzzChangePct: number;
  source: 'reddit_live' | 'ptt_live' | 'demo_fallback';
}> {
  const norm = normalizeSymbolForMarket(rawSymbol, market);
  const profile = getDemoProfile(norm.symbol, market);

  if (sourceMode === 'demo_only') {
    return {
      mentions: profile.demoSocial,
      buzzChangePct: profile.buzzChangePct,
      source: 'demo_fallback',
    };
  }

  if (market === 'TW') {
    // Keep intentional hype demo profile intact for 3293.TWO so users can experience hype detection cleanly
    if (norm.symbol !== '3293.TWO') {
      const ptt = await fetchPttStockDiscussions(norm.codeOnly, displayName || profile.name);
      if (ptt && ptt.mentions.length > 0) {
        return {
          mentions: ptt.mentions,
          buzzChangePct: ptt.buzzChangePct,
          source: 'ptt_live',
        };
      }
    }
    return {
      mentions: profile.demoSocial,
      buzzChangePct: profile.buzzChangePct,
      source: 'demo_fallback',
    };
  }

  try {
    const url = `https://www.reddit.com/r/wallstreetbets+stocks+investing/search.json?q=${encodeURIComponent(norm.symbol)}&restrict_sr=1&sort=hot&t=week&limit=10`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AlphaCouncilUS/1.0 (Stock Sentiment Monitor)',
      },
      cache: 'no-store',
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`Reddit HTTP ${res.status}`);
    const json = (await res.json()) as RedditListing;
    const posts = json.data?.children ?? [];
    if (posts.length === 0) throw new Error('No Reddit mentions');

    const mentions: SocialMention[] = posts.slice(0, 6).map((p) => {
      const d = p.data ?? {};
      const combined = `${d.title ?? ''} ${(d.selftext ?? '').slice(0, 140)}`.trim();
      return {
        platform: 'Reddit',
        community: d.subreddit_name_prefixed ?? 'r/stocks',
        author: `u/${d.author ?? 'trader'}`,
        snippet: combined.slice(0, 180),
        upvotes: d.ups ?? 1,
        tone: quickTone(combined),
      };
    });

    const totalUpvotes = mentions.reduce((sum, m) => sum + m.upvotes, 0);
    const buzzChangePct = Math.min(420, Math.round(60 + totalUpvotes / 8));

    return {
      mentions,
      buzzChangePct,
      source: 'reddit_live',
    };
  } catch {
    return {
      mentions: profile.demoSocial,
      buzzChangePct: profile.buzzChangePct,
      source: 'demo_fallback',
    };
  }
}
