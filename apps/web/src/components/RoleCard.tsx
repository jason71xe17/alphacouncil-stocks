'use client';

import {
  formatPrice,
  type Role1ScannerReport,
  type Role2NewsReport,
  type Role3SentimentReport,
  type Role4ChartReport,
  type Role5RiskReport,
  type Role6DecisionReport,
} from '@council/shared';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flame,
  Gavel,
  Newspaper,
  Radar,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

function VerdictBadge({ verdict }: { verdict: 'PASS' | 'CAUTION' | 'FAIL' }) {
  if (verdict === 'PASS') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
        <CheckCircle2 className="h-3.5 w-3.5" /> 通過
      </span>
    );
  }
  if (verdict === 'CAUTION') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
        <AlertTriangle className="h-3.5 w-3.5" /> 警示/減碼
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30">
      <XCircle className="h-3.5 w-3.5" /> 不合格
    </span>
  );
}

function ModePill({ mode }: { mode: 'llm' | 'simulated' }) {
  return (
    <span
      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        mode === 'llm'
          ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/30'
          : 'bg-slate-800 text-slate-400'
      }`}
    >
      {mode === 'llm' ? 'LLM Agent' : 'Sim Agent'}
    </span>
  );
}

const CATEGORY_LABEL: Record<string, string> = {
  earnings: '財報',
  rate_policy: '利率政策',
  product_launch: '產品發表',
  guidance: '財測指引',
  regulatory: '監管法規',
  macro_sector: '大盤/產業',
};

const IMPACT_BADGE: Record<string, string> = {
  BULLISH: 'bg-emerald-500/15 text-emerald-300',
  BEARISH: 'bg-rose-500/15 text-rose-300',
  PRICED_IN: 'bg-amber-500/15 text-amber-300',
  NEUTRAL: 'bg-slate-700/60 text-slate-300',
};

const IMPACT_LABEL: Record<string, string> = {
  BULLISH: '利多',
  BEARISH: '利空',
  PRICED_IN: '已反映',
  NEUTRAL: '中性',
};

export function Role1Card({ report }: { report: Role1ScannerReport }) {
  const sel = report.selectedCandidate;
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">角色 1：機會掃描員</h4>
              <ModePill mode={report.mode} />
            </div>
            <p className="text-xs text-slate-400">
              掃描 {report.universeScanned} 檔 → 收斂 {report.shortlist.length} 檔觀察清單
            </p>
          </div>
        </div>
        <span className="font-mono-num rounded-lg bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-300">
          評分 {sel.score}/100
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">相對成交量</div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-white">
            {sel.volumeRatio}x
          </div>
        </div>
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">跳空幅度</div>
          <div
            className={`font-mono-num mt-0.5 text-sm font-bold ${
              sel.gapPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {sel.gapPct >= 0 ? '+' : ''}
            {sel.gapPct}%
          </div>
        </div>
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">RSI (14)</div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-white">{sel.rsi14}</div>
        </div>
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">RSI+MACD 同向</div>
          <div
            className={`mt-0.5 text-sm font-bold ${
              sel.momentumAligned ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {sel.momentumAligned ? `✓ ${sel.momentumDirection}` : '✗ 尚未共振'}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {sel.triggers.length > 0 ? (
          sel.triggers.map((t) => (
            <span
              key={t}
              className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300"
            >
              {t}
            </span>
          ))
        ) : (
          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
            未觸發異常放量/跳空門檻
          </span>
        )}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{sel.rationale}</p>
      <p className="mt-2 text-[11px] text-slate-400">大盤脈動：{report.marketPulse}</p>
    </div>
  );
}

export function Role2Card({ report }: { report: Role2NewsReport }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
            <Newspaper className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">角色 2：新聞分析員</h4>
              <ModePill mode={report.mode} />
            </div>
            <p className="text-xs text-slate-400">
              催化強度 {report.catalystStrength}/100 · 傾向{' '}
              <span className="font-semibold text-slate-200">
                {IMPACT_LABEL[report.overallBias] ?? report.overallBias}
              </span>
            </p>
          </div>
        </div>
        <VerdictBadge verdict={report.verdict} />
      </div>

      <div className="mt-3.5 space-y-2">
        {report.items.slice(0, 3).map((item, idx) => (
          <div key={idx} className="rounded-xl border border-slate-800/80 bg-[#080e1c] p-3">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-medium text-slate-300">
                {CATEGORY_LABEL[item.category] ?? item.category}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-semibold ${
                  IMPACT_BADGE[item.impact] ?? 'bg-slate-800 text-slate-300'
                }`}
              >
                {IMPACT_LABEL[item.impact] ?? item.impact}
              </span>
              <span className="text-slate-500">已反映機率 {item.pricedInProbability}%</span>
              <span className="ml-auto text-slate-500">{item.source}</span>
            </div>
            <div className="mt-1.5 text-xs font-semibold text-slate-100">{item.title}</div>
            <p className="mt-1 text-[11px] text-slate-400">{item.summary}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-xl bg-blue-500/5 p-3 text-xs leading-relaxed text-slate-300 ring-1 ring-blue-500/15">
        <div>
          <strong className="text-blue-300">已反映評估：</strong>
          {report.pricedInAssessment}
        </div>
        <div className="mt-1">
          <strong className="text-blue-300">大盤與產業脈絡：</strong>
          {report.macroAndSectorContext}
        </div>
      </div>
    </div>
  );
}

export function Role3Card({ report }: { report: Role3SentimentReport }) {
  const barColor =
    report.isHype
      ? 'bg-rose-500'
      : report.sentimentScore >= 65
        ? 'bg-emerald-500'
        : report.sentimentScore >= 40
          ? 'bg-amber-400'
          : 'bg-rose-400';

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">角色 3：市場情緒員</h4>
              <ModePill mode={report.mode} />
            </div>
            <p className="text-xs text-slate-400">
              敘事階段：{report.narrativeStage} · 熱度 {report.buzzChangePct >= 0 ? '+' : ''}
              {report.buzzChangePct}%
            </p>
          </div>
        </div>
        <VerdictBadge verdict={report.verdict} />
      </div>

      {/* Sentiment Score Meter */}
      <div className="mt-4 rounded-xl bg-[#080e1c] p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">量化情緒分數 (0-100)</span>
          <span className="font-mono-num text-lg font-bold text-white">
            {report.sentimentScore}
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${Math.max(4, Math.min(100, report.sentimentScore))}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          {report.isHype ? (
            <span className="rounded-md bg-rose-500/20 px-2 py-0.5 font-bold text-rose-300 ring-1 ring-rose-500/40">
              ⚠ 標記為炒作 (熱度暴增但成交量未跟上)
            </span>
          ) : (
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-300">
              ✓ 量能與熱度匹配
            </span>
          )}
          {report.reversalWarning && (
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300">
              ⚡ 風向反轉預警
            </span>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{report.hypeReason}</p>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
        <strong className="text-amber-300">敘事追蹤：</strong>
        {report.narrativeShiftSummary}
      </p>

      {report.topMentions.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {report.topMentions.slice(0, 2).map((m, i) => (
            <div key={i} className="rounded-lg border border-slate-800/70 bg-[#080e1c] px-3 py-2 text-[11px]">
              <div className="flex items-center justify-between text-slate-400">
                <span>
                  {m.platform} · {m.community} ({m.author})
                </span>
                <span className="font-mono-num">▲ {m.upvotes}</span>
              </div>
              <div className="mt-1 text-slate-300">“{m.snippet}”</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Role4Card({ report }: { report: Role4ChartReport }) {
  const cur = report.market === 'TW' ? 'TWD' : 'USD';
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">角色 4：圖表分析員</h4>
              <ModePill mode={report.mode} />
            </div>
            <p className="text-xs text-slate-400">
              主趨勢 {report.primaryTrend} · 風報比{' '}
              <span className="font-mono-num font-bold text-cyan-300">
                1 : {report.riskRewardRatio}
              </span>
            </p>
          </div>
        </div>
        <VerdictBadge verdict={report.verdict} />
      </div>

      {/* Key Levels */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">進場區間</div>
          <div className="font-mono-num mt-0.5 text-xs font-bold text-sky-300">
            {formatPrice(report.entryZone.low, cur)} - {formatPrice(report.entryZone.high, cur)}
          </div>
        </div>
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">停損價 (SL)</div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-rose-400">
            {formatPrice(report.stopLoss, cur)}
          </div>
        </div>
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">目標價 T1 / T2</div>
          <div className="font-mono-num mt-0.5 text-xs font-bold text-emerald-400">
            {formatPrice(report.target1, cur)} / {formatPrice(report.target2, cur)}
          </div>
        </div>
        <div className="rounded-xl bg-[#080e1c] p-2.5">
          <div className="text-[11px] text-slate-400">支撐 / 壓力</div>
          <div className="font-mono-num mt-0.5 text-xs font-semibold text-slate-200">
            {report.supportLevels[0] ? formatPrice(report.supportLevels[0], cur) : '-'} /{' '}
            {report.resistanceLevels[0] ? formatPrice(report.resistanceLevels[0], cur) : '-'}
          </div>
        </div>
      </div>

      {/* Multi-Timeframe Matrix */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
          <span>多時間週期交叉確認</span>
          <span className={report.mtfAligned ? 'text-emerald-400' : 'text-amber-400'}>
            {report.mtfAligned ? '✓ 週期共振' : '⚠ 級別分歧'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {report.multiTimeframe.map((tf) => (
            <div
              key={tf.timeframe}
              className="rounded-lg border border-slate-800 bg-[#080e1c] px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between font-semibold">
                <span className="uppercase text-slate-300">{tf.timeframe}</span>
                <span
                  className={
                    tf.trend === 'BULLISH'
                      ? 'text-emerald-400'
                      : tf.trend === 'BEARISH'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }
                >
                  {tf.trend}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[10px] text-slate-500">{tf.structure}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-rose-500/5 p-2.5 text-xs text-slate-300 ring-1 ring-rose-500/20">
        <strong className="text-rose-300">計畫失效條件：</strong>
        {report.invalidationCondition}
      </div>
    </div>
  );
}

export function Role5Card({ report }: { report: Role5RiskReport }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">角色 5：風險管理員</h4>
              <ModePill mode={report.mode} />
            </div>
            <p className="text-xs text-slate-400">
              強制風控閘門：{report.gateStatus} · 建議 {report.recommendedShares} 股 (
              {report.positionPctOfAccount}%)
            </p>
          </div>
        </div>
        <VerdictBadge verdict={report.verdict} />
      </div>

      <div className="mt-3.5 space-y-2">
        {report.checks.map((chk, idx) => (
          <div
            key={idx}
            className="flex items-start justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#080e1c] px-3 py-2.5 text-xs"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                <span className={chk.passed ? 'text-emerald-400' : 'text-rose-400'}>
                  {chk.passed ? '●' : '✕'}
                </span>
                <span>{chk.rule}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">{chk.detail}</div>
            </div>
            <div className="font-mono-num shrink-0 text-right">
              <div className={chk.passed ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
                {chk.actual}
              </div>
              <div className="text-[10px] text-slate-500">{chk.limit}</div>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{report.summary}</p>
    </div>
  );
}

export function Role6Card({
  report,
  onExecutePaperTrade,
  executing,
}: {
  report: Role6DecisionReport;
  onExecutePaperTrade?: () => void;
  executing?: boolean;
}) {
  const actionStyles: Record<string, string> = {
    BUY: 'from-emerald-500/20 to-cyan-500/10 border-emerald-500/40 text-emerald-300',
    REDUCE_SIZE_BUY: 'from-amber-500/20 to-emerald-500/10 border-amber-500/40 text-amber-300',
    SHORT: 'from-rose-500/20 to-orange-500/10 border-rose-500/40 text-rose-300',
    REDUCE_SIZE_SHORT: 'from-amber-500/20 to-rose-500/10 border-amber-500/40 text-amber-300',
    WATCH: 'from-sky-500/15 to-slate-800/40 border-sky-500/30 text-sky-300',
    PASS: 'from-slate-800/80 to-slate-900 border-slate-700 text-slate-300',
  };

  const actionLabel: Record<string, string> = {
    BUY: '執行做多 (BUY)',
    REDUCE_SIZE_BUY: '縮小部位做多 (REDUCE BUY)',
    SHORT: '執行做空 (SHORT)',
    REDUCE_SIZE_SHORT: '縮小部位做空 (REDUCE SHORT)',
    WATCH: '列入觀察暫不進場 (WATCH)',
    PASS: '放棄本筆交易 (PASS)',
  };

  const canPaperTrade =
    report.finalShares > 0 &&
    ['BUY', 'REDUCE_SIZE_BUY', 'SHORT', 'REDUCE_SIZE_SHORT'].includes(report.action);

  return (
    <div
      className={`rounded-2xl border bg-gradient-to-br p-5 shadow-xl ${
        actionStyles[report.action] ?? actionStyles.PASS
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
            <Gavel className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white">角色 6：最終決策員</h3>
              <ModePill mode={report.mode} />
            </div>
            <div className="mt-0.5 text-lg font-extrabold tracking-tight">
              {actionLabel[report.action] ?? report.action}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">綜合信心度</div>
            <div className="font-mono-num text-xl font-black text-white">{report.confidence}%</div>
          </div>
          {canPaperTrade && onExecutePaperTrade && (
            <button
              type="button"
              disabled={executing}
              onClick={onExecutePaperTrade}
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {executing ? '建立模擬單...' : `寫入模擬倉 (${report.finalShares} 股)`}
            </button>
          )}
        </div>
      </div>

      {/* Cross-check Matrix */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5">
        {report.crossCheckMatrix.map((row) => (
          <div
            key={row.dimension}
            className="rounded-xl border border-white/10 bg-[#080e1c]/80 p-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200">{row.dimension}</span>
              <span
                className={`text-[11px] font-bold ${
                  row.verdict === 'PASS'
                    ? 'text-emerald-400'
                    : row.verdict === 'CAUTION'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                }`}
              >
                {row.verdict}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{row.keyFinding}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="rounded-xl bg-[#080e1c]/75 p-3.5 text-xs leading-relaxed text-slate-200 lg:col-span-2">
          <div className="mb-1 font-bold text-white">最終交叉裁決理由</div>
          <p>{report.reasoning}</p>
          {report.failedLinks.length > 0 && (
            <div className="mt-2 text-rose-300">
              <strong>未達標環節：</strong>
              {report.failedLinks.join('、')}
            </div>
          )}
        </div>
        <div className="rounded-xl bg-[#080e1c]/75 p-3.5 text-xs text-slate-200">
          <div className="mb-1.5 font-bold text-white">執行計畫與規則回饋</div>
          <div className="font-mono-num space-y-1 text-[11px]">
            <div>進場策略：{report.entryPricePlan}</div>
            <div>
              停損 / 目標：
              <span className="text-rose-400">{formatPrice(report.stopLoss, report.currency)}</span>{' '}
              /{' '}
              <span className="text-emerald-400">
                {formatPrice(report.targetPrice, report.currency)}
              </span>
            </div>
            <div>
              風報比：<span className="text-cyan-300">1 : {report.riskRewardRatio}</span> · 部位係數{' '}
              {Math.round(report.positionSizeMultiplier * 100)}%
            </div>
          </div>
          <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-amber-300">
            規則優化建議：{report.ruleFeedbackSuggestion}
          </div>
        </div>
      </div>
    </div>
  );
}
