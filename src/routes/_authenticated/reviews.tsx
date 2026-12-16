import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { REVIEWS } from "@/lib/data/reviews";
import { Star } from "lucide-react";

export const Route = createFileRoute("/_authenticated/reviews")({
  head: () => ({
    meta: [
      { title: "Member reviews — Swift Flow" },
      { name: "description", content: "Hundreds of Swift Flow members share their instant payout experiences." },
      { property: "og:title", content: "Member reviews — Swift Flow" },
      { property: "og:description", content: "Read what Swift Flow members say about instant withdrawals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReviewsPage,
});

function ReviewsPage() {
  const [shown, setShown] = useState(30);
  const avg = (REVIEWS.reduce((s, r) => s + r.rating, 0) / REVIEWS.length).toFixed(1);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Reviews</h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-0.5 text-primary">
            {Array.from({ length: 5 }, (_, i) => (
              <Star key={i} className="h-4 w-4 fill-current" />
            ))}
          </span>
          {avg} average from {REVIEWS.length} members
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {REVIEWS.slice(0, shown).map((r, i) => (
          <article key={`${r.name}-${i}`} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{r.name}</p>
              <span className="flex text-primary">
                {Array.from({ length: r.rating }, (_, k) => (
                  <Star key={k} className="h-3.5 w-3.5 fill-current" />
                ))}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{r.text}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              {r.country} · {r.date}
            </p>
          </article>
        ))}
      </div>

      {shown < REVIEWS.length ? (
        <button
          onClick={() => setShown((s) => s + 30)}
          className="w-full rounded-xl border border-border bg-card py-3 text-sm font-semibold"
        >
          Show more reviews
        </button>
      ) : null}
    </div>
  );
}
