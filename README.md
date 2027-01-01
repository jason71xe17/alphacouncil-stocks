# AlphaCouncil — 美股 & 台股上市櫃六角色 AI 交易決策系統 (GitHub Pages 純靜態版)

以「六角色多代理委員會 (6-Agent Council)」為核心的美股與台股上市櫃（TWSE `.TW` / TPEx `.TWO`）買賣時點判斷與模擬復盤平台，完全脫離 Vercel 依賴，可直接透過 **GitHub Pages + GitHub Actions** 免費部署並分享給朋友使用。

## 特色與架構

- **台美股完全獨立**：內建「🇺🇸 美股專區 (USD)」與「🇹🇼 台股上市櫃 (TWD)」，兩邊資金模擬倉、風控熔斷、觀察名單與復盤日誌彼此隔離。
- **純靜態 + 每人資料獨立**：Next.js `output: 'export'` 純靜態輸出；每位訪客的模擬倉、部位調整、復盤日誌與自填 LLM Key（Gemini / OpenAI BYOK）全部存在個人瀏覽器 `localStorage`，互不蓋資料也不外洩金鑰。
- **自動排程更新真實行情**：內建 [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) 與 [scripts/fetch-market-snapshot.mjs](scripts/fetch-market-snapshot.mjs)，每個交易日台美股收盤後自動抓取 Yahoo Finance 多週期 K 線、Google 財經新聞 RSS 與 PTT/Reddit 討論並重新發佈至 GitHub Pages。

## 如何啟用 GitHub Pages 公開分享

1. 前往 GitHub 儲存庫 **Settings → General → Danger Zone**，將 Repository 權限改為 **Public**（GitHub Free 帳號啟用 Pages 需為公開儲存庫；本專案不含任何私密金鑰）。
2. 前往 **Settings → Pages → Build and deployment → Source**，選擇 **GitHub Actions**。
3. 前往 **Actions** 分頁，點選 **Build & Deploy Static Site to GitHub Pages → Run workflow**，約 1 分鐘後即可獲得永久靜態網址：
   `https://jason71xe17.github.io/alphacouncil-stocks/`

## 本機開發

```bash
# 1. 更新最新台美股真實行情快照 (apps/web/public/market-data.json)
node scripts/fetch-market-snapshot.mjs

# 2. 啟動本機網頁開發伺服器 (http://localhost:3000)
npm run dev:web

# 3. 產生 GitHub Pages 純靜態建置輸出 (apps/web/out)
npm run build:web
```
