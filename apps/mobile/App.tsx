import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import {
  CouncilApiClient,
  formatMoney,
  formatPrice,
  type AppSettings,
  type CouncilPipelineRun,
  type DecisionJournalEntry,
  type MarketType,
  type PortfolioState,
} from '@council/shared';

type TabKey = 'council' | 'portfolio' | 'journal' | 'settings';

function detectDefaultApiBase(): string {
  const rawHost =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig
      ?.debuggerHost ||
    Constants.linkingUri ||
    '';

  const hostMatch = rawHost.match(/(?:^[a-z]+:\/\/)?([^:/\s]+)/i);
  const host = hostMatch?.[1];
  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:3000`;
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
}

const DEFAULT_API_BASE = detectDefaultApiBase();

export default function App() {
  const [market, setMarket] = useState<MarketType>('US');
  const [tab, setTab] = useState<TabKey>('council');
  const [apiBaseUrl, setApiBaseUrl] = useState(DEFAULT_API_BASE);
  const [ticker, setTicker] = useState('NVDA');
  const [loading, setLoading] = useState(false);
  const [run, setRun] = useState<CouncilPipelineRun | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioState | null>(null);
  const [journal, setJournal] = useState<DecisionJournalEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isTw = market === 'TW';
  const cur = isTw ? 'TWD' : 'USD';
  const client = useMemo(() => new CouncilApiClient(apiBaseUrl.replace(/\/$/, '')), [apiBaseUrl]);

  const loadAll = useCallback(
    async (targetMarket: MarketType) => {
      setError(null);
      try {
        const [runsRes, portRes, jrnRes, setRes] = await Promise.all([
          client.getLatestRuns(targetMarket),
          client.getPortfolio(targetMarket),
          client.getJournal(targetMarket),
          client.getSettings(targetMarket),
        ]);
        if (runsRes.runs.length > 0) {
          setRun(runsRes.runs[0]);
          setTicker(runsRes.runs[0].symbol);
        } else {
          setRun(null);
          setTicker(targetMarket === 'TW' ? '2330' : 'NVDA');
        }
        setPortfolio(portRes.portfolio);
        setJournal(jrnRes.entries);
        setSettings(setRes.settings);
      } catch (e) {
        setError(
          `無法連線後端 (${apiBaseUrl})：${e instanceof Error ? e.message : String(e)}。請確認電腦已啟動 npm run dev:web。`
        );
      }
    },
    [apiBaseUrl, client]
  );

  useEffect(() => {
    loadAll(market);
  }, [market, loadAll]);

  const executePipeline = async (symbol?: string) => {
    setLoading(true);
    setError(null);
    try {
      const { run: nextRun } = await client.runCouncilPipeline(market, symbol || ticker.trim());
      setRun(nextRun);
      setTicker(nextRun.symbol);
      const jrnRes = await client.getJournal(market);
      setJournal(jrnRes.entries);
    } catch (e) {
      setError(e instanceof Error ? e.message : '執行六角色分析失敗');
    } finally {
      setLoading(false);
    }
  };

  const executePaperOrder = async () => {
    if (!run || run.role6.finalShares <= 0) return;
    try {
      const isShort =
        run.role6.action === 'SHORT' || run.role6.action === 'REDUCE_SIZE_SHORT';
      const { portfolio: updated } = await client.executePaperTrade({
        market: run.market,
        exchange: run.exchange,
        symbol: run.symbol,
        name: run.technical.name,
        sector: run.technical.sector,
        direction: isShort ? 'SHORT' : 'LONG',
        shares: run.role6.finalShares,
        entryPrice: run.technical.price,
        stopLoss: run.role6.stopLoss,
        targetPrice: run.role6.targetPrice,
        journalId: run.journalId,
      });
      setPortfolio(updated);
      Alert.alert(
        '模擬單已建立',
        `${run.symbol} (${run.technical.name}) ${run.role6.finalShares} 股已寫入${isTw ? '台股' : '美股'}專戶。`
      );
    } catch (e) {
      Alert.alert('風控攔截或失敗', e instanceof Error ? e.message : '無法下單');
    }
  };

  const switchMarket = (next: MarketType) => {
    if (next === market) return;
    setMarket(next);
    setRun(null);
    setTicker(next === 'TW' ? '2330' : 'NVDA');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>AlphaCouncil</Text>
          <Text style={[styles.subtitle, isTw && { color: '#34d399' }]}>
            {isTw ? '台股上市櫃 6-Agent 決策委員會' : '美股 6-Agent 決策委員會'}
          </Text>
        </View>
      </View>

      {/* Dedicated US / TW Market Switcher */}
      <View style={styles.marketBar}>
        <TouchableOpacity
          style={[styles.marketBtn, !isTw && styles.marketBtnUsActive]}
          onPress={() => switchMarket('US')}
        >
          <Text style={[styles.marketBtnText, !isTw && styles.marketBtnTextUsActive]}>
            🇺🇸 美股專區 (USD)
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.marketBtn, isTw && styles.marketBtnTwActive]}
          onPress={() => switchMarket('TW')}
        >
          <Text style={[styles.marketBtnText, isTw && styles.marketBtnTextTwActive]}>
            🇹🇼 台股上市櫃 (TWD)
          </Text>
        </TouchableOpacity>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {tab === 'council' && (
          <View style={styles.section}>
            {/* Ticker Input & Run Button */}
            <View style={styles.inputRow}>
              <TextInput
                value={ticker}
                onChangeText={(t) => setTicker(t.toUpperCase())}
                placeholder={isTw ? '台股代號 (2330 / 8069)' : '美股代號 (NVDA)'}
                placeholderTextColor="#64748b"
                autoCapitalize="characters"
                style={styles.input}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, isTw && { backgroundColor: '#34d399' }]}
                disabled={loading}
                onPress={() => executePipeline(ticker)}
              >
                {loading ? (
                  <ActivityIndicator color="#020617" size="small" />
                ) : (
                  <Text style={styles.primaryBtnText}>六角審查</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Quick sample buttons for TW / US */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {(isTw
                ? [
                    { s: '2330', label: '2330 台積電(上市)' },
                    { s: '2317', label: '2317 鴻海(上市)' },
                    { s: '8069', label: '8069 元太(上櫃)' },
                    { s: '3293', label: '3293 鈊象(上櫃炒作)' },
                  ]
                : [
                    { s: 'NVDA', label: 'NVDA' },
                    { s: 'AMD', label: 'AMD' },
                    { s: 'TSLA', label: 'TSLA' },
                    { s: 'PLTR', label: 'PLTR (炒作)' },
                  ]
              ).map((item) => (
                <TouchableOpacity
                  key={item.s}
                  onPress={() => executePipeline(item.s)}
                  style={styles.quickChip}
                >
                  <Text style={styles.quickChipText}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Role 1 Shortlist */}
            {run?.role1.shortlist ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  角色 1 每日精選 ({run.role1.shortlist.length} 檔)
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                  {run.role1.shortlist.map((c) => (
                    <TouchableOpacity
                      key={c.symbol}
                      onPress={() => executePipeline(c.symbol)}
                      style={[
                        styles.tickerChip,
                        run.symbol === c.symbol && styles.tickerChipActive,
                      ]}
                    >
                      <Text style={styles.chipSymbol}>
                        {c.symbol} {c.market === 'TW' ? c.name : ''}
                      </Text>
                      <Text style={styles.metaText}>
                        {c.exchange === 'TWSE'
                          ? '上市 TWSE'
                          : c.exchange === 'TPEx'
                            ? '上櫃 TPEx'
                            : 'US'}{' '}
                        · {formatPrice(c.price, c.currency)}
                      </Text>
                      <Text
                        style={[
                          styles.chipSub,
                          { color: c.changePct >= 0 ? '#34d399' : '#fb7185' },
                        ]}
                      >
                        {c.changePct >= 0 ? '+' : ''}
                        {c.changePct}% · 量 {c.volumeRatio}x
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Role 6 Final Decision */}
            {run ? (
              <>
                <View style={[styles.card, styles.decisionCard]}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>角色 6：最終決策員</Text>
                    <Text style={styles.confidence}>信心 {run.role6.confidence}%</Text>
                  </View>
                  <Text style={styles.actionHeadline}>
                    {run.symbol} {run.market === 'TW' ? run.technical.name : ''} →{' '}
                    {run.role6.action}
                  </Text>
                  <Text style={styles.metaText}>
                    {run.exchange === 'TWSE'
                      ? '上市 TWSE'
                      : run.exchange === 'TPEx'
                        ? '上櫃 TPEx'
                        : '美股'}{' '}
                    · 現價 {formatPrice(run.technical.price, run.currency)} · 停損{' '}
                    {formatPrice(run.role6.stopLoss, run.currency)} · 目標{' '}
                    {formatPrice(run.role6.targetPrice, run.currency)} · 1:
                    {run.role6.riskRewardRatio}
                  </Text>
                  <Text style={styles.bodyText}>{run.role6.reasoning}</Text>

                  {run.role6.finalShares > 0 &&
                  ['BUY', 'REDUCE_SIZE_BUY', 'SHORT', 'REDUCE_SIZE_SHORT'].includes(
                    run.role6.action
                  ) ? (
                    <TouchableOpacity style={styles.execBtn} onPress={executePaperOrder}>
                      <Text style={styles.execBtnText}>
                        寫入{isTw ? '台股' : '美股'}模擬倉 ({run.role6.finalShares} 股)
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    角色 1：機會掃描員 ({run.role1.selectedCandidate.score} 分)
                  </Text>
                  <Text style={styles.bodyText}>{run.role1.selectedCandidate.rationale}</Text>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    角色 2：新聞分析員 [{run.role2.verdict}]
                  </Text>
                  <Text style={styles.bodyText}>{run.role2.summary}</Text>
                  <Text style={styles.metaText}>{run.role2.pricedInAssessment}</Text>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    角色 3：市場情緒員 ({run.role3.sentimentScore}/100) [{run.role3.verdict}]
                  </Text>
                  {run.role3.isHype ? (
                    <Text style={styles.hypeAlert}>
                      ⚠ 標記為炒作：熱度 +{run.role3.buzzChangePct}% 但成交量未跟上！
                    </Text>
                  ) : null}
                  <Text style={styles.bodyText}>{run.role3.hypeReason}</Text>
                  <Text style={styles.metaText}>{run.role3.narrativeShiftSummary}</Text>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    角色 4：圖表分析員 ({run.role4.primaryTrend}) [{run.role4.verdict}]
                  </Text>
                  <Text style={styles.bodyText}>{run.role4.marketStructure}</Text>
                  <Text style={styles.metaText}>
                    進場區間 {formatPrice(run.role4.entryZone.low, run.currency)} -{' '}
                    {formatPrice(run.role4.entryZone.high, run.currency)} | 失效條件：
                    {run.role4.invalidationCondition}
                  </Text>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    角色 5：風險管理員 ({run.role5.gateStatus})
                  </Text>
                  <Text style={styles.bodyText}>{run.role5.summary}</Text>
                </View>
              </>
            ) : (
              <View style={styles.card}>
                <Text style={styles.bodyText}>
                  點擊上方「六角審查」或快捷標的，啟動{isTw ? '台股上市櫃' : '美股'}多代理決策流程。
                </Text>
              </View>
            )}
          </View>
        )}

        {tab === 'portfolio' && (
          <View style={styles.section}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                {isTw ? '🇹🇼 台股模擬專戶總覽 (TWD)' : '🇺🇸 美股模擬專戶總覽 (USD)'}
              </Text>
              <Text style={styles.actionHeadline}>
                {portfolio ? formatMoney(portfolio.accountEquity, cur) : '--'}
              </Text>
              <Text style={styles.metaText}>
                現金 {portfolio ? formatMoney(portfolio.cashBalance, cur) : '--'} · 未實現損益{' '}
                {portfolio
                  ? `${portfolio.unrealizedPnl >= 0 ? '+' : ''}${formatMoney(portfolio.unrealizedPnl, cur)}`
                  : '--'}
              </Text>
              <View style={[styles.inputRow, { marginTop: 8 }]}>
                <TouchableOpacity
                  style={[styles.execBtn, { flex: 1, marginTop: 0, backgroundColor: '#f59e0b' }]}
                  onPress={async () => {
                    const res = await client.resetPortfolio({ market, mode: 'empty' });
                    setPortfolio(res.portfolio);
                    Alert.alert('已重置', `${isTw ? '台股' : '美股'}模擬專戶已清空為空倉狀態。`);
                  }}
                >
                  <Text style={styles.primaryBtnText}>清空空倉重來</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.execBtn, { flex: 1, marginTop: 0, backgroundColor: '#334155' }]}
                  onPress={async () => {
                    const res = await client.resetPortfolio({ market, mode: 'demo_seed' });
                    setPortfolio(res.portfolio);
                    Alert.alert('已恢復', `${isTw ? '台股' : '美股'}模擬專戶已恢復預設範例部位。`);
                  }}
                >
                  <Text style={[styles.primaryBtnText, { color: '#e2e8f0' }]}>恢復預設範例</Text>
                </TouchableOpacity>
              </View>
            </View>
            {(portfolio?.positions ?? []).map((p) => (
              <View key={p.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.chipSymbol}>
                    {p.symbol} {p.market === 'TW' ? p.name : ''} ({p.direction})
                  </Text>
                  <Text style={styles.metaText}>{p.shares.toLocaleString()} 股</Text>
                </View>
                <Text style={styles.bodyText}>
                  進場 {formatPrice(p.avgEntryPrice, cur)} → 現價 {formatPrice(p.currentPrice, cur)}{' '}
                  | 停損 {formatPrice(p.stopLoss, cur)} / 目標 {formatPrice(p.targetPrice, cur)}
                </Text>
                <View style={[styles.inputRow, { marginTop: 6 }]}>
                  <TouchableOpacity
                    style={[styles.quickChip, { borderColor: '#10b981' }]}
                    onPress={async () => {
                      const res = await client.closePaperPosition(market, p.id, p.currentPrice);
                      setPortfolio(res.portfolio);
                      Alert.alert(
                        '已平倉',
                        `損益 ${res.realizedPnl >= 0 ? '+' : ''}${formatMoney(res.realizedPnl, cur)}`
                      );
                    }}
                  >
                    <Text style={{ color: '#34d399', fontSize: 11, fontWeight: '700' }}>
                      市價平倉
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickChip, { borderColor: '#f43f5e' }]}
                    onPress={async () => {
                      const res = await client.deletePaperPosition(market, p.id);
                      setPortfolio(res.portfolio);
                    }}
                  >
                    <Text style={{ color: '#fb7185', fontSize: 11, fontWeight: '700' }}>
                      移除部位
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'journal' && (
          <View style={styles.section}>
            {journal.map((j) => (
              <View key={j.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.chipSymbol}>
                    {j.symbol} {j.market === 'TW' ? j.name : ''} · {j.action}
                  </Text>
                  <Text style={styles.confidence}>{j.outcome}</Text>
                </View>
                <Text style={styles.bodyText}>{j.decisionSummary}</Text>
                {j.ruleAdjustment ? (
                  <Text style={styles.hypeAlert}>規則修正：{j.ruleAdjustment}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {tab === 'settings' && (
          <View style={styles.section}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>後端 API 位址 (Next.js Server)</Text>
              <TextInput
                value={apiBaseUrl}
                onChangeText={setApiBaseUrl}
                style={[styles.input, { marginTop: 8 }]}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 10 }]}
                onPress={() => loadAll(market)}
              >
                <Text style={styles.primaryBtnText}>重新連線並同步</Text>
              </TouchableOpacity>
            </View>

            {settings ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  目前{isTw ? '台股專戶' : '美股專戶'}模型與風控參數
                </Text>
                <Text style={styles.bodyText}>
                  LLM：{settings.llmProvider} / {settings.llmModel}
                </Text>
                <Text style={styles.bodyText}>
                  帳戶淨值：{formatMoney(settings.risk.accountEquity, cur)} · 單筆上限：
                  {settings.risk.maxPositionPct}% · 單日熔斷：-{settings.risk.maxDailyLossPct}%
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {(
          [
            ['council', '戰情室'],
            ['portfolio', '模擬倉'],
            ['journal', '復盤日誌'],
            ['settings', '設定'],
          ] as Array<[TabKey, string]>
        ).map(([k, label]) => (
          <TouchableOpacity key={k} style={styles.tabItem} onPress={() => setTab(k)}>
            <Text
              style={[
                styles.tabLabel,
                tab === k && (isTw ? styles.tabLabelTwActive : styles.tabLabelActive),
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#060a13' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#080e1c',
  },
  brand: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  subtitle: { color: '#22d3ee', fontSize: 11, marginTop: 2 },
  marketBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    backgroundColor: '#080e1c',
  },
  marketBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#0c1322',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  marketBtnUsActive: {
    backgroundColor: 'rgba(6, 182, 212, 0.16)',
    borderColor: '#22d3ee',
  },
  marketBtnTwActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: '#34d399',
  },
  marketBtnText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  marketBtnTextUsActive: { color: '#67e8f9' },
  marketBtnTextTwActive: { color: '#6ee7b7' },
  errorBox: {
    margin: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.35)',
  },
  errorText: { color: '#fda4af', fontSize: 12 },
  body: { flex: 1 },
  bodyContent: { padding: 14, paddingBottom: 32 },
  section: { gap: 12 },
  inputRow: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1,
    backgroundColor: '#0c1322',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#ffffff',
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: '#06b6d4',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: { color: '#020617', fontWeight: '800', fontSize: 13 },
  quickChip: {
    marginRight: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#0c1322',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  quickChipText: { color: '#cbd5e1', fontSize: 11, fontWeight: '600' },
  card: {
    backgroundColor: '#0c1322',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  decisionCard: {
    borderColor: 'rgba(16, 185, 129, 0.45)',
    backgroundColor: '#0a1929',
  },
  cardTitle: { color: '#e2e8f0', fontSize: 14, fontWeight: '800' },
  actionHeadline: { color: '#34d399', fontSize: 19, fontWeight: '900' },
  confidence: { color: '#22d3ee', fontSize: 12, fontWeight: '700' },
  bodyText: { color: '#cbd5e1', fontSize: 12, lineHeight: 18 },
  metaText: { color: '#94a3b8', fontSize: 11, lineHeight: 16 },
  hypeAlert: { color: '#fbbf24', fontSize: 12, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { marginTop: 6 },
  tickerChip: {
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#080e1c',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  tickerChipActive: { borderColor: '#22d3ee', backgroundColor: 'rgba(6,182,212,0.12)' },
  chipSymbol: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  chipSub: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  execBtn: {
    marginTop: 8,
    backgroundColor: '#10b981',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  execBtnText: { color: '#022c22', fontWeight: '800', fontSize: 13 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    backgroundColor: '#080e1c',
    paddingVertical: 10,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabLabel: { color: '#64748b', fontSize: 12, fontWeight: '700' },
  tabLabelActive: { color: '#22d3ee' },
  tabLabelTwActive: { color: '#34d399' },
});
