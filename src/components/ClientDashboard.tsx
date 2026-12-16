import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/session";
import { money, timeAgo } from "@/lib/format";
import { QrCodeBox, memberQrPayload } from "@/components/Qr";
import { ReceiptModal, type ReceiptData } from "@/components/Receipt";
import { Plus, LineChart, Send, Banknote, ArrowDownLeft, ArrowUpRight, X, QrCode, ScanLine } from "lucide-react";
import { QrScannerModal } from "@/components/Qr";
import { LiveActivity } from "@/components/LiveActivity";

type Tx = {
  id: string;
  kind: string;
  amount: number;
  status: string;
  method: string | null;
  note: string | null;
  created_at: string;
};

const RECEIPT_TITLES: Record<string, string> = {
  deposit: "Funding receipt",
  transfer_in: "Received funds receipt",
  transfer_out: "Transfer receipt",
  withdrawal: "Withdrawal receipt",
};

export function ClientDashboard() {
  const { profile } = useSession();
  const navigate = useNavigate();
  const [txs, setTxs] = useState<Tx[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  useEffect(() => {
    if (!profile?.id) return;
    const load = async () => {
      const { data } = await supabase
        .from("transactions")
        .select("id, kind, amount, status, method, note, created_at")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(20);
      setTxs((data ?? []).map((t) => ({ ...t, amount: Number(t.amount) })) as Tx[]);
    };
    void load();
    const channel = supabase
      .channel(`tx-${profile.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions", filter: `user_id=eq.${profile.id}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile?.id]);

  const actions = [
    { label: "Add", icon: Plus, onClick: () => setShowAdd(true) },
    { label: "Stocks", icon: LineChart, to: "/stocks" as const },
    { label: "Send", icon: Send, to: "/transfer" as const },
    { label: "Withdraw", icon: Banknote, to: "/withdraw" as const },
    { label: "Receive", icon: QrCode, onClick: () => setShowQr(true) },
    { label: "Scan", icon: ScanLine, onClick: () => setShowScanner(true) },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <LiveActivity />
      <section className="balance-shine relative overflow-hidden rounded-3xl bg-brand-gradient p-6 text-primary-foreground shadow-glow">
        <p className="text-sm opacity-80">Available balance</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{money(profile?.balance ?? 0)}</p>
        <p className="mt-2 text-xs opacity-80">Swift Flow account · {profile?.email}</p>
      </section>

      <section className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {actions.map((a) =>
          a.to ? (
            <Link
              key={a.label}
              to={a.to}
              className="action-tile flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-xs font-medium transition hover:border-primary"
            >
              <a.icon className="h-5 w-5 text-primary" />
              {a.label}
            </Link>
          ) : (
            <button
              key={a.label}
              onClick={a.onClick}
              className="action-tile flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-xs font-medium transition hover:border-primary"
            >
              <a.icon className="h-5 w-5 text-primary" />
              {a.label}
            </button>
          ),
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Recent activity</h2>
        {txs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No activity yet. Once the admin funds your account it will show up here.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {txs.map((t) => {
              const incoming = t.kind === "deposit" || t.kind === "transfer_in";
              return (
                <li key={t.id} className="py-1">
                  <button
                    onClick={() =>
                      setReceipt({
                        txId: t.id,
                        createdAt: t.created_at,
                        amount: t.amount,
                        method: t.method,
                        status: t.status,
                        note: t.note,
                        toName: profile?.full_name || "Swift Flow member",
                        toEmail: profile?.email ?? "",
                        title: RECEIPT_TITLES[t.kind] ?? "Payment receipt",
                      })
                    }
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-muted/60"
                  >
                    <span
                      className={`rounded-full p-2 ${
                        incoming ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {incoming ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.note || t.method || t.kind}</p>
                      <p className="text-xs text-muted-foreground">
                        {timeAgo(t.created_at)} · {t.status} · tap for receipt
                      </p>
                    </div>
                    <span className={`text-sm font-semibold ${incoming ? "text-primary" : ""}`}>
                      {incoming ? "+" : "−"}
                      {money(t.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {showAdd ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center">
            <button onClick={() => setShowAdd(false)} className="ml-auto block text-muted-foreground">
              <X className="h-4 w-4" />
            </button>
            <Plus className="mx-auto h-8 w-8 text-primary" />
            <h3 className="mt-3 font-semibold">Contact admin to get funded</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Funds are added to your Swift Flow balance by an administrator. Message support with
              your registered email and the amount you expect.
            </p>
            <Link
              to="/support"
              onClick={() => setShowAdd(false)}
              className="mt-5 inline-flex w-full justify-center rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
            >
              Message the admin
            </Link>
          </div>
        </div>
      ) : null}

      {showQr && profile ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setShowQr(false)}>
          <div
            className="w-full max-w-sm animate-fade-in rounded-2xl border border-border bg-card p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => setShowQr(false)} className="ml-auto block text-muted-foreground">
              <X className="h-4 w-4" />
            </button>
            <QrCode className="mx-auto h-8 w-8 text-primary" />
            <h3 className="mt-3 font-semibold">Receive money</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Let another member scan this code to send money straight to your balance.
            </p>
            <div className="mt-4 flex justify-center">
              <QrCodeBox value={memberQrPayload(profile.email)} size={200} />
            </div>
            <p className="mt-3 truncate text-sm font-medium">{profile.email}</p>
            <button
              onClick={() => setShowQr(false)}
              className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}

      <QrScannerModal
        open={showScanner}
        onClose={() => setShowScanner(false)}
        onResult={(email) => {
          sessionStorage.setItem("sf-transfer-recipient", email);
          setShowScanner(false);
          void navigate({ to: "/transfer" });
        }}
        title="Scan a member to send money"
      />

      {receipt ? <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} /> : null}
    </div>
  );
}
