import { FIRST_NAMES, LAST_NAMES } from "./names";

export type Review = { name: string; rating: number; text: string; date: string; country: string };

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OPENERS = [
  "Withdrew {amt} to my bank and it landed in under 2 minutes.",
  "Cashed out {amt} straight to Cash App — instant, no stress.",
  "Got {amt} on PayPal the same minute I hit withdraw.",
  "Sent {amt} to my Chime account and it cleared immediately.",
  "Pulled {amt} through Zelle and my phone buzzed before I closed the app.",
  "Apple Pay withdrawal of {amt} came through instantly.",
  "Moved {amt} to Venmo, done before I finished my coffee.",
  "Transferred {amt} to another member here and it was instant.",
];

const BODIES = [
  "Swift Flow is 100% legit. I was skeptical at first, but the payouts speak for themselves.",
  "Support answered me in about a minute and walked me through everything.",
  "The interface is clean and I always know exactly where my money is.",
  "I've used a lot of payment apps and none of them settle this fast.",
  "No hidden fees, no weird holds, no runaround. Just works.",
  "Been using it for months now and I've never had a single failed withdrawal.",
  "My whole team gets paid through Swift Flow now.",
  "The live crypto prices are a nice touch, I check them every morning.",
  "Security PIN option gave me the confidence to keep a bigger balance here.",
  "Customer care actually replies. That alone puts it ahead of everyone else.",
  "Set up took two minutes and the code from the admin arrived right away.",
  "Real-time notifications keep me updated on every single movement.",
];

const CLOSERS = [
  "Highly recommend.",
  "Five stars, easily.",
  "Telling everyone I know.",
  "I'm never going back.",
  "Legit platform, no doubt.",
  "Best payout experience I've had.",
  "Worth every bit of trust.",
  "",
];

const COUNTRIES = [
  "United States","Canada","United Kingdom","Australia","Germany","Nigeria","South Africa",
  "India","Brazil","Mexico","France","Spain","Netherlands","Kenya","Ghana","Philippines",
  "Ireland","New Zealand","Singapore","UAE","Sweden","Poland","Italy","Portugal","Japan",
];

export const REVIEWS: Review[] = (() => {
  const rand = mulberry32(778812);
  const out: Review[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < 320 && guard < 100000) {
    guard++;
    const name = `${FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]} ${
      LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]![0]
    }.`;
    const amt = `$${(2000 + Math.floor(rand() * 1380) * 100).toLocaleString("en-US")}`;
    const text = `${OPENERS[Math.floor(rand() * OPENERS.length)]!.replace("{amt}", amt)} ${
      BODIES[Math.floor(rand() * BODIES.length)]
    } ${CLOSERS[Math.floor(rand() * CLOSERS.length)]}`.trim();
    const key = `${name}|${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const daysAgo = Math.floor(rand() * 400);
    const d = new Date(Date.UTC(2026, 0, 30) - daysAgo * 86400000);
    out.push({
      name,
      rating: rand() > 0.12 ? 5 : 4,
      text,
      country: COUNTRIES[Math.floor(rand() * COUNTRIES.length)]!,
      date: d.toISOString().slice(0, 10),
    });
  }
  return out;
})();
