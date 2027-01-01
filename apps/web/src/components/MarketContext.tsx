'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { MarketType } from '@council/shared';

interface MarketContextValue {
  market: MarketType;
  setMarket: (m: MarketType) => void;
}

const MarketContext = createContext<MarketContextValue>({
  market: 'US',
  setMarket: () => {},
});

export function MarketProvider({ children }: { children: React.ReactNode }) {
  const [market, setMarketState] = useState<MarketType>('US');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('alphacouncil_market');
      if (saved === 'TW' || saved === 'US') {
        setMarketState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setMarket = (next: MarketType) => {
    setMarketState(next);
    try {
      window.localStorage.setItem('alphacouncil_market', next);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <MarketContext.Provider value={{ market, setMarket }}>
      {children}
    </MarketContext.Provider>
  );
}

export function useMarket() {
  return useContext(MarketContext);
}
