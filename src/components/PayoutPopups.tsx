import { useEffect, useState } from "react";
import { noticeAt } from "@/lib/notifications";
import { money } from "@/lib/format";
import { useSession } from "@/lib/session";
import { ArrowUpRight, Bell, X } from "lucide-react";

export function PayoutPopups() {
  const { profile, update } = useSession();
  const [visible, setVisible] = useState<{ id: number; name: string; amount: number; method: string } | null>(
    null,
  );

  useEffect(() => {
    if (!profile) return;
    let index = profile.notif_index;
    let hideTimer: ReturnType<typeof setTimeout>;

    const show = () => {
      const n = noticeAt(index);
      setVisible({ id: index, ...n });
      index += 1;
      void update({ notif_index: index });
      hideTimer = setTimeout(() => setVisible(null), 5200);
    };

    const first = setTimeout(show, 2200);
    const loop = setInterval(show, 11000);
    return () => {
      clearTimeout(first);
      clearTimeout(hideTimer);
      clearInterval(loop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed right-3 top-16 z-50 w-[calc(100%-1.5rem)] max-w-sm sm:right-5 sm:top-20">
      <div className="notification-pop pointer-events-auto overflow-hidden rounded-xl border border-primary/30 bg-card/95 shadow-2xl backdrop-blur-xl">
        <div className="h-0.5 w-full bg-brand-gradient" />
        <div className="flex items-start gap-3 p-3.5">
        <span className="relative mt-0.5 rounded-full bg-primary/15 p-2 text-primary">
          <ArrowUpRight className="h-4 w-4" />
          <Bell className="absolute -right-1 -top-1 h-3 w-3 fill-primary text-primary" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase text-primary">Withdrawal notification</p>
          <p className="truncate text-sm font-semibold">{visible.name}</p>
          <p className="text-xs text-muted-foreground">
            Withdrew <span className="font-semibold text-foreground">{money(visible.amount, 0)}</span> via {visible.method}
          </p>
        </div>
        <button aria-label="Dismiss notification" onClick={() => setVisible(null)} className="rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
        </div>
        <div className="notification-timer h-0.5 bg-primary" />
      </div>
    </div>
  );
}
