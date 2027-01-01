'use client';

import { useEffect, useState } from 'react';
import type { AppSettings, LLMProvider, MarketDataSource } from '@council/shared';
import { CheckCircle2, Cpu, Save, Shield } from 'lucide-react';
import { useMarket } from '@/components/MarketContext';
import { getClientSettings, saveClientSettings } from '@/lib/client/storage';

const DEFAULT_MODELS: Record<LLMProvider, string> = {
  demo: 'static-council-v2',
  google: 'gemini-2.5-flash',
  openai: 'gpt-4.1-mini',
  anthropic: 'claude-3-5-sonnet-latest',
};

export default function SettingsPage() {
  const { market } = useMarket();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [watchlistText, setWatchlistText] = useState('');
  const [saved, setSaved] = useState(false);

  const isTw = market === 'TW';

  useEffect(() => {
    const s = getClientSettings(market);
    setSettings(s);
    setWatchlistText(s.watchlistUniverse.join(', '));
  }, [market]);

  if (!settings) {
    return <div className="py-12 text-center text-sm text-slate-400">載入設定中...</div>;
  }

  const handleSave = () => {
    const universe = watchlistText
      .split(/[,\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const updated = saveClientSettings(market, {
      ...settings,
      watchlistUniverse: universe.length >= 3 ? universe : settings.watchlistUniverse,
    });
    setSettings(updated);
    setWatchlistText(updated.watchlistUniverse.join(', '));
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <Cpu className={`h-6 w-6 ${isTw ? 'text-emerald-400' : 'text-cyan-400'}`} />
            {isTw ? '🇹🇼 台股上市櫃參數與 AI 模型設定' : '🇺🇸 美股參數與 AI 模型設定'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            所有 API Key 與參數僅儲存於你自己的瀏覽器（localStorage），分享網站給朋友時完全不會外洩你的金鑰。
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
        >
          {saved ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          <span>{saved ? '已儲存至本機瀏覽器' : '儲存全部設定'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
          <h2 className="text-base font-bold text-white">1. 六角色 AI 引擎設定（BYOK 僅存本機）</h2>

          <div className="grid grid-cols-3 gap-2">
            {(['demo', 'google', 'openai'] as LLMProvider[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() =>
                  setSettings({ ...settings, llmProvider: p, llmModel: DEFAULT_MODELS[p] })
                }
                className={`rounded-xl border px-3 py-2.5 text-xs font-bold uppercase transition ${
                  settings.llmProvider === p
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-[#080e1c] text-slate-400 hover:text-slate-200'
                }`}
              >
                {p === 'demo' ? '模擬免 Key' : p === 'google' ? 'Google Gemini' : 'OpenAI'}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">模型名稱 (Model ID)</label>
            <input
              type="text"
              value={settings.llmModel}
              onChange={(e) => setSettings({ ...settings, llmModel: e.target.value })}
              className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Google Gemini API Key（瀏覽器直連，不經任何伺服器）
              </label>
              <input
                type="password"
                value={settings.apiKeys.google ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    apiKeys: { ...settings.apiKeys, google: e.target.value },
                  })
                }
                placeholder="AIza..."
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                OpenAI API Key（瀏覽器直連，不經任何伺服器）
              </label>
              <input
                type="password"
                value={settings.apiKeys.openai ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    apiKeys: { ...settings.apiKeys, openai: e.target.value },
                  })
                }
                placeholder="sk-..."
                className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <label className="mb-1.5 block text-xs text-slate-400">市場行情與新聞資料來源</label>
            <select
              value={settings.dataSource}
              onChange={(e) =>
                setSettings({ ...settings, dataSource: e.target.value as MarketDataSource })
              }
              className="w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
            >
              <option value="live_with_fallback">
                GitHub Actions 定時抓取真實盤後行情 (Yahoo Finance + Google RSS + PTT/Reddit) 含備援
              </option>
              <option value="demo_only">純內建展示行情（離線模式）</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              角色 1 {isTw ? '台股上市櫃掃描池（支援 .TW 上市 / .TWO 上櫃）' : '美股每日掃描池'}（逗號分隔）
            </label>
            <input
              type="text"
              value={watchlistText}
              onChange={(e) => setWatchlistText(e.target.value)}
              className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#080e1c] px-3 py-2.5 text-xs text-white uppercase outline-none focus:border-cyan-400"
            />
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Shield className="h-4 w-4 text-emerald-400" />
            2. 角色 5 風險管理員硬性參數（{isTw ? '台股專戶 TWD' : '美股專戶 USD'}）
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                [
                  'accountEquity',
                  isTw ? '台股帳戶基準淨值 (TWD)' : '美股帳戶基準淨值 (USD)',
                  isTw ? 100000 : 1000,
                ],
                ['maxPositionPct', '單筆部位上限 (n%)', 0.5],
                ['maxDailyLossPct', '單日最大虧損熔斷 (%)', 0.5],
                ['maxTotalExposurePct', '總曝險上限 (%)', 5],
                ['maxSameDirectionPct', '單一方向曝險上限 (%)', 5],
                ['maxCorrelatedPositions', '同族群最高持倉檔數', 1],
                ['minRiskRewardRatio', '最低風險報酬比 (1 : X)', 0.1],
              ] as const
            ).map(([key, label, step]) => (
              <div key={key} className="rounded-xl bg-[#080e1c] p-3">
                <label className="mb-1 block text-[11px] text-slate-400">{label}</label>
                <input
                  type="number"
                  step={step}
                  value={settings.risk[key]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      risk: { ...settings.risk, [key]: Number(e.target.value) },
                    })
                  }
                  className="font-mono-num w-full rounded-lg border border-slate-700 bg-[#0c1322] px-3 py-2 text-sm font-bold text-white outline-none focus:border-emerald-400"
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
