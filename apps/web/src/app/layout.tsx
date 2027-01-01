import type { Metadata } from 'next';
import './globals.css';
import { SidebarNav } from '@/components/SidebarNav';
import { MarketProvider } from '@/components/MarketContext';

export const metadata: Metadata = {
  title: 'AlphaCouncil | 美股 & 台股上市櫃 六角色 AI 交易決策系統',
  description:
    '台美股獨立運作：整合機會掃描員、新聞分析員、市場情緒員、圖表分析員、風險管理員與最終決策員的多代理決策平台',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant" className="dark">
      <body className="min-h-screen bg-[#060a13] text-slate-100 antialiased">
        <MarketProvider>
          <div className="flex min-h-screen flex-col lg:flex-row">
            <SidebarNav />
            <main className="flex-1 pb-20 lg:pb-8 lg:pl-64">
              <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">{children}</div>
            </main>
          </div>
        </MarketProvider>
      </body>
    </html>
  );
}
