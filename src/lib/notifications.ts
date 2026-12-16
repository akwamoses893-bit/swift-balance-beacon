import { FIRST_NAMES, LAST_NAMES } from "./data/names";

export type PayoutNotice = { name: string; amount: number; method: string };

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const METHODS = ["Bank Transfer", "PayPal", "Cash App", "Chime", "Venmo", "Zelle", "Apple Pay"];

/** 1200 unique name + amount combinations, stable across sessions. */
export const PAYOUT_FEED: PayoutNotice[] = (() => {
  const rand = mulberry32(20260130);
  const seen = new Set<string>();
  const out: PayoutNotice[] = [];
  let guard = 0;
  while (out.length < 1200 && guard < 200000) {
    guard++;
    const name = `${FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]} ${
      LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]
    }`;
    // $10,000 - $140,000 in $50 steps
    const amount = 10000 + Math.floor(rand() * 2600) * 50;
    const key = `${name}|${amount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, amount, method: METHODS[Math.floor(rand() * METHODS.length)]! });
  }
  return out;
})();

export function noticeAt(index: number): PayoutNotice {
  return PAYOUT_FEED[index % PAYOUT_FEED.length]!;
}
