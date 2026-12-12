import "server-only";

import type { Feed, MarketQuote } from "../types";
import { cached, fetchJson, track } from "./http";

const SYMBOLS: Omit<MarketQuote, "price" | "change" | "changePct" | "series">[] = [
  { symbol: "BZ=F", label: "Brent crude", group: "energy" },
  { symbol: "NG=F", label: "Natural gas", group: "energy" },
  { symbol: "GC=F", label: "Gold", group: "metals" },
  { symbol: "^VIX", label: "VIX", group: "risk" },
  { symbol: "ITA", label: "US defense ETF", group: "defense" },
  { symbol: "LMT", label: "Lockheed Martin", group: "defense" },
  { symbol: "RTX", label: "RTX", group: "defense" },
  { symbol: "RHM.DE", label: "Rheinmetall", group: "defense" },
  { symbol: "BA.L", label: "BAE Systems", group: "defense" },
];

type Chart = {
  chart: {
    result?: {
      meta: { regularMarketPrice?: number; chartPreviousClose?: number; previousClose?: number; currency?: string };
      indicators: { quote: { close: (number | null)[] }[] };
    }[];
  };
};

async function quote(s: (typeof SYMBOLS)[number]): Promise<MarketQuote> {
  return cached(`mkt:${s.symbol}`, 5 * 60_000, async () => {
    const data = await fetchJson<Chart>(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s.symbol)}?range=5d&interval=1h`,
    );
    const r = data.chart.result?.[0];
    if (!r) throw new Error(`No data for ${s.symbol}`);
    const series = (r.indicators.quote[0]?.close ?? []).filter((v): v is number => typeof v === "number");
    const price = r.meta.regularMarketPrice ?? series.at(-1) ?? null;
    const prev = r.meta.chartPreviousClose ?? r.meta.previousClose ?? series[0] ?? null;
    const change = price !== null && prev !== null ? price - prev : null;
    return {
      ...s,
      price,
      change,
      changePct: change !== null && prev ? (change / prev) * 100 : null,
      series,
      currency: r.meta.currency,
    };
  });
}

export async function getMarkets(): Promise<Feed<MarketQuote>> {
  const r = await track("markets", "Market quotes (Yahoo Finance, delayed)", async () => {
    const all = await Promise.allSettled(SYMBOLS.map(quote));
    const ok = all.flatMap((x) => (x.status === "fulfilled" ? [x.value] : []));
    if (ok.length === 0) throw new Error("No quotes returned");
    return ok;
  });
  return { items: r.items, sources: [r.status], updatedAt: new Date().toISOString() };
}
