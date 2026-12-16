import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { ScanLine, X } from "lucide-react";

const QR_PREFIX = "swiftflow:";

/** Value encoded in a member's receive QR code. */
export function memberQrPayload(email: string) {
  return QR_PREFIX + email.toLowerCase();
}

/** Reads a scanned QR payload and returns the member email, or null. */
export function parseQrPayload(raw: string): string | null {
  const v = raw.trim();
  const email = v.toLowerCase().startsWith(QR_PREFIX) ? v.slice(QR_PREFIX.length) : v;
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null;
}

export function QrCodeBox({ value, size = 200 }: { value: string; size?: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1 })
      .then((u) => {
        if (alive) setUrl(u);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [value, size]);
  if (!url) return <div style={{ width: size, height: size }} className="animate-pulse rounded-xl bg-muted" />;
  return (
    <img
      src={url}
      alt="Swift Flow receive QR code"
      width={size}
      height={size}
      className="rounded-xl bg-white p-2 shadow-lg"
    />
  );
}

/** Camera scanner that reads a member's receive QR code. */
export function QrScannerModal({
  open,
  onClose,
  onResult,
  title = "Scan member QR code",
}: {
  open: boolean;
  onClose: () => void;
  onResult: (email: string) => void;
  title?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    let stream: MediaStream | null = null;
    let raf = 0;
    let cancelled = false;

    const stop = () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      setLive(false);
    };

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera api");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setLive(true);
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        const tick = () => {
          if (cancelled) return;
          if (video.readyState >= 2 && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0);
            const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const found = jsQR(frame.data, frame.width, frame.height);
            if (found?.data) {
              const email = parseQrPayload(found.data);
              if (email) {
                stop();
                onResult(email);
                return;
              }
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        setError("Camera unavailable. Allow camera access in your browser, or type the email instead.");
      }
    };
    void start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <ScanLine className="h-4 w-4 text-primary" /> {title}
          </p>
          <button onClick={onClose} aria-label="Close scanner" className="text-muted-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="relative aspect-square overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          {!live && !error ? (
            <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              Starting camera…
            </p>
          ) : null}
          {live ? (
            <div className="pointer-events-none absolute inset-8 rounded-xl border-2 border-primary/70" />
          ) : null}
        </div>
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Point the camera at the other member's receive code.
        </p>
        <button onClick={onClose} className="mt-4 w-full rounded-xl border border-border py-2.5 text-sm font-semibold">
          Cancel
        </button>
      </div>
    </div>,
    document.body,
  );
}
