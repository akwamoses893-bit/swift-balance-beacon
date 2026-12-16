import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { fetchCoins, coinPrice, type Coin } from "@/lib/crypto";
import { compactMoney } from "@/lib/format";
import { TrendingDown, TrendingUp, RefreshCw, Activity, BarChart3 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/stocks")({
  head: () => ({
    meta: [
      { title: "Live crypto markets — Swift Flow" },
      { name: "description", content: "Real-time Bitcoin, Ethereum, XRP, BNB, Solana, Dogecoin and Shiba Inu prices." },
      { property: "og:title", content: "Live crypto markets — Swift Flow" },
      { property: "og:description", content: "Track live crypto prices and 7-day charts inside Swift Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StocksPage,
});

function Spark({ points, up }: { points: number[]; up: boolean }) {
  if (points.length < 2) return null;
  const step = Math.max(1, Math.floor(points.length / 60));
  const p = points.filter((_, i) => i % step === 0);
  const min = Math.min(...p);
  const max = Math.max(...p);
  const span = max - min || 1;
  const d = p
    .map((v, i) => `${(i / (p.length - 1)) * 100},${28 - ((v - min) / span) * 26}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-12 w-24 sm:w-32">
      <defs>
        <linearGradient id={`spark-${up ? "up" : "down"}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,28 ${d} 100,28`} fill={`url(#spark-${up ? "up" : "down"})`} className={up ? "text-primary" : "text-destructive"} />
      <polyline
        points={d}
        fill="none"
        strokeWidth="1.8"
        className={up ? "stroke-primary" : "stroke-destructive"}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function StocksPage() {
  const [coins, setCoins] = useState<Coin[]>([]);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const data = await fetchCoins();
        if (!alive) return;
        setCoins(data);
        setUpdated(new Date());
        setError("");
      } catch {
        if (alive) setError("Live prices are momentarily unavailable. Retrying…");
      }
    };
    void load();
    const t = setInterval(load, 20000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <div className="space-y-5 animate-fade-in">
      <section className="balance-shine relative overflow-hidden rounded-3xl bg-brand-gradient p-6 text-primary-foreground shadow-glow">
        <div className="relative z-10 flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase opacity-80"><Activity className="h-3.5 w-3.5" /> Live market</p>
          <h1 className="mt-2 text-2xl font-bold">Crypto markets</h1>
          <p className="mt-1 text-sm opacity-80">Seven leading assets, updated every 20 seconds.</p>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-background/15 px-3 py-1.5 text-xs">
          <RefreshCw className="h-3.5 w-3.5 animate-spin-slow" />
          {updated ? updated.toLocaleTimeString() : "loading…"}
        </span>
        </div>
      </section>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground"><BarChart3 className="h-4 w-4 text-primary" /> Market overview</p>
          <span className="text-xs text-muted-foreground">24h change</span>
        </div>
        <div className="divide-y divide-border">
        {coins.map((c, index) => {
          const up = c.change24h >= 0;
          return (
            <div
              key={c.id}
              className="market-row flex items-center gap-3 p-4 transition hover:bg-muted/50 sm:gap-4"
            >
              <span className="w-4 text-xs text-muted-foreground">{index + 1}</span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">{c.symbol.slice(0, 2)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {c.name} <span className="text-muted-foreground">{c.symbol}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Cap {compactMoney(c.marketCap)} · Vol {compactMoney(c.volume)}
                </p>
              </div>
              <div className="hidden sm:block"><Spark points={c.sparkline} up={up} /></div>
              <div className="text-right">
                <p className="text-sm font-semibold">{coinPrice(c.price)}</p>
                <p
                  className={`flex items-center justify-end gap-1 text-xs ${
                    up ? "text-primary" : "text-destructive"
                  }`}
                >
                  {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {c.change24h.toFixed(2)}%
                </p>
              </div>
            </div>
          );
        })}
        {coins.length === 0 && !error ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" /> Loading live market data…</div>
        ) : null}
        </div>
      </div>
    </div>
  );
}
