import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import {
  ensureAdminAccount,
  createMemberAccount,
  ADMIN_EMAIL,
} from "@/lib/app.functions";
import { Loader2 } from "lucide-react";
import logo from "@/assets/swift-fund-flow-logo.webp";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Swift Flow" },
      { name: "description", content: "Sign in to Swift Flow or create your account instantly." },
      { property: "og:title", content: "Sign in — Swift Flow" },
      { property: "og:description", content: "Access your Swift Flow balance, transfers and withdrawals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"in" | "up">("in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  const ensureAdmin = useServerFn(ensureAdminAccount);
  const createMember = useServerFn(createMemberAccount);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (email.trim().toLowerCase() === ADMIN_EMAIL) {
        await ensureAdmin({ data: { email: email.trim(), password } });
      }
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (err) throw new Error("Incorrect email or password");
      await navigate({ to: "/dashboard" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createMember({
        data: { fullName: fullName.trim(), email: email.trim().toLowerCase(), password },
      });
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (err) throw new Error("Account created. Please sign in.");
      await navigate({ to: "/dashboard" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const field =
    "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <img
            src={logo}
            alt="Swift Flow logo"
            className="mx-auto h-28 w-28 animate-fade-in drop-shadow-[0_0_25px_rgba(59,130,246,0.35)]"
          />
          <h1 className="mt-3 text-2xl font-bold">
            Swift<span className="text-primary">Flow</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Your money, moving instantly.</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-lg">
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-muted p-1 text-sm font-medium">
            {(["in", "up"] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setError("");
                }}
                className={`rounded-lg py-2 transition ${
                  tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {t === "in" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          {error ? (
            <p className="mb-4 rounded-lg bg-destructive/15 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {tab === "in" ? (
            <form onSubmit={signIn} className="space-y-4">
              <input
                className={field}
                type="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className={field}
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Sign in
              </button>
            </form>
          ) : (
            <form onSubmit={createAccount} className="space-y-4">
              <input
                className={field}
                placeholder="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <input
                className={field}
                type="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className={field}
                type="password"
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create account
              </button>
              <p className="text-center text-xs text-muted-foreground">
                Your account is created instantly. New accounts start with $0 until the admin funds you.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
