'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BookOpenCheck,
  Briefcase,
  Cpu,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { useMarket } from './MarketContext';

const NAV_ITEMS = [
  { href: '/', label: '六角戰情室', sub: '掃描與多代理決策', icon: Activity },
  { href: '/portfolio', label: '模擬倉與風控', sub: '獨立資金與熔斷', icon: Briefcase },
  { href: '/journal', label: '決策復盤日誌', sub: '勝率統計與規則修正', icon: BookOpenCheck },
  { href: '/settings', label: '模型與參數設定', sub: 'LLM / 資料源 / 風控', icon: Settings },
];

function MarketToggle({ compact = false }: { compact?: boolean }) {
  const { market, setMarket } = useMarket();
  return (
    <div
      className={`grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#050912] p-1 ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <button
        type="button"
        onClick={() => setMarket('US')}
        className={`rounded-lg py-1.5 font-bold transition ${
          market === 'US'
            ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        {compact ? '🇺🇸 美股' : '🇺🇸 美股專區'}
      </button>
      <button
        type="button"
        onClick={() => setMarket('TW')}
        className={`rounded-lg py-1.5 font-bold transition ${
          market === 'TW'
            ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        {compact ? '🇹🇼 台股' : '🇹🇼 台股上市櫃'}
      </button>
    </div>
  );
}

export function SidebarNav() {
  const pathname = usePathname();
  const { market } = useMarket();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800/80 bg-[#080e1c] lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-5">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-lg ${
              market === 'TW'
                ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/20'
                : 'bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-cyan-500/20'
            }`}
          >
            <Cpu className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-white">AlphaCouncil</div>
            <div
              className={`text-[11px] font-medium ${
                market === 'TW' ? 'text-emerald-400' : 'text-cyan-400'
              }`}
            >
              {market === 'TW' ? '台股上市櫃 6-Agent' : '美股 6-Agent 委員會'}
            </div>
          </div>
        </div>

        {/* Dedicated US / TW Market Switcher */}
        <div className="border-b border-slate-800/80 px-3 py-3.5">
          <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            獨立市場切換（資金與紀錄分離）
          </div>
          <MarketToggle />
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 transition-all ${
                  active
                    ? market === 'TW'
                      ? 'bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-500/30'
                      : 'bg-cyan-500/12 text-cyan-300 ring-1 ring-cyan-500/30'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active
                      ? market === 'TW'
                        ? 'text-emerald-400'
                        : 'text-cyan-400'
                      : 'text-slate-500 group-hover:text-slate-300'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{item.label}</div>
                  <div className="truncate text-[11px] text-slate-500">{item.sub}</div>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="m-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>模擬輔助模式 (Paper Only)</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
            台股（上市/上櫃）與美股各自獨立計算風控、模擬倉與復盤日誌，不自動下真實委託單。
          </p>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-800/80 bg-[#080e1c]/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              market === 'TW'
                ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                : 'bg-gradient-to-br from-cyan-500 to-indigo-600'
            }`}
          >
            <Cpu className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold text-white">AlphaCouncil</div>
            <div className="text-[10px] text-slate-400">
              {market === 'TW' ? '台股上市櫃專區' : '美股專區'}
            </div>
          </div>
        </div>
        <div className="w-36">
          <MarketToggle compact />
        </div>
      </header>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-800/80 bg-[#080e1c]/95 px-2 py-2 backdrop-blur lg:hidden">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-medium ${
                active
                  ? market === 'TW'
                    ? 'text-emerald-400'
                    : 'text-cyan-400'
                  : 'text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label.slice(0, 4)}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
