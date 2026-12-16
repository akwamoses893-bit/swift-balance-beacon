import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Banknote, KeyRound, X } from "lucide-react";
import { listPendingWithdrawals, listSignupRequests } from "@/lib/admin.functions";

export type SignupCode = {
  id: string;
  kind: "withdrawal";
  email: string;
  fullName: string;
  code: string;
  used: boolean;
  createdAt: string;
};

const SEEN_KEY = "sf-admin-seen-codes";
const SEEN_WITHDRAWALS_KEY = "sf-admin-seen-withdrawals";
const DAY_MS = 24 * 60 * 60 * 1000;

/** Codes older than a day are no longer shown as pop-ups. */
export function isRecentCode(createdAt: string, now = Date.now()) {
  return now - new Date(createdAt).getTime() < DAY_MS;
}

/** Polls new withdrawal codes for the admin. */
export function useSignupCodes(intervalMs = 5000) {
  const load = useServerFn(listSignupRequests);
  const [codes, setCodes] = useState<SignupCode[]>([]);
  useEffect(() => {
    let alive = true;
    const tick = () =>
      load()
        .then((r) => alive && setCodes(r as SignupCode[]))
        .catch(() => {});
    void tick();
    const t = setInterval(tick, intervalMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [load, intervalMs]);
  return codes;
}

type PendingWithdrawalAlert = {
  id: string;
  amount: number;
  fullName: string;
  email: string;
};

function usePendingWithdrawalAlerts(intervalMs = 5000) {
  const load = useServerFn(listPendingWithdrawals);
  const [withdrawals, setWithdrawals] = useState<PendingWithdrawalAlert[]>([]);
  useEffect(() => {
    let alive = true;
    const tick = () =>
      load()
        .then((rows) => alive && setWithdrawals(rows as PendingWithdrawalAlert[]))
        .catch(() => {});
    void tick();
    const timer = setInterval(tick, intervalMs);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [load, intervalMs]);
  return withdrawals;
}

const title = (_c: SignupCode) => "New withdrawal code requested";

/** Pop-up alerts shown on every admin page when a new code is requested. */
export function AdminCodeAlerts() {
  const codes = useSignupCodes();
  const withdrawals = usePendingWithdrawalAlerts();
  const [seen, setSeen] = useState<string[] | null>(null);
  const [seenWithdrawals, setSeenWithdrawals] = useState<string[] | null>(null);

  useEffect(() => {
    try {
      setSeen(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
    } catch {
      setSeen([]);
    }
    try {
      setSeenWithdrawals(JSON.parse(localStorage.getItem(SEEN_WITHDRAWALS_KEY) || "[]"));
    } catch {
      setSeenWithdrawals([]);
    }
  }, []);

  if (!seen || !seenWithdrawals) return null;
  const fresh = codes
    .filter((c) => !c.used && !seen.includes(c.id) && isRecentCode(c.createdAt))
    .slice(0, 3);
  const freshWithdrawals = withdrawals.filter((request) => !seenWithdrawals.includes(request.id)).slice(0, 3);

  function dismiss(id: string) {
    const next = [...(seen ?? []), id].slice(-300);
    setSeen(next);
    localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  }

  function dismissWithdrawal(id: string) {
    const next = [...(seenWithdrawals ?? []), id].slice(-300);
    setSeenWithdrawals(next);
    localStorage.setItem(SEEN_WITHDRAWALS_KEY, JSON.stringify(next));
  }

  return (
    <div className="fixed left-1/2 top-16 z-50 flex w-[min(92vw,380px)] -translate-x-1/2 flex-col gap-2">
      {freshWithdrawals.map((request) => (
        <div key={request.id} className="animate-in slide-in-from-top-4 fade-in rounded-2xl border-2 border-primary bg-card p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <span className="rounded-full bg-primary/15 p-2 text-primary"><Banknote className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Withdrawal awaiting review</p>
              <p className="truncate text-xs text-muted-foreground">{request.fullName} · {request.email}</p>
              <p className="mt-1 text-sm font-semibold">${Number(request.amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              <Link to="/dashboard" onClick={() => dismissWithdrawal(request.id)} className="mt-1 inline-block text-xs text-primary underline">
                Review pending withdrawals
              </Link>
            </div>
            <button onClick={() => dismissWithdrawal(request.id)} aria-label="Dismiss pending withdrawal alert">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      ))}
      {fresh.map((c) => (
        <div
          key={c.id}
          className="animate-in slide-in-from-top-4 fade-in rounded-2xl border-2 border-primary bg-card p-4 shadow-2xl"
        >
          <div className="flex items-start gap-3">
            <span className="rounded-full bg-primary/15 p-2 text-primary">
              <KeyRound className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{title(c)}</p>
              <p className="truncate text-xs text-muted-foreground">
                {c.fullName} · {c.email}
              </p>
              <p className="mt-2 break-all font-mono text-xl font-bold tracking-[0.2em] text-primary">{c.code}</p>
              <Link to="/notifications" onClick={() => dismiss(c.id)} className="mt-1 inline-block text-xs text-primary underline">
                View all codes
              </Link>
            </div>
            <button onClick={() => dismiss(c.id)} aria-label="Dismiss">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminCodeList() {
  const codes = useSignupCodes().filter((c) => isRecentCode(c.createdAt));
  return (
    <section className="rounded-2xl border-2 border-primary/50 bg-card p-5">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <KeyRound className="h-4 w-4 text-primary" /> Withdrawal codes (last 24 hours)
      </h2>
      {codes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No code requests in the last day.</p>
      ) : (
        <ul className="divide-y divide-border">
          {codes.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{c.fullName}</p>
                <p className="truncate text-xs text-muted-foreground">{c.email}</p>
                <p className="text-xs font-semibold text-primary">Withdrawal code</p>
              </div>
              <div className="text-right">
                <p className={`font-mono text-base font-bold tracking-widest ${c.used ? "text-muted-foreground line-through" : "text-primary"}`}>{c.code}</p>
                <p className="text-xs text-muted-foreground">{c.used ? "Used" : "Waiting"}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
