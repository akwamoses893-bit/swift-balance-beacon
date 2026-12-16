import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { requestWithdrawal, requestWithdrawalCode, getWithdrawalCodeStatus } from "@/lib/app.functions";
import { ReceiptModal, type ReceiptData } from "@/components/Receipt";
import { useSession } from "@/lib/session";
import { supabase } from "@/integrations/supabase/client";
import { money, timeAgo } from "@/lib/format";
import { calculateWithdrawalFee } from "@/lib/withdrawal-fee";
import { WORLD_BANKS } from "@/lib/data/banks";
import { AlertCircle, ArrowLeft, Banknote, CheckCircle2, Clock, KeyRound, Loader2, ShieldCheck } from "lucide-react";

const DRAFT_KEY = "sf-withdraw-draft";
const STEP_TITLES = ["Payout details", "Security PIN", "Admin code", "Fee review", "Confirm"];
const formatCode = (code: string) => (code.match(/.{1,4}/g) ?? []).join("-");

export const Route = createFileRoute("/_authenticated/withdraw")({
  head: () => ({
    meta: [
      { title: "Withdraw funds — Swift Flow" },
      { name: "description", content: "Request a withdrawal, review the processing fee, and track approval." },
      { property: "og:title", content: "Withdraw funds — Swift Flow" },
      { property: "og:description", content: "Prepare a payout request and track its review status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WithdrawPage,
});

const METHODS = [
  { id: "Bank Transfer", label: "Bank transfer" },
  { id: "Chime", label: "Chime" },
  { id: "PayPal", label: "PayPal" },
  { id: "Cash App", label: "Cash App" },
  { id: "Venmo", label: "Venmo" },
  { id: "Apple Pay", label: "Apple Pay" },
  { id: "Zelle", label: "Zelle" },
  { id: "Crypto", label: "Crypto withdrawal" },
] as const;

const CRYPTO: Record<string, string[]> = {
  "Bitcoin (BTC)": ["Bitcoin (BTC)", "Lightning Network", "BNB Smart Chain (BEP20)"],
  "Ethereum (ETH)": ["Ethereum (ERC20)", "Arbitrum One", "Optimism", "Base", "BNB Smart Chain (BEP20)", "zkSync Era", "Linea"],
  "XRP (XRP)": ["XRP Ledger", "BNB Smart Chain (BEP20)"],
  "BNB (BNB)": ["BNB Smart Chain (BEP20)", "BNB Beacon Chain (BEP2)", "opBNB"],
  "Solana (SOL)": ["Solana", "BNB Smart Chain (BEP20)"],
  "Dogecoin (DOGE)": ["Dogecoin", "BNB Smart Chain (BEP20)"],
  "Shiba Inu (SHIB)": ["Ethereum (ERC20)", "BNB Smart Chain (BEP20)"],
  "Tether (USDT)": ["Tron (TRC20)", "Ethereum (ERC20)", "BNB Smart Chain (BEP20)", "Solana", "Polygon", "Arbitrum One", "Optimism", "Avalanche C-Chain", "TON"],
};

const field = "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

type Payout = {
  id: string;
  amount: number;
  status: string;
  method: string | null;
  details: unknown;
  admin_note: string | null;
  created_at: string;
};

function detailValue(details: unknown, key: string): string {
  if (!details || typeof details !== "object" || Array.isArray(details)) return "";
  const value = (details as Record<string, unknown>)[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function detailNumber(details: unknown, key: string): number | undefined {
  const value = Number(detailValue(details, key));
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

function payoutDestination(method: string | null, details: unknown) {
  if (method === "Bank Transfer") {
    const bank = detailValue(details, "bank") || detailValue(details, "bank_custom");
    return [bank, detailValue(details, "account") ? `Account ${detailValue(details, "account")}` : ""]
      .filter(Boolean)
      .join(" · ");
  }
  if (method === "Crypto") {
    return [detailValue(details, "coin"), detailValue(details, "network"), detailValue(details, "address")]
      .filter(Boolean)
      .join(" · ");
  }
  const methodKey: Record<string, string> = {
    Chime: "chime",
    PayPal: "paypal",
    "Cash App": "cashapp",
    Venmo: "venmo",
    "Apple Pay": "applepay",
    Zelle: "zelle",
  };
  return (method && detailValue(details, methodKey[method] ?? "")) || "Payout details saved";
}

function WithdrawPage() {
  const { profile, refresh } = useSession();
  const withdraw = useServerFn(requestWithdrawal);
  const askCode = useServerFn(requestWithdrawalCode);
  const codeStatus = useServerFn(getWithdrawalCodeStatus);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<string>("Bank Transfer");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [bankQuery, setBankQuery] = useState("");
  const [bankOpen, setBankOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [codePending, setCodePending] = useState(false);
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [step, setStep] = useState(1);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null") as {
        amount?: string;
        method?: string;
        details?: Record<string, string>;
        bankQuery?: string;
      } | null;
      if (saved) {
        setAmount(saved.amount ?? "");
        setMethod(saved.method ?? "Bank Transfer");
        setDetails(saved.details ?? {});
        setBankQuery(saved.bankQuery ?? "");
      }
    } catch {
      localStorage.removeItem(DRAFT_KEY);
    }
    setDraftLoaded(true);
    let hasDraft = false;
    try {
      hasDraft = Number((JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}") as { amount?: string }).amount) > 0;
    } catch {
      hasDraft = false;
    }
    void codeStatus()
      .then((result) => {
        setCodePending(result.pending);
        if (result.pending && hasDraft) setStep(2);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ amount, method, details, bankQuery }));
  }, [draftLoaded, amount, method, details, bankQuery]);

  const balance = profile?.balance ?? 0;
  const setDetail = (key: string, value: string) => setDetails((current) => ({ ...current, [key]: value }));
  const value = (key: string) => details[key] ?? "";
  const bankMatches = useMemo(() => {
    const query = bankQuery.trim().toLowerCase();
    if (!query) return WORLD_BANKS.slice(0, 8);
    return WORLD_BANKS.filter((bank) => bank.toLowerCase().includes(query)).slice(0, 8);
  }, [bankQuery]);
  const feeSummary = calculateWithdrawalFee(Number(amount) || 0);
  const destination = () => payoutDestination(method, details) || method;

  const loadPayouts = async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from("transactions")
      .select("id, amount, status, method, details, admin_note, created_at")
      .eq("user_id", profile.id)
      .eq("kind", "withdrawal")
      .order("created_at", { ascending: false })
      .limit(25);
    setPayouts((data ?? []).map((transaction) => ({ ...transaction, amount: Number(transaction.amount) })) as Payout[]);
  };

  useEffect(() => {
    if (!profile?.id) return;
    void loadPayouts();
    const channel = supabase
      .channel(`wd-${profile.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions", filter: `user_id=eq.${profile.id}` },
        () => void loadPayouts(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  function validateDetails() {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return "Enter a valid withdrawal amount.";
    if (numericAmount + feeSummary.fee > balance) {
      return `Insufficient balance for the withdrawal and 3% processing fee. You have ${money(balance)} available.`;
    }
    if (method === "Bank Transfer" && !value("bank") && !value("bank_custom").trim()) {
      return "Search and select your bank, or type your bank name below.";
    }
    if (method === "Bank Transfer" && !value("account").trim()) return "Enter your bank account number.";
    if (method === "Crypto" && (!value("coin") || !value("network") || !value("address").trim())) {
      return "Choose a cryptocurrency and network, then enter your wallet address.";
    }
    const requiredByMethod: Record<string, string> = {
      Chime: "chime",
      PayPal: "paypal",
      "Cash App": "cashapp",
      Venmo: "venmo",
      "Apple Pay": "applepay",
      Zelle: "zelle",
    };
    const requiredKey = requiredByMethod[method];
    if (requiredKey && !value(requiredKey).trim()) return `Enter your ${method} payout details.`;
    return "";
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMsg("");
    setErr("");

    if (step === 1) {
      const validationMessage = validateDetails();
      if (validationMessage) {
        setErr(validationMessage);
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (pin.length !== 4) {
        setErr("Enter your 4-digit security PIN.");
        return;
      }
      setBusy(true);
      try {
        if (!codePending) {
          await askCode();
          setCodePending(true);
        }
        setStep(3);
      } catch (requestError) {
        setErr((requestError as Error).message);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (step === 3) {
      if (code.replace(/\D/g, "").length !== 12) {
        setErr("Enter the 12-digit authorization code from the administrator.");
        return;
      }
      setStep(4);
      return;
    }

    if (step === 4) {
      setStep(5);
      return;
    }

    if (pin.length !== 4 || code.replace(/\D/g, "").length !== 12) {
      setErr("Re-enter the PIN and authorization code before submitting.");
      setStep(pin.length !== 4 ? 2 : 3);
      return;
    }

    setBusy(true);
    try {
      const result = await withdraw({ data: { amount: Number(amount), method, details, code, pin } });
      setReceipt({
        txId: result.txId,
        createdAt: result.createdAt,
        amount: Number(amount),
        method,
        status: "pending",
        note: "Your withdrawal request has been submitted and is waiting for administrator review.",
        toName: destination(),
        toEmail: "",
        title: "Withdrawal request receipt",
        processingFee: result.fee,
        totalDeducted: result.totalDeducted,
        amountToReceive: Number(amount),
        supportLink: true,
      });
      setMsg("Your withdrawal is pending administrator review. The receipt includes the 3% processing fee.");
      setAmount("");
      setDetails({});
      setBankQuery("");
      setCode("");
      setPin("");
      setCodePending(false);
      setStep(1);
      localStorage.removeItem(DRAFT_KEY);
      await refresh();
      await loadPayouts();
    } catch (requestError) {
      const message = (requestError as Error).message;
      setErr(message);
      if (/code|authorization/i.test(message)) setStep(3);
      else if (/pin/i.test(message)) setStep(2);
    } finally {
      setBusy(false);
    }
  }

  function openSupport(prefill: string) {
    sessionStorage.setItem("sf-support-prefill", prefill);
  }

  function showReceipt(payout: Payout) {
    const fee = detailNumber(payout.details, "processing_fee") ?? calculateWithdrawalFee(payout.amount).fee;
    const total = detailNumber(payout.details, "total_deducted") ?? payout.amount + fee;
    setReceipt({
      txId: payout.id,
      createdAt: payout.created_at,
      amount: payout.amount,
      method: payout.method,
      status: payout.status,
      note: payout.admin_note ?? "Your request is recorded in withdrawal history.",
      toName: payoutDestination(payout.method, payout.details),
      toEmail: "",
      title: "Withdrawal receipt",
      processingFee: fee,
      totalDeducted: total,
      amountToReceive: payout.amount,
      supportLink: true,
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-brand-gradient p-6 text-primary-foreground shadow-xl">
        <p className="text-sm opacity-80">Available balance</p>
        <p className="mt-1 text-3xl font-bold">{money(balance)}</p>
      </section>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-border bg-card p-5">
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h1 className="text-lg font-bold">Withdraw funds</h1>
            <span className="text-xs font-medium text-muted-foreground">Step {step} of 5</span>
          </div>
          <ol className="grid grid-cols-5 gap-1" aria-label="Withdrawal steps">
            {STEP_TITLES.map((title, index) => {
              const stepNumber = index + 1;
              return (
                <li key={title} aria-current={step === stepNumber ? "step" : undefined} className="min-w-0 text-center">
                  <span className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${step >= stepNumber ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                    {stepNumber}
                  </span>
                  <span className="mt-1 block truncate text-[9px] leading-tight text-muted-foreground sm:text-[11px]">{title}</span>
                </li>
              );
            })}
          </ol>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs text-muted-foreground">Amount to withdraw</label>
              <input className={field} type="number" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} required />
              {Number(amount) > 0 ? (
                <p className="mt-2 rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground">
                  3% processing fee: <span className="font-semibold text-primary">{money(feeSummary.fee)}</span> · Total deducted: <span className="font-semibold">{money(feeSummary.totalDeducted)}</span>
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-muted-foreground">Withdrawal method</label>
              <select className={field} value={method} onChange={(event) => { setMethod(event.target.value); setDetails({}); setBankQuery(""); }}>
                {METHODS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>

            {method === "Bank Transfer" ? (
              <>
                <div className="relative">
                  <input className={field} placeholder="Select bank worldwide — start typing to search" value={bankQuery} onFocus={() => setBankOpen(true)} onChange={(event) => { setBankQuery(event.target.value); setBankOpen(true); setDetail("bank", ""); }} />
                  {bankOpen && bankMatches.length > 0 ? (
                    <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-border bg-card shadow-xl">
                      {bankMatches.map((bank) => (
                        <li key={bank}>
                          <button type="button" onClick={() => { setDetail("bank", bank); setBankQuery(bank); setBankOpen(false); }} className="w-full px-4 py-2.5 text-left text-sm hover:bg-muted">{bank}</button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {value("bank") ? <p className="mt-1.5 text-xs text-primary">Selected: {value("bank")}</p> : null}
                </div>
                <input className={field} placeholder="Bank not listed? Type your bank name here" value={value("bank_custom")} onChange={(event) => setDetail("bank_custom", event.target.value)} />
                <input className={field} placeholder="Account number (e.g. 0123456789)" value={value("account")} onChange={(event) => setDetail("account", event.target.value)} required />
                <input className={field} placeholder="Routing number (optional, e.g. 021000021)" value={value("routing")} onChange={(event) => setDetail("routing", event.target.value)} />
              </>
            ) : null}

            {method === "Chime" ? <input className={field} placeholder="Chime username or phone (e.g. $johnsmith or 555-014-2233)" value={value("chime")} onChange={(event) => setDetail("chime", event.target.value)} required /> : null}
            {method === "PayPal" ? <input className={field} placeholder="PayPal username (e.g. @johnsmith)" value={value("paypal")} onChange={(event) => setDetail("paypal", event.target.value)} required /> : null}
            {method === "Cash App" ? <input className={field} placeholder="Cash App tag (e.g. $johnsmith)" value={value("cashapp")} onChange={(event) => setDetail("cashapp", event.target.value)} required /> : null}
            {method === "Venmo" ? <input className={field} placeholder="Venmo username or phone (e.g. @john-smith or 555-014-2233)" value={value("venmo")} onChange={(event) => setDetail("venmo", event.target.value)} required /> : null}
            {method === "Apple Pay" ? <input className={field} placeholder="Apple Pay phone number (e.g. +1 555 014 2233)" value={value("applepay")} onChange={(event) => setDetail("applepay", event.target.value)} required /> : null}
            {method === "Zelle" ? <input className={field} placeholder="Zelle email or phone (e.g. john@email.com or 555-014-2233)" value={value("zelle")} onChange={(event) => setDetail("zelle", event.target.value)} required /> : null}

            {method === "Crypto" ? (
              <>
                <select className={field} value={value("coin")} onChange={(event) => setDetails({ coin: event.target.value, network: "", address: value("address") })} required>
                  <option value="">Select cryptocurrency</option>
                  {Object.keys(CRYPTO).map((coin) => <option key={coin} value={coin}>{coin}</option>)}
                </select>
                <select className={field} value={value("network")} onChange={(event) => setDetail("network", event.target.value)} disabled={!value("coin")} required>
                  <option value="">{value("coin") ? "Select network" : "Choose a cryptocurrency first"}</option>
                  {(CRYPTO[value("coin")] ?? []).map((network) => <option key={network} value={network}>{network}</option>)}
                </select>
                <input className={field} placeholder="Wallet address (e.g. bc1q... / 0x... / T...)" value={value("address")} onChange={(event) => setDetail("address", event.target.value)} required />
                <p className="text-xs text-muted-foreground">Make sure the network matches your wallet, or funds may be lost.</p>
              </>
            ) : null}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground"><ShieldCheck className="h-4 w-4" /> Security PIN</p>
              <p className="mt-1 text-sm">Enter the 4-digit PIN you created for your account.</p>
            </div>
            <input className={`${field} text-center font-mono text-xl tracking-[0.5em]`} inputMode="numeric" type="password" autoComplete="off" maxLength={4} placeholder="••••" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} aria-label="Security PIN" />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground"><KeyRound className="h-4 w-4" /> Administrator authorization</p>
              <p className="mt-1 text-sm">An authorization code request has been sent to the administrator. Contact customer care to receive it.</p>
            </div>
            <label className="block text-sm font-semibold" htmlFor="withdrawal-code">12-digit authorization code</label>
            <input id="withdrawal-code" className={`${field} text-center font-mono text-lg tracking-widest`} inputMode="numeric" placeholder="XXXX-XXXX-XXXX" value={formatCode(code)} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 12))} />
            <p className="text-sm text-muted-foreground">
              Need your activation code?{" "}
              <Link to="/support" onClick={() => openSupport("Hello Swift Flow customer care, please help me obtain the authorization code for my withdrawal request.")} className="font-semibold text-primary underline">Message customer care</Link>
            </p>
            <button type="button" disabled={busy} onClick={() => { setBusy(true); void askCode().then(() => { setCode(""); setMsg("A new authorization code request was sent to the administrator."); }).catch((requestError) => setErr((requestError as Error).message)).finally(() => setBusy(false)); }} className="text-sm font-semibold text-primary underline disabled:opacity-60">Request a new code</button>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground"><Banknote className="h-4 w-4" /> Processing fee review</p>
              <p className="mt-1 text-sm">The 3% processing fee is deducted with the withdrawal request. No separate payment through customer care is needed.</p>
            </div>
            <dl className="space-y-3 rounded-xl border border-border p-4 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Withdrawal amount</dt><dd className="font-medium">{money(Number(amount) || 0)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Processing fee (3%)</dt><dd className="font-semibold text-primary">{money(feeSummary.fee)}</dd></div>
              <div className="flex justify-between gap-3 border-t border-border pt-3"><dt className="text-muted-foreground">Total deducted</dt><dd className="font-bold">{money(feeSummary.totalDeducted)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Amount requested</dt><dd className="font-bold text-primary">{money(Number(amount) || 0)}</dd></div>
            </dl>
            <p className="text-sm text-muted-foreground">Questions about the fee?{" "}<Link to="/support" onClick={() => openSupport("Hello Swift Flow customer care, I have a question about the 3% processing fee shown for my withdrawal.")} className="font-semibold text-primary underline">Message customer care</Link></p>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> Confirm withdrawal</p>
              <p className="mt-1 text-sm">Submitting creates a pending request. The administrator must review and approve it before it is marked successful.</p>
            </div>
            <dl className="space-y-3 rounded-xl border border-border p-4 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Method</dt><dd className="font-medium">{method}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Destination</dt><dd className="max-w-[65%] break-all text-right font-medium">{destination()}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Processing fee (3%)</dt><dd className="font-medium text-primary">{money(feeSummary.fee)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Total deducted</dt><dd className="font-bold">{money(feeSummary.totalDeducted)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Amount requested</dt><dd className="font-bold text-primary">{money(Number(amount) || 0)}</dd></div>
            </dl>
          </div>
        ) : null}

        {err ? <p className="flex items-start gap-2 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{err}</p> : null}
        {msg ? <p className="text-sm text-primary">{msg}</p> : null}

        <div className="flex gap-3">
          {step > 1 ? (
            <button type="button" onClick={() => { setErr(""); setMsg(""); setStep(step - 1); }} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border py-3 font-semibold">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          ) : null}
          <button type="submit" disabled={busy || (step === 2 && pin.length !== 4) || (step === 3 && code.length !== 12)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : step === 5 ? <Banknote className="h-4 w-4" /> : null}
            {busy ? "Please wait…" : step === 5 ? "Withdraw" : "Continue"}
          </button>
        </div>
      </form>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Withdrawal history</h2>
        {payouts.length === 0 ? <p className="text-sm text-muted-foreground">No withdrawals yet.</p> : (
          <ul className="space-y-3">
            {payouts.map((payout) => (
              <li key={payout.id}>
                <button type="button" onClick={() => showReceipt(payout)} className="w-full rounded-xl border border-border p-4 text-left transition hover:border-primary hover:bg-muted/30">
                  <span className="flex items-center gap-3">
                    <StatusIcon status={payout.status} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{money(payout.amount)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{payout.method} · {timeAgo(payout.created_at)} · Tap for receipt</span>
                    </span>
                    <span className="rounded-lg bg-muted px-2.5 py-1 text-xs">{statusLabel(payout.status)}</span>
                  </span>
                  {payout.admin_note ? <span className="mt-3 block rounded-lg bg-muted/60 p-3 text-left text-xs"><span className="font-semibold">Note from Swift Flow: </span>{payout.admin_note}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {receipt ? <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} /> : null}
    </div>
  );
}

function statusLabel(status: string) {
  if (status === "action_required") return "Withdrawal action needed";
  if (status === "payment_reported") return "Payment reported";
  if (status === "completed") return "Successful";
  return "Pending";
}

function StatusIcon({ status }: { status: string }) {
  if (status === "completed") return <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />;
  if (status === "action_required") return <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />;
  return <Clock className="h-5 w-5 shrink-0 text-muted-foreground" />;
}