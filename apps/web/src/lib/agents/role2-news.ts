import { z } from 'zod';
import {
  formatPrice,
  type AnalyzedNewsItem,
  type AppSettings,
  type NewsCategory,
  type NewsImpact,
  type Role2NewsReport,
  type TechnicalSnapshot,
} from '@council/shared';
import type { RawNewsItem } from '../data/news';
import { getDemoProfile } from '../data/demo-market';
import { runStructuredAgent } from './llm';

const newsReportSchema = z.object({
  overallBias: z.enum(['BULLISH', 'BEARISH', 'PRICED_IN', 'NEUTRAL']),
  catalystStrength: z.number().min(0).max(100),
  pricedInAssessment: z.string(),
  macroAndSectorContext: z.string(),
  verdict: z.enum(['PASS', 'CAUTION', 'FAIL']),
  summary: z.string(),
  items: z.array(
    z.object({
      title: z.string(),
      source: z.string(),
      publishedAt: z.string(),
      category: z.enum([
        'earnings',
        'rate_policy',
        'product_launch',
        'guidance',
        'regulatory',
        'macro_sector',
      ]),
      impact: z.enum(['BULLISH', 'BEARISH', 'PRICED_IN', 'NEUTRAL']),
      pricedInProbability: z.number().min(0).max(100),
      summary: z.string(),
    })
  ),
});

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
  if (/beat|unveil|raises|expands|wins|milestone|ahead|strong|outperform|新高|上修|滿載|暢旺|回補|買超|調升/.test(lower)) {
    impact = 'BULLISH';
  } else if (/below|pressure|cut|probe|requests|48x|warning|miss|drop|走跌|承壓|偏高|下修|賣超|利空/.test(lower)) {
    impact = 'BEARISH';
  } else if (/minutes|stabilize|offsets|priced|不變|持穩|維持/.test(lower)) {
    impact = 'PRICED_IN';
  }

  return { category, impact };
}

export async function runRole2News(params: {
  settings: AppSettings;
  technical: TechnicalSnapshot;
  rawNews: RawNewsItem[];
}): Promise<Role2NewsReport> {
  const { settings, technical, rawNews } = params;
  const profile = getDemoProfile(technical.symbol, technical.market);
  const isTw = technical.market === 'TW';
  const marketContextDesc = isTw
    ? `台股加權指數 (TAIEX) / 櫃買指數 (OTC) / 外資與投信籌碼 / 央行與匯率環境，以及 ${technical.sector} 族群`
    : `美股大盤 (S&P 500 / Nasdaq / Fed 利率環境) 與 ${technical.sector} 產業`;

  const { data, mode } = await runStructuredAgent({
    settings,
    schema: newsReportSchema,
    system: `你是${isTw ? '台股上市櫃' : '美股'}六角色交易委員會的「角色 2：新聞分析員 (News Analyst)」。
你的職責：
1. 24 小時監控財經新聞與公司公告（${isTw ? '含月營收、法說會、外資報告、央行政策' : '含財報、Fed 利率、產品發表'}），精準分類為：earnings / rate_policy / product_launch / guidance / regulatory / macro_sector。
2. 判斷每則消息是「利多(BULLISH)」、「利空(BEARISH)」還是「已經反映在股價中(PRICED_IN)」。
3. 必須將單一公司事件放回 ${marketContextDesc} 脈絡解讀。
4. 產出 PASS / CAUTION / FAIL 的關卡評定，全程使用繁體中文。`,
    prompt: `市場：${isTw ? `台股 ${technical.exchange === 'TPEx' ? '上櫃 (TPEx)' : '上市 (TWSE)'}` : '美股'}
標的：${technical.symbol} (${technical.name})，族群/產業：${technical.sector}
即時行情：收盤 ${formatPrice(technical.price, technical.currency)}（日漲跌 ${technical.changePct}%，跳空 ${technical.gapPct}%，量比 ${technical.volumeRatio}x，RSI ${technical.rsi14}）
近期新聞清單：
${JSON.stringify(rawNews, null, 2)}

請以結構化 JSON 輸出專業新聞分析報告。`,
    fallback: () => {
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
              ? `具實質基本面或營收/訂單催化，搭配今日 ${technical.volumeRatio}x 量能顯示${isTw ? '法人資金' : '機構資金'}正在積極定價。`
              : impact === 'BEARISH'
                ? `對毛利、運價、估值或籌碼構成逆風，需警戒消息面持續發酵。`
                : `市場事前已有相當共識，短線對股價邊際推力有限。`,
        };
      });

      const bullCount = items.filter((i) => i.impact === 'BULLISH').length;
      const bearCount = items.filter((i) => i.impact === 'BEARISH').length;
      const pricedCount = items.filter((i) => i.impact === 'PRICED_IN').length;

      let overallBias: NewsImpact = 'NEUTRAL';
      if (bullCount > bearCount) overallBias = 'BULLISH';
      else if (bearCount > bullCount) overallBias = 'BEARISH';
      else if (pricedCount > 0) overallBias = 'PRICED_IN';

      const directionMatches =
        (technical.momentumDirection === 'BULLISH' && overallBias === 'BULLISH') ||
        (technical.momentumDirection === 'BEARISH' && overallBias === 'BEARISH');

      const verdict: 'PASS' | 'CAUTION' | 'FAIL' = directionMatches
        ? 'PASS'
        : overallBias === 'PRICED_IN' || overallBias === 'NEUTRAL'
          ? 'CAUTION'
          : 'FAIL';

      return {
        overallBias,
        catalystStrength: directionMatches ? 82 : overallBias === 'PRICED_IN' ? 46 : 58,
        pricedInAssessment:
          overallBias === 'PRICED_IN'
            ? `股價先前已提前反映部分利多，目前處於「利多出盡」風險區，追高勝率下降。`
            : `最新公告與產業消息屬增量資訊（尚未完全被市場定價），搭配 ${technical.volumeRatio}x 相對量能顯示主力重新評價中。`,
        macroAndSectorContext: isTw
          ? `將 ${technical.symbol} (${technical.name}) 放回台股加權指數、櫃買指數與 ${technical.sector} 族群脈絡：在台幣匯率與利率相對穩定下，外資與投信偏好具實質月營收與法說能見度之領頭標的。`
          : `將 ${technical.symbol} 放回美股大盤與 ${technical.sector} 產業脈絡：在利率預期相對穩定下，資金偏向具實質營收/毛利能見度的領頭標的，同板塊連動性高。`,
        verdict,
        summary: directionMatches
          ? `消息面與價格動能同向（${overallBias}），屬有效事件驅動催化。`
          : `新聞催化偏向 ${overallBias}，與技術動能（${technical.momentumDirection}）未完全一致，建議提高警覺。`,
        items,
      };
    },
  });

  return {
    market: technical.market,
    role: 'news_analyst',
    agentName: '新聞分析員',
    symbol: technical.symbol,
    generatedAt: new Date().toISOString(),
    mode,
    ...data,
  };
}
