'use client';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';

export type Checkout = {
  id: string;
  amount: number;
  qr: string;
  uri: string;
  payee: string;
  vpa: string;
  expires: number;
};

function formatInrParts(amount: number) {
  const fixed = amount.toFixed(2);
  const [whole, paise] = fixed.split('.');
  const formattedWhole = Number(whole).toLocaleString('en-IN');
  return { whole: formattedWhole, paise };
}

export function PaymentQr({
  session,
  onBack,
  backLabel = 'Go back',
  cancelling = false,
}: {
  session: Checkout;
  onBack?: () => void | Promise<void>;
  backLabel?: string;
  cancelling?: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState<'vpa' | 'id' | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function copy(text: string, field: 'vpa' | 'id') {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(field);
      setTimeout(() => setCopied((prev) => (prev === field ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable — silently ignore.
    }
  }

  const left = Math.ceil((session.expires - now) / 1000);
  const minutes = Math.floor(Math.max(0, left) / 60);
  const seconds = String(Math.max(0, left) % 60).padStart(2, '0');
  const lowTime = left <= 120;
  const { whole, paise } = formatInrParts(session.amount);

  if (left <= 0) {
    return (
      <div
        role="alert"
        className="card mt-4 flex flex-col items-center gap-3 p-8 text-center"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <Icon name="alert" size={22} />
        </span>
        <h2 className="text-lg font-bold">Checkout expired</h2>
        <p className="max-w-sm text-sm text-muted">
          If you have already paid, contact support with the invoice ID below. Please do not pay again.
        </p>
        <button
          type="button"
          onClick={() => copy(session.id, 'id')}
          className="mt-1 inline-flex items-center gap-2 rounded-full border border-border bg-bg/60 px-3.5 py-1.5 font-mono text-xs text-muted transition hover:text-fg"
        >
          <span>{session.id}</span>
          <Icon name={copied === 'id' ? 'check' : 'copy'} size={13} />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          disabled={cancelling}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-fg disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="arrow-left" size={16} />
          {cancelling ? 'Cancelling...' : backLabel}
        </button>
      )}
      <div className="card relative overflow-hidden border border-border/80 p-0 shadow-2xl shadow-black/25">
      {/* Subtle top status bar */}
      <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-bg/40 px-5 py-3.5 sm:px-7">
        <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
          </span>
          <span>Waiting for payment</span>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
            lowTime
              ? 'bg-danger/15 text-danger'
              : 'bg-accent/15 text-accent'
          }`}
        >
          <Icon name="clock" size={12} />
          {minutes}:{seconds} left
        </span>
      </div>

      {/* Main body */}
      <div className="flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-7 sm:pt-8">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">
          Scan with any UPI app
        </h2>

        <div className="mt-2.5 flex items-baseline justify-center tabular-nums tracking-tight">
          <span className="mr-1 text-2xl font-semibold text-muted">₹</span>
          <span className="text-4xl font-bold leading-none sm:text-[2.75rem]">{whole}</span>
          <span className="text-2xl font-bold leading-none text-accent sm:text-3xl">.{paise}</span>
        </div>

        <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-muted sm:text-[13px]">
          Pay the <span className="font-medium text-fg">exact amount including paise</span> — it uniquely identifies your checkout.
        </p>

        {/* Framed QR code */}
        <div className="relative mt-6 rounded-2xl bg-white p-3.5 shadow-lg shadow-black/20 ring-1 ring-white/10">
          {/* Corner viewfinder accents */}
          <span className="pointer-events-none absolute -left-1.5 -top-1.5 h-5 w-5 rounded-tl-xl border-l-2 border-t-2 border-accent" />
          <span className="pointer-events-none absolute -right-1.5 -top-1.5 h-5 w-5 rounded-tr-xl border-r-2 border-t-2 border-accent" />
          <span className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-5 w-5 rounded-bl-xl border-b-2 border-l-2 border-accent" />
          <span className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-5 w-5 rounded-br-xl border-b-2 border-r-2 border-accent" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="block h-[216px] w-[216px] rounded-lg sm:h-[228px] sm:w-[228px]"
            width={228}
            height={228}
            src={'data:image/svg+xml;base64,' + session.qr}
            alt="UPI payment QR code"
          />
        </div>

        {/* Payee + copyable UPI ID */}
        <div className="mt-6 flex w-full max-w-sm items-center justify-between gap-3 rounded-xl border border-border/70 bg-bg/50 px-4 py-3 text-left">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-fg">
              {session.payee}
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-muted">
              {session.vpa}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copy(session.vpa, 'vpa')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border/80 bg-surface px-2.5 py-1.5 text-xs font-medium text-fg transition hover:border-accent/60 hover:text-accent"
            aria-label="Copy UPI ID"
          >
            <Icon name={copied === 'vpa' ? 'check' : 'copy'} size={13} />
            {copied === 'vpa' ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Primary CTA */}
        <a
          className="mt-4 inline-flex w-full max-w-sm items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 text-[15px] font-bold text-accent-fg shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 hover:brightness-105"
          href={session.uri}
        >
          Open UPI app
          <Icon name="arrow-right" size={16} />
        </a>

        {/* Reassurance note */}
        <div className="mt-5 flex w-full max-w-sm items-start gap-2 rounded-lg bg-bg/40 px-3.5 py-2.5 text-left text-xs leading-relaxed text-muted">
          <Icon name="info" size={14} className="mt-0.5 shrink-0 text-accent" />
          <p>
            Verification is automatic. If you&apos;ve paid, keep this page open and <span className="font-medium text-fg">do not pay again</span>.
          </p>
        </div>

        {/* Copyable invoice ID */}
        <button
          type="button"
          onClick={() => copy(session.id, 'id')}
          className="mt-4 inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] text-muted/80 transition hover:bg-bg/60 hover:text-fg"
          title="Copy invoice ID"
        >
          <span className="truncate">Invoice {session.id}</span>
          <Icon name={copied === 'id' ? 'check' : 'copy'} size={11} className="shrink-0" />
        </button>
      </div>
    </div>
    </div>
  );
}
