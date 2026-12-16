import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowUpRight } from "lucide-react";
import { noticeAt } from "@/lib/notifications";
import { money } from "@/lib/format";
import { useSession } from "@/lib/session";

export function LiveActivity() {
  const { profile } = useSession();
  const [index, setIndex] = useState(profile?.notif_index ?? 0);

  useEffect(() => {
    setIndex(profile?.notif_index ?? 0);
  }, [profile?.id, profile?.notif_index]);

  const notices = useMemo(
    () => Array.from({ length: 4 }, (_, offset) => noticeAt(Math.max(0, index - offset))),
    [index],
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-lg shadow-primary/5">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-50" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
          </span>
          <Activity className="h-4 w-4 text-primary" /> Live activity
        </div>
        <span className="text-xs text-muted-foreground">1,000+ payouts</span>
      </div>
      <ul className="divide-y divide-border">
        {notices.map((notice, offset) => (
          <li key={`${index}-${offset}`} className="activity-row flex items-center gap-3 px-4 py-3">
            <span className="rounded-full bg-primary/15 p-2 text-primary">
              <ArrowUpRight className="h-4 w-4" />
            </span>
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-semibold">{notice.name}</span>{" "}
              <span className="text-muted-foreground">withdrew via {notice.method}</span>
            </p>
            <span className="whitespace-nowrap text-sm font-semibold text-primary">
              {money(notice.amount, 0)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}