'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CouncilApiClient,
  formatMoney,
  formatPrice,
  type PaperPosition,
  type PortfolioState,
  type RiskSettings,
} from '@council/shared';
import {
  AlertOctagon,
  Briefcase,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useMarket } from '@/components/MarketContext';

const api = new CouncilApiClient('');

export default function PortfolioPage() {
  const { market } = useMarket();
  const [portfolio, setPortfolio] = useState<PortfolioState | null>(null);
  const [risk, setRisk] = useState<RiskSettings | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset panel state
  const [showResetPanel, setShowResetPanel] = useState(false);
  const [resetEquity, setResetEquity] = useState('100000');
  const [clearJournal, setClearJournal] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Manual add position panel state
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState({
    symbol: '',
    direction: 'LONG' as 'LONG' | 'SHORT',
    shares: '10',
    entryPrice: '',
    stopLoss: '',
    targetPrice: '',
  });
  const [adding, setAdding] = useState(false);

  // Inline edit position state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    shares: '',
    avgEntryPrice: '',
    currentPrice: '',
    stopLoss: '',
    targetPrice: '',
  });

  const isTw = market === 'TW';

  const load = useCallback(async () => {
    const res = await api.getPortfolio(market);
    setPortfolio(res.portfolio);
    setRisk(res.risk);
    setResetEquity(String(res.risk.accountEquity));
  }, [market]);

  useEffect(() => {
    setMessage(null);
    setErrorMsg(null);
    setEditingId(null);
    setShowResetPanel(false);
    setShowAddForm(false);
    load();
  }, [load]);

  const handleClose = async (posId: string, currentPrice: number) => {
    setClosingId(posId);
    setErrorMsg(null);
    try {
      const res = await api.closePaperPosition(market, posId, currentPrice);
      setPortfolio(res.portfolio);
      setMessage(
        `已完成模擬平倉，實現損益：${res.realizedPnl >= 0 ? '+' : ''}${formatMoney(res.realizedPnl, res.portfolio.currency)}`
      );
    } finally {
      setClosingId(null);
    }
  };

  const handleDelete = async (posId: string, sym: string) => {
    setErrorMsg(null);
    const res = await api.deletePaperPosition(market, posId);
    setPortfolio(res.portfolio);
    setMessage(`已移除 ${sym} 部位並退回成本至可用現金（不計入今日損益）。`);
  };

  const startEdit = (pos: PaperPosition) => {
    setEditingId(pos.id);
    setEditDraft({
      shares: String(pos.shares),
      avgEntryPrice: String(pos.avgEntryPrice),
      currentPrice: String(pos.currentPrice),
      stopLoss: String(pos.stopLoss),
      targetPrice: String(pos.targetPrice),
    });
  };

  const saveEdit = async (posId: string) => {
    setErrorMsg(null);
    try {
      const res = await api.updatePaperPosition({
        market,
        positionId: posId,
        shares: Number(editDraft.shares),
        avgEntryPrice: Number(editDraft.avgEntryPrice),
        currentPrice: Number(editDraft.currentPrice),
        stopLoss: Number(editDraft.stopLoss),
        targetPrice: Number(editDraft.targetPrice),
      });
      setPortfolio(res.portfolio);
      setEditingId(null);
      setMessage('已更新該筆模擬部位的股數、均價與停損/目標價。');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '更新部位失敗');
    }
  };

  const handleManualAdd = async () => {
    setAdding(true);
    setErrorMsg(null);
    try {
      const entry = Number(addForm.entryPrice);
      const shares = Number(addForm.shares);
      if (!addForm.symbol.trim() || !entry || !shares) {
        setErrorMsg('請填寫完整的標的代號、股數與進場均價');
        return;
      }
      const res = await api.executePaperTrade({
        market,
        symbol: addForm.symbol.trim().toUpperCase(),
        direction: addForm.direction,
        shares,
        entryPrice: entry,
        stopLoss: Number(addForm.stopLoss) || Math.round(entry * 0.95 * 100) / 100,
        targetPrice: Number(addForm.targetPrice) || Math.round(entry * 1.12 * 100) / 100,
        manualEntry: true,
      });
      setPortfolio(res.portfolio);
      setShowAddForm(false);
      setAddForm({
        symbol: '',
        direction: 'LONG',
        shares: isTw ? '1000' : '10',
        entryPrice: '',
        stopLoss: '',
        targetPrice: '',
      });
      setMessage(`已手動新增 ${addForm.symbol.toUpperCase()} 部位至${isTw ? '台股' : '美股'}專戶！`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '新增部位失敗');
    } finally {
      setAdding(false);
    }
  };

  const handleReset = async (mode: 'empty' | 'demo_seed') => {
    setResetting(true);
    setErrorMsg(null);
    try {
      const equityNum = Number(resetEquity);
      const res = await api.resetPortfolio({
        market,
        mode,
        startingEquity: equityNum > 0 ? equityNum : undefined,
        clearJournal,
      });
      setPortfolio(res.portfolio);
      setRisk(res.risk);
      setShowResetPanel(false);
      setMessage(
        mode === 'empty'
          ? `已將${isTw ? '台股' : '美股'}模擬專戶清空重來，起始本金設為 ${formatMoney(res.portfolio.accountEquity, res.portfolio.currency)}！`
          : `已恢復${isTw ? '台股' : '美股'}模擬專戶為初始預設範例部位！`
      );
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '重置失敗');
    } finally {
      setResetting(false);
    }
  };

  const simulateCircuitBreaker = async (pnl: number) => {
    const res = await api.simulateDailyPnl(market, pnl);
    setPortfolio(res.portfolio);
    const triggerThreshold = isTw ? -50000 : -1500;
    setMessage(
      pnl < triggerThreshold
        ? `已模擬${isTw ? '台股' : '美股'}專戶單日大幅虧損！現在回戰情室審查該市場股票，角色 5 將強制熔斷拒絕下單（另一市場不受影響）。`
        : `已重置${isTw ? '台股' : '美股'}專戶今日已實現損益為安全狀態。`
    );
  };

  if (!portfolio || !risk) {
    return <div className="py-12 text-center text-sm text-slate-400">載入模擬倉與風控數據中...</div>;
  }

  const cur = portfolio.currency;
  const totalNotional = portfolio.positions.reduce(
    (s, p) => s + Math.abs(p.shares * p.currentPrice),
    0
  );
  const longNotional = portfolio.positions
    .filter((p) => p.direction === 'LONG')
    .reduce((s, p) => s + p.shares * p.currentPrice, 0);
  const shortNotional = portfolio.positions
    .filter((p) => p.direction === 'SHORT')
    .reduce((s, p) => s + p.shares * p.currentPrice, 0);

  const totalExpPct = Math.round((totalNotional / Math.max(portfolio.accountEquity, 1)) * 1000) / 10;
  const longExpPct = Math.round((longNotional / Math.max(portfolio.accountEquity, 1)) * 1000) / 10;
  const shortExpPct = Math.round((shortNotional / Math.max(portfolio.accountEquity, 1)) * 1000) / 10;

  const dailyTotalPnl = portfolio.realizedDailyPnl + portfolio.unrealizedPnl;
  const dailyLossPct =
    dailyTotalPnl < 0
      ? Math.round((Math.abs(dailyTotalPnl) / Math.max(portfolio.accountEquity, 1)) * 10000) / 100
      : 0;
  const halted = dailyLossPct >= risk.maxDailyLossPct;

  const sectorMap = portfolio.positions.reduce<Record<string, number>>((acc, p) => {
    acc[p.sector] = (acc[p.sector] ?? 0) + 1;
    return acc;
  }, {});

  const testBreachPnl = isTw ? -78000 : -2600;
  const resetPnl = 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <Briefcase className={`h-6 w-6 ${isTw ? 'text-emerald-400' : 'text-cyan-400'}`} />
            {isTw ? '🇹🇼 台股上市櫃獨立模擬倉與風控' : '🇺🇸 美股獨立模擬倉與風控'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            支援自由新增、調整股數/均價/停損停利、一鍵清空重置本金，以及測試單日熔斷（台美股資金完全隔離）。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setShowResetPanel(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" /> 手動新增部位
          </button>
          <button
            type="button"
            onClick={() => {
              setShowResetPanel((v) => !v);
              setShowAddForm(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" /> 重置模擬倉 / 調整本金
          </button>
          <button
            type="button"
            onClick={() => simulateCircuitBreaker(testBreachPnl)}
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            測試熔斷 ({formatMoney(testBreachPnl, cur)})
          </button>
          <button
            type="button"
            onClick={() => simulateCircuitBreaker(resetPnl)}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700"
          >
            歸零今日損益
          </button>
        </div>
      </div>

      {/* Reset Portfolio Panel */}
      {showResetPanel && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-300">
              重置 {isTw ? '🇹🇼 台股模擬專戶' : '🇺🇸 美股模擬專戶'}（不影響另一市場）
            </h2>
            <button
              type="button"
              onClick={() => setShowResetPanel(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                重置後起始本金 ({cur})
              </label>
              <input
                type="number"
                value={resetEquity}
                onChange={(e) => setResetEquity(e.target.value)}
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-sm font-bold text-white outline-none focus:border-amber-400"
              />
            </div>
            <div className="flex items-end">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={clearJournal}
                  onChange={(e) => setClearJournal(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800"
                />
                同時清空本市場的復盤日誌與歷史分析
              </label>
            </div>
            <div className="flex flex-wrap items-end justify-end gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => handleReset('empty')}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                清空持倉（空倉重來）
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => handleReset('demo_seed')}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                恢復預設範例
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Add Position Panel */}
      {showAddForm && (
        <div className="rounded-2xl border border-cyan-500/35 bg-cyan-500/5 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cyan-300">
              手動新增{isTw ? '台股上市櫃' : '美股'}部位（納入角色 5 風控與相關性追蹤）
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-6">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                {isTw ? '代號 (如 2330 / 8069)' : '代號 (如 AAPL)'}
              </label>
              <input
                type="text"
                value={addForm.symbol}
                onChange={(e) => setAddForm({ ...addForm, symbol: e.target.value.toUpperCase() })}
                placeholder={isTw ? '2330' : 'AAPL'}
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs font-bold text-white uppercase outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">方向</label>
              <select
                value={addForm.direction}
                onChange={(e) =>
                  setAddForm({ ...addForm, direction: e.target.value as 'LONG' | 'SHORT' })
                }
                className="w-full rounded-xl border border-slate-700 bg-[#080e1c] px-2.5 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400"
              >
                <option value="LONG">LONG 做多</option>
                <option value="SHORT">SHORT 做空</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">股數</label>
              <input
                type="number"
                value={addForm.shares}
                onChange={(e) => setAddForm({ ...addForm, shares: e.target.value })}
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">均價 ({cur})</label>
              <input
                type="number"
                step="0.01"
                value={addForm.entryPrice}
                onChange={(e) => setAddForm({ ...addForm, entryPrice: e.target.value })}
                placeholder="100"
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">停損價 (選填)</label>
              <input
                type="number"
                step="0.01"
                value={addForm.stopLoss}
                onChange={(e) => setAddForm({ ...addForm, stopLoss: e.target.value })}
                placeholder="預設 -5%"
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-white outline-none focus:border-rose-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">目標價 (選填)</label>
              <input
                type="number"
                step="0.01"
                value={addForm.targetPrice}
                onChange={(e) => setAddForm({ ...addForm, targetPrice: e.target.value })}
                placeholder="預設 +12%"
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
              />
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={adding}
              onClick={handleManualAdd}
              className="rounded-xl bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {adding ? '新增中...' : '確認加入模擬倉'}
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-xs font-medium text-cyan-200">
          {message}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Circuit Breaker Banner */}
      <div
        className={`flex items-center justify-between rounded-2xl border p-4 ${
          halted
            ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
        }`}
      >
        <div className="flex items-center gap-3">
          {halted ? (
            <AlertOctagon className="h-6 w-6 text-rose-400" />
          ) : (
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
          )}
          <div>
            <div className="text-sm font-bold">
              {halted
                ? `⛔ ${isTw ? '台股' : '美股'}專戶單日最大虧損熔斷已觸發 — 全面暫停開新倉！`
                : `✓ ${isTw ? '台股' : '美股'}專戶風控守門員狀態正常 — 允許委員會評估新機會`}
            </div>
            <div className="text-xs opacity-80">
              今日合計損益：{dailyTotalPnl >= 0 ? '+' : ''}
              {formatMoney(dailyTotalPnl, cur)}（虧損比例 {dailyLossPct}% / 熔斷線 -
              {risk.maxDailyLossPct}%）
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4">
          <div className="text-xs text-slate-400">
            {isTw ? '台股模擬專戶總淨值 (TWD)' : '美股模擬專戶總淨值 (USD)'}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-black text-white">
            {formatMoney(portfolio.accountEquity, cur)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            可用現金 {formatMoney(portfolio.cashBalance, cur)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4">
          <div className="text-xs text-slate-400">未實現損益 / 今日已實現</div>
          <div className="font-mono-num mt-1 flex items-center gap-2 text-2xl font-black">
            <span className={portfolio.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {portfolio.unrealizedPnl >= 0 ? '+' : ''}
              {formatMoney(portfolio.unrealizedPnl, cur)}
            </span>
          </div>
          <div className="font-mono-num mt-1 text-[11px] text-slate-400">
            今日已實現：{portfolio.realizedDailyPnl >= 0 ? '+' : ''}
            {formatMoney(portfolio.realizedDailyPnl, cur)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4">
          <div className="text-xs text-slate-400">總曝險比例 (上限 {risk.maxTotalExposurePct}%)</div>
          <div className="font-mono-num mt-1 text-2xl font-black text-cyan-300">{totalExpPct}%</div>
          <div className="mt-1 text-[11px] text-slate-400">
            多方 {longExpPct}% · 空方 {shortExpPct}%（單向限 {risk.maxSameDirectionPct}%）
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4">
          <div className="text-xs text-slate-400">族群相關性分布</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {Object.keys(sectorMap).length === 0 ? (
              <span className="text-xs text-slate-500">目前空倉</span>
            ) : (
              Object.entries(sectorMap).map(([sec, cnt]) => (
                <span
                  key={sec}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    cnt >= risk.maxCorrelatedPositions
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {sec}: {cnt} 檔
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Positions Table with Inline Edit & Delete */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
        <h2 className="mb-4 text-base font-bold text-white">
          目前持有{isTw ? '台股上市櫃' : '美股'}模擬部位 ({portfolio.positions.length})
        </h2>

        {portfolio.positions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-500">
            目前空倉。你可以點上方「手動新增部位」，或至「六角戰情室」完成審查後點擊「寫入模擬倉」。
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-3 font-semibold">標的 / 市場別</th>
                  <th className="pb-3 font-semibold">方向</th>
                  <th className="pb-3 font-semibold">股數</th>
                  <th className="pb-3 font-semibold">均價 / 現價</th>
                  <th className="pb-3 font-semibold">停損 / 目標</th>
                  <th className="pb-3 font-semibold">浮動損益</th>
                  <th className="pb-3 text-right font-semibold">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {portfolio.positions.map((pos) => {
                  const isEditing = editingId === pos.id;
                  const pnl =
                    (pos.direction === 'LONG'
                      ? pos.currentPrice - pos.avgEntryPrice
                      : pos.avgEntryPrice - pos.currentPrice) * pos.shares;
                  const pct =
                    ((pos.direction === 'LONG'
                      ? pos.currentPrice - pos.avgEntryPrice
                      : pos.avgEntryPrice - pos.currentPrice) /
                      pos.avgEntryPrice) *
                    100;

                  return (
                    <tr key={pos.id} className="text-slate-200">
                      <td className="py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num font-bold text-white">{pos.symbol}</span>
                          <span className="text-slate-300">{pos.name}</span>
                          {pos.exchange === 'TWSE' && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              上市
                            </span>
                          )}
                          {pos.exchange === 'TPEx' && (
                            <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                              上櫃
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{pos.sector}</div>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            pos.direction === 'LONG'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {pos.direction === 'LONG' ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : (
                            <TrendingDown className="h-3 w-3" />
                          )}
                          {pos.direction}
                        </span>
                      </td>
                      <td className="font-mono-num py-3.5 font-semibold">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editDraft.shares}
                            onChange={(e) => setEditDraft({ ...editDraft, shares: e.target.value })}
                            className="w-20 rounded-lg border border-cyan-500/50 bg-[#080e1c] px-2 py-1 text-xs text-white"
                          />
                        ) : (
                          pos.shares.toLocaleString()
                        )}
                      </td>
                      <td className="font-mono-num py-3.5">
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.01"
                              value={editDraft.avgEntryPrice}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, avgEntryPrice: e.target.value })
                              }
                              className="w-20 rounded-lg border border-cyan-500/50 bg-[#080e1c] px-2 py-1 text-xs text-white"
                            />
                            <span>→</span>
                            <input
                              type="number"
                              step="0.01"
                              value={editDraft.currentPrice}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, currentPrice: e.target.value })
                              }
                              className="w-20 rounded-lg border border-cyan-500/50 bg-[#080e1c] px-2 py-1 text-xs text-white"
                            />
                          </div>
                        ) : (
                          <>
                            {formatPrice(pos.avgEntryPrice, cur)} →{' '}
                            <strong className="text-white">
                              {formatPrice(pos.currentPrice, cur)}
                            </strong>
                          </>
                        )}
                      </td>
                      <td className="font-mono-num py-3.5">
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.01"
                              value={editDraft.stopLoss}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, stopLoss: e.target.value })
                              }
                              className="w-20 rounded-lg border border-rose-500/50 bg-[#080e1c] px-2 py-1 text-xs text-rose-300"
                            />
                            <span>/</span>
                            <input
                              type="number"
                              step="0.01"
                              value={editDraft.targetPrice}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, targetPrice: e.target.value })
                              }
                              className="w-20 rounded-lg border border-emerald-500/50 bg-[#080e1c] px-2 py-1 text-xs text-emerald-300"
                            />
                          </div>
                        ) : (
                          <>
                            <span className="text-rose-400">{formatPrice(pos.stopLoss, cur)}</span>{' '}
                            /{' '}
                            <span className="text-emerald-400">
                              {formatPrice(pos.targetPrice, cur)}
                            </span>
                          </>
                        )}
                      </td>
                      <td
                        className={`font-mono-num py-3.5 font-bold ${
                          pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {pnl >= 0 ? '+' : ''}
                        {formatMoney(pnl, cur)} ({pct >= 0 ? '+' : ''}
                        {pct.toFixed(2)}%)
                      </td>
                      <td className="py-3.5 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => saveEdit(pos.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950"
                            >
                              <Check className="h-3.5 w-3.5" /> 儲存
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] text-slate-300"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(pos)}
                              title="調整股數/均價/停損目標"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
                            >
                              <Pencil className="h-3 w-3" /> 調整
                            </button>
                            <button
                              type="button"
                              disabled={closingId === pos.id}
                              onClick={() => handleClose(pos.id, pos.currentPrice)}
                              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              {closingId === pos.id ? '平倉中...' : '平倉'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(pos.id, pos.symbol)}
                              title="直接移除部位（不計損益）"
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
