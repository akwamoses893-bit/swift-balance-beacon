import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useSession } from "@/lib/session";
import { Lock, ShieldCheck, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy & security — Swift Flow" },
      { name: "description", content: "Add a 4-digit PIN and learn how Swift Flow protects your account." },
      { property: "og:title", content: "Privacy & security — Swift Flow" },
      { property: "og:description", content: "Extra protection for your Swift Flow balance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrivacyPage,
});

const field =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

function PrivacyPage() {
  const { profile, update } = useSession();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    if (pin.length !== 4) return setErr("Your PIN must be exactly 4 digits");
    if (pin !== confirm) return setErr("The two PINs do not match");
    await update({ pin });
    setPin("");
    setConfirm("");
    setMsg("Your PIN is now active.");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Privacy & security</h1>
        <p className="text-sm text-muted-foreground">
          Your password already protects your account. Adding a PIN gives you a second lock, so
          nobody who picks up your unlocked phone can move your money.
        </p>
      </div>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-primary" />
          <p className="text-sm text-muted-foreground">
            Choose 4 digits you will remember but that are not your birthday. You will be asked for
            them when you sign in on a new device and before sensitive changes.
          </p>
        </div>

        <form onSubmit={save} className="space-y-3">
          <input
            className={`${field} text-center text-xl tracking-[0.5em]`}
            inputMode="numeric"
            maxLength={4}
            placeholder="••••"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          />
          <input
            className={`${field} text-center text-xl tracking-[0.5em]`}
            inputMode="numeric"
            maxLength={4}
            placeholder="Confirm PIN"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ""))}
          />
          {err ? <p className="text-sm text-destructive">{err}</p> : null}
          {msg ? <p className="text-sm text-primary">{msg}</p> : null}
          <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground">
            <Lock className="h-4 w-4" /> {profile?.pin ? "Update PIN" : "Set PIN"}
          </button>
        </form>

        {profile?.pin ? (
          <button
            onClick={() => void update({ pin: null })}
            className="flex items-center gap-2 text-sm text-destructive"
          >
            <Trash2 className="h-4 w-4" /> Remove PIN
          </button>
        ) : null}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        <h2 className="mb-2 text-sm font-semibold text-foreground">How we protect you</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Every session is encrypted end to end.</li>
          <li>Only you can see your balance and payout details.</li>
          <li>We never ask for your password or PIN in chat or email.</li>
          <li>Withdrawal details are stored privately with your transaction record.</li>
        </ul>
      </section>
    </div>
  );
}
