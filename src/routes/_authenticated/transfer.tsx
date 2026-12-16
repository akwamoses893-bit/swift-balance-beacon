import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { transferFunds } from "@/lib/app.functions";
import { useSession } from "@/lib/session";
import { money } from "@/lib/format";
import { QrScannerModal } from "@/components/Qr";
import { Loader2, Send, ScanLine } from "lucide-react";

export const Route = createFileRoute("/_authenticated/transfer")({
  head: () => ({
    meta: [
      { title: "Send money — Swift Flow" },
      { name: "description", content: "Transfer money instantly to another Swift Flow member by email." },
      { property: "og:title", content: "Send money — Swift Flow" },
      { property: "og:description", content: "Instant member-to-member transfers on Swift Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TransferPage,
});

const field =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

function TransferPage() {
  const { profile, refresh } = useSession();
  const send = useServerFn(transferFunds);
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const scannedEmail = sessionStorage.getItem("sf-transfer-recipient");
    if (!scannedEmail) return;
    setEmail(scannedEmail);
    sessionStorage.removeItem("sf-transfer-recipient");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await send({ data: { email, amount: Number(amount), note, pin } });
      setMsg(`${money(Number(amount))} sent to ${res.name || email}.`);
      setEmail("");
      setAmount("");
      setNote("");
      setPin("");
      await refresh();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Send money</h1>
        <p className="text-sm text-muted-foreground">
          Available balance {money(profile?.balance ?? 0)}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex gap-2">
          <input
            className={`${field} min-w-0 flex-1`}
            type="email"
            placeholder="Recipient email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setScanOpen(true)}
            aria-label="Scan recipient QR code"
            className="flex shrink-0 items-center justify-center rounded-xl border border-border px-3 text-muted-foreground transition hover:border-primary hover:text-primary"
          >
            <ScanLine className="h-5 w-5" />
          </button>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">
          Standing next to them? Scan their Swift Flow receive code to fill the email automatically.
        </p>
        <input
          className={field}
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Amount (USD)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
        <input
          className={field}
          placeholder="Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <input
          className={`${field} text-center font-mono text-xl tracking-[0.5em]`}
          inputMode="numeric"
          type="password"
          autoComplete="off"
          maxLength={4}
          placeholder="••••"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          aria-label="Security PIN"
          required
        />
        <p className="-mt-2 text-xs text-muted-foreground">Enter your 4-digit security PIN to authorize this transfer.</p>
        {err ? <p className="text-sm text-destructive">{err}</p> : null}
        {msg ? <p className="text-sm text-primary">{msg}</p> : null}
        <button
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
          transfer
        </button>
      </form>

      <QrScannerModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onResult={(found) => {
          setEmail(found);
          setScanOpen(false);
        }}
        title="Scan recipient QR code"
      />
    </div>
  );
}
