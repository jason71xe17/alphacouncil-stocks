'use client';

import { useEffect, useState } from 'react';
import {
  CouncilApiClient,
  formatPrice,
  type DecisionJournalEntry,
  type JournalOutcome,
} from '@council/shared';
import { BookOpenCheck, CheckCircle2, Save } from 'lucide-react';
import { useMarket } from '@/components/MarketContext';

const api = new CouncilApiClient('');

const OUTCOMES: JournalOutcome[] = ['OPEN', 'WIN', 'LOSS', 'BREAKEVEN', 'SKIPPED'];

export default function JournalPage() {
  const { market } = useMarket();
  const [entries, setEntries] = useState<DecisionJournalEntry[]>([]);
  const [editing, setEditing] = useState<
    Record<string, { outcome: JournalOutcome; postMortemNote: string; ruleAdjustment: string }>
  >({});
  const [savedId, setSavedId] = useState<string | null>(null);

  const isTw = market === 'TW';

  useEffect(() => {
    api.getJournal(market).then(({ entries: list }) => {
      setEntries(list);
      const map: Record<
        string,
        { outcome: JournalOutcome; postMortemNote: string; ruleAdjustment: string }
      > = {};
      for (const e of list) {
        map[e.id] = {
          outcome: e.outcome,
          postMortemNote: e.postMortemNote,
          ruleAdjustment: e.ruleAdjustment,
        };
      }
      setEditing(map);
    });
  }, [market]);

  const handleSave = async (id: string) => {
    const draft = editing[id];
    if (!draft) return;
    const { entry } = await api.updateJournalEntry({
      market,
      id,
      outcome: draft.outcome,
      postMortemNote: draft.postMortemNote,
      ruleAdjustment: draft.ruleAdjustment,
    });
    setEntries((prev) => prev.map((e) => (e.id === id ? entry : e)));
    setSavedId(id);
    setTimeout(() => setSavedId(null), 2500);
  };

  const closedTrades = entries.filter((e) => e.outcome === 'WIN' || e.outcome === 'LOSS');
  const wins = entries.filter((e) => e.outcome === 'WIN').length;
  const skipped = entries.filter((e) => e.outcome === 'SKIPPED').length;
  const winRate = closedTrades.length > 0 ? Math.round((wins / closedTrades.length) * 100) : 0;
  const avgRR =
    entries.length > 0
      ? (entries.reduce((s, e) => s + e.riskRewardRatio, 0) / entries.length).toFixed(2)
      : '0.00';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
          <BookOpenCheck className={`h-6 w-6 ${isTw ? 'text-emerald-400' : 'text-cyan-400'}`} />
          {isTw ? '🇹🇼 台股上市櫃決策復盤日誌' : '🇺🇸 美股決策復盤日誌'}
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          台美股日誌獨立統計：角色 6（最終決策員）的每一筆進場或放棄決定都會自動留存，供事後檢討並修正專屬市場規則。
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-[#080e1c] p-3">
            <div className="text-[11px] text-slate-400">累計決策筆數</div>
            <div className="font-mono-num mt-0.5 text-xl font-black text-white">
              {entries.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#080e1c] p-3">
            <div className="text-[11px] text-slate-400">已結算勝率</div>
            <div className="font-mono-num mt-0.5 text-xl font-black text-emerald-400">
              {closedTrades.length > 0 ? `${winRate}%` : '尚待結算'}
            </div>
          </div>
          <div className="rounded-xl bg-[#080e1c] p-3">
            <div className="text-[11px] text-slate-400">成功避開/放棄次數</div>
            <div className="font-mono-num mt-0.5 text-xl font-black text-amber-300">{skipped}</div>
          </div>
          <div className="rounded-xl bg-[#080e1c] p-3">
            <div className="text-[11px] text-slate-400">平均預期風報比</div>
            <div className="font-mono-num mt-0.5 text-xl font-black text-cyan-300">1 : {avgRR}</div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {entries.map((entry) => {
          const draft = editing[entry.id] ?? {
            outcome: entry.outcome,
            postMortemNote: entry.postMortemNote,
            ruleAdjustment: entry.ruleAdjustment,
          };
          return (
            <div
              key={entry.id}
              className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono-num text-lg font-black text-white">{entry.symbol}</span>
                  <span className="text-sm font-bold text-slate-300">{entry.name}</span>
                  {entry.exchange === 'TWSE' && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      上市
                    </span>
                  )}
                  {entry.exchange === 'TPEx' && (
                    <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                      上櫃
                    </span>
                  )}
                  <span className="rounded-md bg-cyan-500/15 px-2.5 py-0.5 text-xs font-bold text-cyan-300">
                    {entry.action}
                  </span>
                  <span className="font-mono-num text-xs text-slate-400">
                    進場 {formatPrice(entry.entryPrice, entry.currency)} · 停損{' '}
                    {formatPrice(entry.stopLoss, entry.currency)} · 目標{' '}
                    {formatPrice(entry.targetPrice, entry.currency)} · 1:{entry.riskRewardRatio}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">
                  {new Date(entry.createdAt).toLocaleString('zh-TW')}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  掃描 {entry.roleVerdicts.scanner}分
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  新聞 {entry.roleVerdicts.news}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  情緒 {entry.roleVerdicts.sentiment}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  圖表 {entry.roleVerdicts.chart}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  風控 {entry.roleVerdicts.risk}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-300">{entry.decisionSummary}</p>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 lg:grid-cols-12">
                <div className="lg:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-400">結果標記</label>
                  <select
                    value={draft.outcome}
                    onChange={(e) =>
                      setEditing((prev) => ({
                        ...prev,
                        [entry.id]: { ...draft, outcome: e.target.value as JournalOutcome },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#080e1c] px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-cyan-400"
                  >
                    {OUTCOMES.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-4">
                  <label className="mb-1 block text-[11px] text-slate-400">事後復盤檢討</label>
                  <input
                    type="text"
                    value={draft.postMortemNote}
                    onChange={(e) =>
                      setEditing((prev) => ({
                        ...prev,
                        [entry.id]: { ...draft, postMortemNote: e.target.value },
                      }))
                    }
                    placeholder="記錄進出場執行、是否看錯級別或情緒判斷準度..."
                    className="w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="lg:col-span-4">
                  <label className="mb-1 block text-[11px] text-amber-300">回頭修正規則</label>
                  <input
                    type="text"
                    value={draft.ruleAdjustment}
                    onChange={(e) =>
                      setEditing((prev) => ({
                        ...prev,
                        [entry.id]: { ...draft, ruleAdjustment: e.target.value },
                      }))
                    }
                    placeholder="例如：提高炒作量比門檻、放寬停損至 1.5 ATR..."
                    className="w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>

                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={() => handleSave(entry.id)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-cyan-300 ring-1 ring-cyan-500/30 hover:bg-cyan-500/15"
                  >
                    {savedId === entry.id ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> 已儲存
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5" /> 儲存復盤
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
