import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Zap, Globe } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Swift Flow — Instant Global Payouts" },
      {
        name: "description",
        content:
          "Swift Flow is a digital payment platform for instant transfers, withdrawals to bank, PayPal, Cash App, Chime, Venmo, Zelle and Apple Pay.",
      },
      { property: "og:title", content: "Swift Flow — Instant Global Payouts" },
      {
        property: "og:description",
        content: "Send, receive and withdraw money instantly with Swift Flow.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between px-6 py-5">
        <span className="text-lg font-bold tracking-tight">
          Swift<span className="text-primary">Flow</span>
        </span>
        <Link
          to="/auth"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Sign in
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-24 pt-16 text-center">
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
          Money that moves at the speed of <span className="text-primary">Swift Flow</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-muted-foreground">
          Hold a balance, transfer to other members instantly, track live crypto markets and cash
          out to your bank, PayPal, Cash App, Chime, Venmo, Zelle or Apple Pay.
        </p>
        <Link
          to="/auth"
          className="mt-8 inline-flex rounded-xl bg-primary px-8 py-3 font-semibold text-primary-foreground"
        >
          Get started
        </Link>

        <div className="mt-16 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Zap, title: "Instant payouts", text: "Withdrawals processed in minutes." },
            { icon: ShieldCheck, title: "Secure by default", text: "PIN lock and encrypted access." },
            { icon: Globe, title: "Worldwide banks", text: "Cash out almost anywhere on earth." },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card p-6 text-left">
              <f.icon className="h-6 w-6 text-primary" />
              <h2 className="mt-3 font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
