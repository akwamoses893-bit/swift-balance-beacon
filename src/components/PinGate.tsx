import { useEffect, useState } from "react";
import { ShieldCheck, Loader2, Lock } from "lucide-react";
import { useSession } from "@/lib/session";

/**
 * 4-digit security PIN gate. New members create their PIN right after sign-up,
 * returning members enter it after signing in. Transfers and withdrawals also
 * require the PIN, which the server verifies.
 */
export function PinGate() {
  const { profile, loading, update } = useSession();
  const [verified, setVerified] = useState(true);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile?.id) return;
    let ok = false;
    try {
      ok = sessionStorage.getItem("sf-pin-ok") === profile.id;
    } catch {
      ok = false;
    }
    setVerified(ok);
  }, [profile?.id]);

  if (loading || !profile || verified) return null;
  const creating = !profile.pin;

  function finish() {
    try {
      sessionStorage.setItem("sf-pin-ok", profile!.id);
    } catch {
      /* ignore */
    }
    setVerified(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pin.length !== 4 || /\D/.test(pin)) {
      setError("Enter exactly 4 digits");
      return;
    }
    if (creating) {
      if (confirmPin.length !== 4) {
        setError("Confirm your PIN by entering it twice");
        return;
      }
      if (confirmPin !== pin) {
        setError("The two PINs do not match");
        setPin("");
        setConfirmPin("");
        return;
      }
      setBusy(true);
      await update({ pin });
      setBusy(false);
      finish();
      return;
    }
    if (pin !== profile!.pin) {
      setError("Incorrect PIN. Try again.");
      setPin("");
      return;
    }
    finish();
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/95 p-4 backdrop-blur">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-border bg-card p-7 text-center shadow-glow">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          {creating ? <Lock className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
        </span>
        <h2 className="mt-4 text-lg font-bold">
          {creating ? "Create your security PIN" : "Enter your security PIN"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {creating
            ? "Choose a 4-digit PIN. You'll use it to sign in, send money and withdraw."
            : "Enter your 4-digit PIN to continue."}
        </p>

        <div className="mt-6 flex justify-center gap-3" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rounded-full ${i < pin.length ? "bg-primary" : "bg-muted-foreground/30"}`}
            />
          ))}
        </div>
        <input
          autoFocus
          className="sr-only"
          inputMode="numeric"
          autoComplete={creating ? "new-password" : "current-password"}
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          aria-label="Security PIN"
        />
        <input
          className="mt-5 w-full rounded-xl border border-border bg-background px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] outline-none focus:border-primary"
          inputMode="numeric"
          type="password"
          autoComplete={creating ? "new-password" : "current-password"}
          maxLength={4}
          placeholder="••••"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          aria-hidden="true"
          tabIndex={-1}
        />
        {creating ? (
          <input
            className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] outline-none focus:border-primary"
            inputMode="numeric"
            type="password"
            autoComplete="new-password"
            maxLength={4}
            placeholder="Confirm PIN"
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          />
        ) : null}

        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}

        <button
          disabled={busy || pin.length !== 4}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {creating ? "Create PIN" : "Unlock"}
        </button>
        <p className="mt-4 text-xs text-muted-foreground">
          Never share your PIN. Swift Flow staff will never ask for it.
        </p>
      </form>
    </div>
  );
}
