'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  formatPrice,
  type CouncilPipelineRun,
  type ExchangeBoard,
  type MarketType,
  type Role1ScannerReport,
} from '@council/shared';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Play,
  Radar,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { CandlestickChart } from '@/components/CandlestickChart';
import {
  Role1Card,
  Role2Card,
  Role3Card,
  Role4Card,
  Role5Card,
  Role6Card,
} from '@/components/RoleCard';
import { useMarket } from '@/components/MarketContext';
import { runClientCouncilPipeline, runClientScan } from '@/lib/client/council-engine';
import { executeClientPaperTrade, getClientRuns } from '@/lib/client/storage';

const STAGE_STEPS = [
  { id: 1, title: '機會掃描員', desc: '放量/跳空 + RSI/MACD 同向' },
  { id: 2, title: '新聞分析員', desc: '24hr 公告分類與大盤脈絡' },
  { id: 3, title: '市場情緒員', desc: '0-100 評分與炒作偵測' },
  { id: 4, title: '圖表分析員', desc: '支撐壓力與多週期確認' },
  { id: 5, title: '風險管理員', desc: '獨立部位限額/熔斷/相關性' },
  { id: 6, title: '最終決策員', desc: '交叉裁決與日誌紀錄' },
];

function ExchangeBadge({ exchange }: { exchange: ExchangeBoard }) {
  if (exchange === 'TWSE') {
    return (
      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-500/30">
        上市 TWSE
      </span>
    );
  }
  if (exchange === 'TPEx') {
    return (
      <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-300 ring-1 ring-purple-500/30">
        上櫃 TPEx
      </span>
    );
  }
  return (
    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
      US
    </span>
  );
}

export default function WarRoomPage() {
  const { market, setMarket } = useMarket();
  const [tickerInput, setTickerInput] = useState('NVDA');
  const [scanReport, setScanReport] = useState<Role1ScannerReport | null>(null);
  const [activeRun, setActiveRun] = useState<CouncilPipelineRun | null>(null);
  const [snapshotTime, setSnapshotTime] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [executingTrade, setExecutingTrade] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isTw = market === 'TW';

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleRunPipeline = useCallback(async (targetMarket: MarketType, symbol?: string) => {
    setRunningPipeline(true);
    setErrorMsg(null);
    try {
      const { run, snapshotUpdatedAt } = await runClientCouncilPipeline(targetMarket, symbol);
      setActiveRun(run);
      setScanReport(run.role1);
      setTickerInput(run.symbol);
      if (snapshotUpdatedAt) setSnapshotTime(snapshotUpdatedAt);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '執行六角色分析失敗');
    } finally {
      setRunningPipeline(false);
    }
  }, []);

  const handleScanOnly = async () => {
    setScanning(true);
    setErrorMsg(null);
    try {
      const { report, snapshotUpdatedAt } = await runClientScan(market);
      setScanReport(report);
      if (snapshotUpdatedAt) setSnapshotTime(snapshotUpdatedAt);
      showToast(
        `角色 1 已掃描 ${report.universeScanned} 檔${isTw ? '台股上市櫃' : '美股'}，收斂出 ${report.shortlist.length} 檔觀察清單`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '掃描失敗');
    } finally {
      setScanning(false);
    }
  };

  const handleExecutePaperTrade = async () => {
    if (!activeRun) return;
    setExecutingTrade(true);
    setErrorMsg(null);
    try {
      const isShort =
        activeRun.role6.action === 'SHORT' || activeRun.role6.action === 'REDUCE_SIZE_SHORT';
      executeClientPaperTrade({
        market: activeRun.market,
        exchange: activeRun.exchange,
        symbol: activeRun.symbol,
        name: activeRun.technical.name,
        sector: activeRun.technical.sector,
        direction: isShort ? 'SHORT' : 'LONG',
        shares: activeRun.role6.finalShares,
        entryPrice: activeRun.technical.price,
        stopLoss: activeRun.role6.stopLoss,
        targetPrice: activeRun.role6.targetPrice,
        journalId: activeRun.journalId,
      });
      showToast(
        `已將 ${activeRun.symbol} (${activeRun.technical.name} · ${isShort ? '做空' : '做多'} ${activeRun.role6.finalShares} 股) 寫入你的本機${isTw ? '台股' : '美股'}模擬專戶！`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '建立模擬單失敗');
    } finally {
      setExecutingTrade(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    setActiveRun(null);
    setScanReport(null);
    setTickerInput(market === 'TW' ? '2330' : 'NVDA');

    (async () => {
      const runs = getClientRuns(market);
      if (!mounted) return;
      if (runs.length > 0) {
        setActiveRun(runs[0]);
        setScanReport(runs[0].role1);
        setTickerInput(runs[0].symbol);
      } else {
        await handleRunPipeline(market, market === 'TW' ? '2330' : 'NVDA');
      }
    })();

    return () => {
      mounted = false;
    };
  }, [market, handleRunPipeline]);

  return (
    <div className="space-y-6">
      {/* Header & Command Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                isTw
                  ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                  : 'bg-cyan-500/15 text-cyan-300 ring-cyan-500/30'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {isTw ? '🇹🇼 台股上市 (TWSE) / 上櫃 (TPEx) 獨立專區' : '🇺🇸 美股 (NYSE / NASDAQ) 獨立專區'}
            </span>
            {activeRun && (
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300">
                引擎：{activeRun.providerUsed.toUpperCase()} / {activeRun.modelUsed}
              </span>
            )}
            {snapshotTime && (
              <span className="rounded-full bg-slate-800/80 px-2.5 py-0.5 text-[11px] text-slate-400">
                行情快照：{new Date(snapshotTime).toLocaleString('zh-TW')}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
            {isTw ? '台股上市櫃六角色交易決策戰情室' : '美股六角色交易決策戰情室'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {isTw
              ? '純前端靜態版（支援 GitHub Pages）：輸入 4 碼代號（如 2330、8069、3293）自動辨識上市/上櫃並啟動六角審查，所有模擬倉與日誌獨立儲存於個人瀏覽器。'
              : '純前端靜態版（支援 GitHub Pages）：輸入美股代號或點選每日精選名單啟動六角色審查，每位使用者的模擬倉與 API Key 皆獨立保存在自己瀏覽器。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-xl border border-slate-800 bg-[#070b14] p-1 text-xs">
            <button
              type="button"
              onClick={() => setMarket('US')}
              className={`rounded-lg px-2.5 py-1.5 font-bold transition ${
                !isTw ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              🇺🇸 美股
            </button>
            <button
              type="button"
              onClick={() => setMarket('TW')}
              className={`rounded-lg px-2.5 py-1.5 font-bold transition ${
                isTw ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              🇹🇼 台股
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={tickerInput}
              onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && tickerInput.trim()) {
                  handleRunPipeline(market, tickerInput.trim());
                }
              }}
              placeholder={isTw ? '代號 e.g. 2330 / 8069' : '代號 e.g. NVDA'}
              className="font-mono-num w-40 rounded-xl border border-slate-700 bg-[#070b14] py-2.5 pr-3 pl-9 text-sm font-bold text-white uppercase outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="button"
            disabled={runningPipeline}
            onClick={() => handleRunPipeline(market, tickerInput.trim() || undefined)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition disabled:opacity-60 ${
              isTw
                ? 'bg-emerald-400 shadow-emerald-500/20 hover:bg-emerald-300'
                : 'bg-cyan-500 shadow-cyan-500/20 hover:bg-cyan-400'
            }`}
          >
            {runningPipeline ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
            <span>啟動六角審查</span>
          </button>

          <button
            type="button"
            disabled={scanning}
            onClick={handleScanOnly}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>重掃觀察名單</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Role 1 Daily Shortlist Strip */}
      {scanReport && (
        <section className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radar className={`h-4 w-4 ${isTw ? 'text-emerald-400' : 'text-cyan-400'}`} />
              <h2 className="text-sm font-bold text-white">
                角色 1 {isTw ? '台股上市櫃' : '美股'}每日收斂觀察清單（Top {scanReport.shortlist.length} / 掃描{' '}
                {scanReport.universeScanned} 檔）
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              {isTw ? (
                <>
                  試點 <strong className="text-emerald-300">2330 台積電</strong>（上市）、
                  <strong className="text-purple-300">8069 元太</strong>（上櫃）或{' '}
                  <strong className="text-amber-300">3293 鈊象</strong>（上櫃炒作攔截）
                </>
              ) : (
                <>
                  試點 <strong className="text-emerald-300">NVDA</strong> 或{' '}
                  <strong className="text-amber-300">PLTR</strong>（體驗炒作攔截）
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {scanReport.shortlist.map((c) => {
              const isSelected = activeRun?.symbol === c.symbol;
              return (
                <button
                  key={c.symbol}
                  type="button"
                  disabled={runningPipeline}
                  onClick={() => handleRunPipeline(market, c.symbol)}
                  className={`group rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? isTw
                        ? 'border-emerald-400/70 bg-emerald-500/10 ring-1 ring-emerald-400/30'
                        : 'border-cyan-400/70 bg-cyan-500/10 ring-1 ring-cyan-400/30'
                      : 'border-slate-800 bg-[#080e1c] hover:border-slate-700 hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-sm font-extrabold text-white">
                        {c.symbol}
                      </span>
                      <ExchangeBadge exchange={c.exchange} />
                    </div>
                    <span
                      className={`font-mono-num rounded px-1.5 py-0.5 text-[11px] font-bold ${
                        c.changePct >= 0
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {c.changePct >= 0 ? '+' : ''}
                      {c.changePct}%
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs font-semibold text-slate-300">{c.name}</div>
                  <div className="font-mono-num mt-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">
                      {formatPrice(c.price, c.currency)}
                    </span>
                    <span className="text-cyan-300">量 {c.volumeRatio}x</span>
                    <span className="text-slate-400">RSI {c.rsi14}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className={c.momentumAligned ? 'text-emerald-400' : 'text-amber-400'}>
                      {c.momentumAligned ? '● 動能同向' : '○ 動能分歧'}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-cyan-400 transition group-hover:translate-x-0.5">
                      審查 <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 6-Agent Pipeline Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STAGE_STEPS.map((st) => (
          <div
            key={st.id}
            className="flex items-center gap-2.5 rounded-xl border border-slate-800/90 bg-[#0a1120] px-3 py-2.5"
          >
            <div
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                runningPipeline
                  ? 'animate-pulse bg-cyan-500/20 text-cyan-300'
                  : activeRun
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
              }`}
            >
              {st.id}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-slate-200">{st.title}</div>
              <div className="truncate text-[10px] text-slate-500">{st.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Loading or Full 6-Role Output */}
      {runningPipeline && !activeRun ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#0c1322] py-20 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-cyan-400" />
          <p className="mt-4 text-sm font-semibold text-white">
            六個 AI 角色正在協作分析{isTw ? '台股上市櫃' : '美股'}資料...
          </p>
        </div>
      ) : activeRun ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#0a1120] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-num text-lg font-black text-white">
                {activeRun.symbol}
              </span>
              <span className="text-sm font-bold text-slate-200">{activeRun.technical.name}</span>
              <ExchangeBadge exchange={activeRun.exchange} />
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                {activeRun.technical.sector}
              </span>
            </div>
            <div className="font-mono-num flex items-center gap-3 text-sm">
              <span className="font-bold text-white">
                {formatPrice(activeRun.technical.price, activeRun.currency)}
              </span>
              <span
                className={
                  activeRun.technical.changePct >= 0
                    ? 'font-bold text-emerald-400'
                    : 'font-bold text-rose-400'
                }
              >
                {activeRun.technical.changePct >= 0 ? '+' : ''}
                {activeRun.technical.changePct}%
              </span>
              <span className="text-[11px] text-slate-500">
                資料：{activeRun.technical.dataSource === 'yahoo_live' ? 'GitHub 真實盤後快照' : '模擬備援'}
              </span>
            </div>
          </div>

          <Role6Card
            report={activeRun.role6}
            onExecutePaperTrade={handleExecutePaperTrade}
            executing={executingTrade}
          />

          <CandlestickChart
            symbol={`${activeRun.symbol} ${activeRun.technical.name}`}
            currency={activeRun.currency}
            candlesByTimeframe={activeRun.candlesByTimeframe}
            chartReport={activeRun.role4}
          />

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Role1Card report={activeRun.role1} />
            <Role2Card report={activeRun.role2} />
            <Role3Card report={activeRun.role3} />
            <Role4Card report={activeRun.role4} />
            <div className="xl:col-span-2">
              <Role5Card report={activeRun.role5} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
