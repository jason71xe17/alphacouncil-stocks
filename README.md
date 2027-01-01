# AlphaCouncil US — 美股六角色 AI 交易決策系統 (Web + Mobile Monorepo)

這是一個以「六角色多代理委員會 (6-Agent Council)」為核心的美股買賣時點判斷與模擬復盤平台，採 Monorepo 架構同步支援 **Next.js 網頁版**（含後端 6-Agent API）與 **Expo React Native 跨平台手機 App（iOS / Android）**。

## 六個 AI 角色分工

1. **角色 1：機會掃描員 (`role1-scanner.ts`)**
   - 掃描美股觀察池，偵測成交量 ≥ 2 倍放量、跳空、急拉、急殺。
   - 嚴格檢查 **RSI(14) + MACD 動能同向**，每日收斂成 **3~5 檔觀察清單** 送交下一關。
2. **角色 2：新聞分析員 (`role2-news.ts`)**
   - 透過免費 Google News / 財經 RSS 監控新聞（含備援展示資料），分類財報、利率政策、產品發表、財測與監管事件。
   - 判定利多 / 利空 / **已反映 (PRICED_IN)**，並放回大盤與產業脈絡解讀。
3. **角色 3：市場情緒員 (`role3-sentiment.ts`)**
   - 蒐集 Reddit (`r/wallstreetbets`, `r/stocks`, `r/investing`) 討論（含備援資料），量化 **0-100 情緒分數**。
   - **炒作偵測**：熱度暴增但成交量沒跟上（量比 < 1.35x）時，強制標記為 **炒作 (`isHype`)** 並追蹤敘事反轉。
4. **角色 4：圖表分析員 (`role4-chart.ts`)**
   - 判定趨勢與市場結構，標出支撐、壓力、進場區間、停損價、目標價 T1/T2 與計畫失效條件。
   - 進行 **15m / 1H / 1D / 1W 多時間週期交叉確認**，並在互動式 K 線圖上直接標註關鍵價位。
5. **角色 5：風險管理員 (`role5-risk.ts`)**
   - 強制風控閘門：單筆部位 ≤ `n%`、單日最大虧損熔斷（碰到即全面停手）、總曝險與單向曝險上限、同板塊部位相關性檢查。
6. **角色 6：最終決策員 (`role6-decision.ts`)**
   - 收齊前五份報告建立交叉檢核矩陣；任一環節不合格就縮小部位或直接放棄，只執行風報比達標交易。
   - 每筆決策自動寫入「決策復盤日誌」，記錄事後結果與規則修正建議。

## 專案結構

```text
us-stock-council/
├── packages/shared/   # 共用型別、技術指標 (RSI/MACD/EMA/ATR)、風控精算引擎與 API Client
├── apps/web/          # Next.js 15 App Router 網頁端 + 6-Agent LLM 後端 API (Vercel AI SDK v7)
└── apps/mobile/       # Expo React Native 手機端 (iOS / Android)
```

## 快速啟動

### 1. 啟動網頁版與後端 API（預設埠號 3000）
```bash
npm run dev:web
```
開啟 `http://localhost:3000` 即可使用（未填入 LLM API Key 時會自動以模擬 Agent 模式運行；可在「模型與參數設定」頁面切換 Google Gemini / OpenAI / Anthropic 並填入 Key）。

### 2. 啟動跨平台手機 App (Expo)
```bash
npm run dev:mobile
```
使用手機上的 Expo Go 掃描 QR Code，並在 App 內「設定」頁將後端位址改為電腦的區網 IP（例如 `http://192.168.1.100:3000`）。

> 免責聲明：本系統僅供模擬交易研究與交易紀律復盤使用（Paper Only），不構成任何投資建議，亦不自動執行真實券商下單。
