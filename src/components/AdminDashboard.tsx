import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { fundUser } from "@/lib/app.functions";
import { completeWithdrawal, listPendingWithdrawals, listSignupRequests } from "@/lib/admin.functions";
import { money, timeAgo } from "@/lib/format";
import { useSession } from "@/lib/session";
import { ReceiptModal, type ReceiptData } from "@/components/Receipt";
import { QrScannerModal } from "@/components/Qr";
import {
  Users,
  Wallet,
  Pencil,
  Check,
  KeyRound,
  Inbox,
  Loader2,
  LineChart,
  UserRound,
  ScanLine,
} from "lucide-react";

type Member = {
  id: string;
  email: string;
  full_name: string;
  balance: number;
  created_at: string;
};

type CodeRow = { id: string; email: string; fullName: string; code: string; used: boolean; createdAt: string };
type PendingWithdrawal = {
  id: string;
  userId: string;
  amount: number;
  status: string;
  method: string | null;
  destination: string;
  createdAt: string;
  fullName: string;
  email: string;
};

const DEFAULT_ADMIN_BALANCE = 12680013;

export function AdminDashboard() {
  const { profile } = useSession();
  const fund = useServerFn(fundUser);
  const loadCodes = useServerFn(listSignupRequests);
  const loadWithdrawals = useServerFn(listPendingWithdrawals);
  const approveWithdrawal = useServerFn(completeWithdrawal);

  const [members, setMembers] = useState<Member[]>([]);
  const [codes, setCodes] = useState<CodeRow[]>([]);
  const [pendingWithdrawals, setPendingWithdrawals] = useState<PendingWithdrawal[]>([]);
  const [approvingId, setApprovingId] = useState("");
  const [unread, setUnread] = useState(0);
  const [adminBalance, setAdminBalance] = useState(DEFAULT_ADMIN_BALANCE);
  const [editingBalance, setEditingBalance] = useState(false);
  const [balanceDraft, setBalanceDraft] = useState("");
  const [showMembers, setShowMembers] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const [fundEmail, setFundEmail] = useState("");
  const [fundAmount, setFundAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [scanOpen, setScanOpen] = useState(false);

  const loadMembers = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, email, full_name, balance, created_at")
      .order("created_at", { ascending: false });
    setMembers((data ?? []).map((m) => ({ ...m, balance: Number(m.balance) })) as Member[]);
  };

  const refreshPendingWithdrawals = async () => {
    const rows = await loadWithdrawals({ data: undefined });
    setPendingWithdrawals(rows as PendingWithdrawal[]);
  };

  useEffect(() => {
    void loadMembers();
    void loadCodes({ data: undefined }).then(setCodes).catch(() => {});
    void refreshPendingWithdrawals().catch(() => {});
    void supabase
      .from("app_settings")
      .select("value")
      .eq("key", "admin_balance")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value != null) setAdminBalance(Number(data.value));
      });
    const countUnread = () =>
      void supabase
        .from("support_messages")
        .select("id", { count: "exact", head: true })
        .eq("sender", "user")
        .eq("read", false)
        .then(({ count }) => setUnread(count ?? 0));
    countUnread();

    const channel = supabase
      .channel("admin-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () =>
        void loadMembers(),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "support_messages" }, () =>
        countUnread(),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, () =>
        void refreshPendingWithdrawals(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveBalance() {
    const v = Number(balanceDraft.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(v)) return;
    setAdminBalance(v);
    setEditingBalance(false);
    await supabase.from("app_settings").upsert({ key: "admin_balance", value: v }, { onConflict: "key" });
  }

  async function submitFund(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fund({ data: { email: fundEmail, amount: Number(fundAmount) } });
      setReceipt({
        txId: res.txId,
        createdAt: res.createdAt,
        amount: Number(fundAmount),
        method: "Admin funding",
        status: "completed",
        note: "Account funded by Swift Flow",
        toName: res.name || fundEmail,
        toEmail: res.email,
        newBalance: res.balance,
        title: "Funding receipt",
      });
      setMsg(`Funded ${res.name || fundEmail}. New balance ${money(res.balance)}.`);
      setFundEmail("");
      setFundAmount("");
      await loadMembers();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function approvePendingWithdrawal(transactionId: string) {
    setApprovingId(transactionId);
    setErr("");
    try {
      await approveWithdrawal({ data: { transactionId } });
      await refreshPendingWithdrawals();
    } catch (approvalError) {
      setErr((approvalError as Error).message);
    } finally {
      setApprovingId("");
    }
  }

  const totalHeld = members.reduce((s, m) => s + m.balance, 0);
  const field =
    "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="balance-shine relative overflow-hidden rounded-3xl bg-brand-gradient p-6 text-primary-foreground shadow-glow">
        <p className="text-sm opacity-80">Administrator balance</p>
        {editingBalance ? (
          <div className="mt-2 flex gap-2">
            <input
              autoFocus
              value={balanceDraft}
              onChange={(e) => setBalanceDraft(e.target.value)}
              className="w-full rounded-xl bg-black/25 px-3 py-2 text-2xl font-bold outline-none"
            />
            <button onClick={saveBalance} className="rounded-xl bg-black/25 px-4">
              <Check className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <div className="mt-1 flex items-center gap-3">
            <p className="text-4xl font-bold tracking-tight">{money(adminBalance)}</p>
            <button
              onClick={() => {
                setBalanceDraft(String(adminBalance));
                setEditingBalance(true);
              }}
              className="rounded-full bg-black/20 p-2"
              aria-label="Edit balance"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        )}
        <p className="mt-2 text-xs opacity-80">{profile?.email}</p>
      </section>

      {pendingWithdrawals.length > 0 ? (
        <section className="rounded-2xl border border-primary/40 bg-card p-5 shadow-lg" aria-label="Pending withdrawals">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Pending withdrawals</h2>
              <p className="text-xs text-muted-foreground">Review each request before marking it successful.</p>
            </div>
            <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
              {pendingWithdrawals.length} pending
            </span>
          </div>
          {err ? <p className="mb-3 text-sm text-destructive">{err}</p> : null}
          <ul className="space-y-3">
            {pendingWithdrawals.map((request) => (
              <li key={request.id} className="rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{request.fullName} · {money(request.amount)}</p>
                    <p className="break-all text-xs text-muted-foreground">{request.email}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{request.method} · {timeAgo(request.createdAt)}</p>
                    <p className="mt-2 break-all text-xs">{request.destination}</p>
                  </div>
                  <button
                    type="button"
                    disabled={approvingId === request.id}
                    onClick={() => void approvePendingWithdrawal(request.id)}
                    className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                  >
                    {approvingId === request.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Approve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Admin shortcuts" className="grid grid-cols-4 gap-2 sm:gap-3">
        <a href="#fund-member" className="action-tile flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-4 text-center text-xs font-semibold transition">
          <span className="rounded-full bg-primary/15 p-2.5 text-primary"><Wallet className="h-5 w-5" /></span>
          Fund
        </a>
        <button onClick={() => setShowMembers(true)} className="action-tile flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-4 text-center text-xs font-semibold transition">
          <span className="rounded-full bg-primary/15 p-2.5 text-primary"><UserRound className="h-5 w-5" /></span>
          Users
        </button>
        <Link to="/support" className="action-tile relative flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-4 text-center text-xs font-semibold transition">
          <span className="rounded-full bg-primary/15 p-2.5 text-primary"><Inbox className="h-5 w-5" /></span>
          Inbox
          {unread > 0 ? <span className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">{unread}</span> : null}
        </Link>
        <Link to="/stocks" className="action-tile flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-4 text-center text-xs font-semibold transition">
          <span className="rounded-full bg-primary/15 p-2.5 text-primary"><LineChart className="h-5 w-5" /></span>
          Markets
        </Link>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <button onClick={() => setShowMembers(true)} className="text-left">
          <Stat icon={Users} label="Registered users" value={String(members.length)} />
        </button>
        <Stat icon={Wallet} label="Total member funds" value={money(totalHeld, 0)} />
        <Link to="/support" className="block">
          <Stat icon={Inbox} label="Support inbox" value={`${unread} new`} />
        </Link>
      </section>

      {showMembers ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowMembers(false)}>
          <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Registered users ({members.length})</h2>
              <button onClick={() => setShowMembers(false)} className="text-sm text-muted-foreground">Close</button>
            </div>
            <ul className="divide-y divide-border">
              {members.map((m) => (
                <li key={m.id} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{m.full_name || "—"}</p>
                      <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold">{money(m.balance)}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Joined {timeAgo(m.created_at)} · ID {m.id.slice(0, 8)}…</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <section id="fund-member" className="scroll-mt-20 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Fund a member</h2>
        <form onSubmit={submitFund} className="grid gap-3 sm:grid-cols-[2fr_auto_1fr_auto]">
          <div className="flex gap-2">
            <input
              className={field}
              type="email"
              placeholder="Member email"
              value={fundEmail}
              onChange={(e) => setFundEmail(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setScanOpen(true)}
              aria-label="Scan member QR code"
              title="Scan member QR code"
              className="shrink-0 rounded-xl border border-border px-3 text-primary transition hover:bg-primary/10"
            >
              <ScanLine className="h-5 w-5" />
            </button>
          </div>
          <input
            className={field}
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Amount"
            value={fundAmount}
            onChange={(e) => setFundAmount(e.target.value)}
            required
          />
          <button
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Complete
          </button>
        </form>
        {msg ? <p className="mt-3 text-sm text-primary">{msg}</p> : null}
        {err ? <p className="mt-3 text-sm text-destructive">{err}</p> : null}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <KeyRound className="h-4 w-4 text-primary" /> Registration codes
        </h2>
        {codes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No code requests yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {codes.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {c.email} · {timeAgo(c.createdAt)}
                  </p>
                </div>
                <span
                  className={`rounded-lg px-3 py-1 font-mono text-sm ${
                    c.used ? "bg-muted text-muted-foreground line-through" : "bg-primary/15 text-primary"
                  }`}
                >
                  {c.code}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Members ({members.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Joined</th>
                <th className="py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 font-medium">{m.full_name || "—"}</td>
                  <td className="py-3 text-muted-foreground">{m.email}</td>
                  <td className="py-3 text-muted-foreground">{timeAgo(m.created_at)}</td>
                  <td className="py-3 text-right font-semibold">{money(m.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <QrScannerModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onResult={(email) => {
          setFundEmail(email);
          setMsg(`Member selected from QR: ${email}. Enter the amount to fund.`);
        }}
        title="Scan member to fund"
      />
      {receipt ? <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} /> : null}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <Icon className="h-5 w-5 text-primary" />
      <p className="mt-3 text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  );
}
