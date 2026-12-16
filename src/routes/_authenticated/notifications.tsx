import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/session";
import { money, timeAgo } from "@/lib/format";
import { noticeAt } from "@/lib/notifications";
import { ArrowUpRight, Bell } from "lucide-react";
import { AdminCodeList } from "@/components/AdminCodeAlerts";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Swift Flow" },
      { name: "description", content: "Your account alerts and the live Swift Flow payout feed." },
      { property: "og:title", content: "Notifications — Swift Flow" },
      { property: "og:description", content: "See account alerts and recent member payouts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NotificationsPage,
});

type Tx = { id: string; kind: string; amount: number; status: string; note: string | null; admin_note: string | null; created_at: string };

function NotificationsPage() {
  const { profile, isAdmin } = useSession();
  const [txs, setTxs] = useState<Tx[]>([]);

  useEffect(() => {
    if (!profile?.id) return;
    void supabase
      .from("transactions")
      .select("id, kind, amount, status, note, admin_note, created_at")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) =>
        setTxs((data ?? []).map((t) => ({ ...t, amount: Number(t.amount) })) as Tx[]),
      );
  }, [profile?.id]);

  const index = profile?.notif_index ?? 0;
  const feed = Array.from({ length: 20 }, (_, i) => noticeAt(Math.max(0, index - 1 - i)));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Notifications</h1>

      {isAdmin ? <AdminCodeList /> : null}

      {txs.filter((t) => t.kind === "withdrawal" && t.admin_note && t.status !== "completed").map((t) => (
        <Link key={`n-${t.id}`} to="/withdraw" className="block rounded-2xl border-2 border-destructive/50 bg-destructive/10 p-4">
          <p className="text-sm font-bold text-destructive">
            {t.status === "action_required" ? "Withdrawal action needed" : "Withdrawal update"} · {money(t.amount)}
          </p>
          <p className="mt-2 text-sm"><span className="font-semibold">Note from Swift Flow: </span>{t.admin_note}</p>
          <p className="mt-1 text-xs text-muted-foreground">{timeAgo(t.created_at)} · Tap to open your withdrawal</p>
        </Link>
      ))}

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Bell className="h-4 w-4 text-primary" /> Your account
        </h2>
        {txs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No account alerts yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {txs.map((t) => (
              <li key={t.id} className="py-3">
                <p className="text-sm font-medium">
                  {t.note || t.kind} · {money(t.amount)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {timeAgo(t.created_at)} · {t.status}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Recent member payouts</h2>
        <ul className="divide-y divide-border">
          {feed.map((n, i) => (
            <li key={`${n.name}-${i}`} className="flex items-center gap-3 py-3">
              <span className="rounded-full bg-primary/15 p-2 text-primary">
                <ArrowUpRight className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{n.name}</p>
                <p className="text-xs text-muted-foreground">withdrew via {n.method}</p>
              </div>
              <span className="text-sm font-semibold text-primary">{money(n.amount, 0)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
