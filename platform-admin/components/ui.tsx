'use client';

import clsx from 'clsx';
import { createContext, forwardRef, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';

/* --------------------------------- button --------------------------------- */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  loading?: boolean;
};

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-1.5 rounded-control font-semibold transition disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5 text-[13.5px]' : 'px-4 py-2.5 text-[15px]',
        variant === 'primary' && 'bg-accent text-accent-ink hover:bg-accent/90',
        variant === 'secondary' && 'border border-line bg-surface hover:bg-white/5',
        variant === 'ghost' && 'text-accent hover:bg-accent-soft',
        variant === 'danger' && 'bg-bad text-white hover:bg-bad/90',
        className,
      )}
      {...rest}
    >
      {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

/* ---------------------------------- input --------------------------------- */

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string | null };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, hint, error, id, required, className, ...rest }, ref) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div>
      <label htmlFor={fieldId} className="label">
        {label}
        {required && <span className="text-bad"> *</span>}
      </label>
      <input ref={ref} id={fieldId} required={required} aria-invalid={!!error} className={clsx('field', error && 'border-bad', className)} {...rest} />
      {error ? (
        <p className="mt-1.5 text-[13px] text-bad">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

/* ---------------------------------- badge --------------------------------- */

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'accent'; children: React.ReactNode }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold leading-5',
        tone === 'neutral' && 'bg-white/[0.07] text-muted',
        tone === 'good' && 'bg-good/15 text-good',
        tone === 'warn' && 'bg-warn/15 text-warn',
        tone === 'bad' && 'bg-bad/15 text-bad',
        tone === 'accent' && 'bg-accent-soft text-accent',
      )}
    >
      {children}
    </span>
  );
}

/* ---------------------------------- modal --------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-card border border-line bg-surface shadow-float outline-none sm:rounded-card"
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-control px-2 py-1 text-muted hover:bg-white/5">
            ✕
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="border-t border-line px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

/* ---------------------------------- toast --------------------------------- */

type Toast = { id: number; message: string; tone: 'good' | 'bad' };
const ToastCtx = createContext<(message: string, tone?: 'good' | 'bad') => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const toast = useCallback((message: string, tone: 'good' | 'bad' = 'good') => {
    const id = Date.now() + Math.random();
    setItems((t) => [...t, { id, message, tone }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={clsx('rounded-control px-4 py-2.5 text-[14px] font-semibold shadow-float', t.tone === 'good' ? 'bg-ink text-canvas' : 'bg-bad text-white')}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* --------------------------------- fetch ---------------------------------- */

export class RequestError extends Error {
  constructor(message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

/** JSON in, JSON out; a 401 goes back to sign-in. */
export async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as { message?: string; fields?: Record<string, string> } & T;
  // A 401 means the session ended, except on the sign-in form itself, where it
  // means the details were wrong and the form shows that message.
  if (res.status === 401 && path !== '/api/login') window.location.href = '/login';
  if (!res.ok) throw new RequestError(json.message ?? `Request failed (${res.status})`, json.fields);
  return json;
}

/* ------------------------------- formatting ------------------------------- */

export function timeAgo(value: string): string {
  const s = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
