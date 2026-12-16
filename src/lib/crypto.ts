export type Coin = {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  marketCap: number;
  volume: number;
  sparkline: number[];
};

export const COIN_IDS = [
  "bitcoin",
  "ethereum",
  "ripple",
  "binancecoin",
  "solana",
  "dogecoin",
  "shiba-inu",
] as const;

const URL =
  "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=" +
  COIN_IDS.join(",") +
  "&order=market_cap_desc&sparkline=true&price_change_percentage=24h";

export async function fetchCoins(): Promise<Coin[]> {
  const res = await fetch(URL);
  if (!res.ok) throw new Error("Unable to load market data");
  const rows = (await res.json()) as any[];
  const order = COIN_IDS as readonly string[];
  return rows
    .map((r) => ({
      id: r.id as string,
      symbol: String(r.symbol).toUpperCase(),
      name: r.name as string,
      price: Number(r.current_price ?? 0),
      change24h: Number(r.price_change_percentage_24h ?? 0),
      marketCap: Number(r.market_cap ?? 0),
      volume: Number(r.total_volume ?? 0),
      sparkline: (r.sparkline_in_7d?.price ?? []) as number[],
    }))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

export function coinPrice(n: number): string {
  if (n >= 1000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (n >= 1) return `$${n.toFixed(3)}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(8)}`;
}
