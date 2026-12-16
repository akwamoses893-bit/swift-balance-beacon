import { X, BadgeCheck } from "lucide-react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { money, fullDate } from "@/lib/format";

export type ReceiptData = {
  txId: string;
  createdAt: string;
  amount: number;
  method: string | null;
  status: string;
  note: string | null;
  toName: string;
  toEmail: string;
  newBalance?: number;
  title?: string;
  processingFee?: number;
  totalDeducted?: number;
  amountToReceive?: number;
  supportLink?: boolean;
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-dashed border-border py-3 last:border-b-0">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{children}</span>
    </div>
  );
}

export function ReceiptModal({ receipt, onClose }: { receipt: ReceiptData; onClose: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm animate-fade-in overflow-hidden rounded-2xl border border-border bg-card shadow-glow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-brand-gradient p-5 text-primary-foreground">
          <button
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-black/20 p-1.5"
            aria-label="Close receipt"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-sm font-bold">SF</span>
            <div>
              <p className="text-sm font-bold tracking-tight">Swift Flow</p>
              <p className="text-[11px] opacity-80">{receipt.title ?? "Payment receipt"}</p>
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight">{money(receipt.amount)}</p>
        </div>

        <div className="p-5">
          <Row label="Reference">
            <span className="font-mono text-xs">
              {receipt.txId.replace(/-/g, "").slice(0, 8).toUpperCase()}–
              {receipt.txId.replace(/-/g, "").slice(8, 12).toUpperCase()}
            </span>
          </Row>
          <Row label="Date">{fullDate(receipt.createdAt)}</Row>
          <Row label={receipt.supportLink ? "Withdrawal destination" : "Credited to"}>
            <span className="block">{receipt.toName}</span>
            {receipt.toEmail ? <span className="block text-xs text-muted-foreground">{receipt.toEmail}</span> : null}
          </Row>
          <Row label="Method">{receipt.method ?? "—"}</Row>
          {receipt.processingFee != null ? <Row label="Processing fee (3%)">{money(receipt.processingFee)}</Row> : null}
          {receipt.totalDeducted != null ? <Row label="Total deducted">{money(receipt.totalDeducted)}</Row> : null}
          {receipt.amountToReceive != null ? <Row label="Amount requested">{money(receipt.amountToReceive)}</Row> : null}
          <Row label="Status">
            <span className="font-semibold capitalize">{receipt.status.replace(/_/g, " ")}</span>
          </Row>
          {receipt.newBalance != null ? <Row label="New balance">{money(receipt.newBalance)}</Row> : null}
          {receipt.note ? <Row label="Details">{receipt.note}</Row> : null}

          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-primary/10 py-3 text-sm font-semibold text-primary">
            {receipt.status === "pending" ? <span aria-hidden="true">◷</span> : <BadgeCheck className="h-4 w-4" />}
            {receipt.status === "pending" ? "Withdrawal pending review" : "Funds confirmed"}
          </div>
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            {receipt.supportLink
              ? "The 3% processing fee is included in the total deducted. No separate payment through support is needed. Keep this receipt for your records."
              : "Keep this receipt for your records. It also stays saved in transaction history."}
          </p>
          {receipt.supportLink ? (
            <Link
              to="/support"
              onClick={() => {
                sessionStorage.setItem(
                  "sf-support-prefill",
                  `Hello Swift Flow support, I have a question about my ${receipt.status} withdrawal.`,
                );
                onClose();
              }}
              className="mt-3 block text-center text-sm font-semibold text-primary underline"
            >
              Ask customer care about this withdrawal
            </Link>
          ) : null}
          <button
            onClick={onClose}
            className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
