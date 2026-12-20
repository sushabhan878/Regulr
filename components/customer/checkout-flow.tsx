'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { saveActiveOrder } from '@/lib/active-order';
import { formatMoney } from '@/lib/money';
import { offMenu, useQuote } from '@/lib/hooks/use-quote';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/field';
import { VegMark } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useCart } from './cart-provider';
import { OtpInput } from './otp-input';

type GuestInfo = {
  name: string;
  mobile: string;
  email: string | null;
  dob: string | null;
  verified: boolean;
  visitCount: number;
  isBirthdayWeek: boolean;
} | null;

/**
 * known  this device already verified: show who is ordering, place directly
 * form   name, mobile and email (birthday optional)
 * otp    first order from this number: confirm it with the emailed code,
 *        and the order is placed the moment the code checks out
 */
type Mode = 'known' | 'form' | 'otp';

const RESEND_SECONDS = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PENDING_ORDER = 'regulr.pending-order.v1';

type CheckoutOffer = {
  id: string;
  title: string;
  code: string | null;
  minOrder: number;
  isPrize: boolean;
};

export function CheckoutFlow({
  currency,
  restaurantName,
  tableLabel,
  guest,
  emailConsoleOnly,
  offers = [],
  spinEnabled = false,
}: {
  currency: string;
  restaurantName: string;
  tableLabel: string | null;
  guest: GuestInfo;
  emailConsoleOnly: boolean;
  offers?: CheckoutOffer[];
  spinEnabled?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { lines, subtotal, count, offer, setOffer, orderNote, clear, ready } = useCart();
  const { quote, loading } = useQuote(lines, offer);
  const blocked = offMenu(quote, lines);

  const [knownGuest, setKnownGuest] = useState(guest?.verified ? guest : null);
  const [mode, setMode] = useState<Mode>(knownGuest ? 'known' : 'form');
  const [name, setName] = useState(guest?.name ?? '');
  const [mobile, setMobile] = useState(guest?.mobile?.replace(/^91/, '') ?? '');
  const [email, setEmail] = useState(guest?.email ?? '');
  const [dob, setDob] = useState(guest?.dob ?? '');
  const [consent, setConsent] = useState(!!guest);
  const [sentTo, setSentTo] = useState('');
  const [usedSavedEmail, setUsedSavedEmail] = useState(false);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [placed, setPlaced] = useState(false);
  const [showItems, setShowItems] = useState(false);
  const orderInFlight = useRef(false);
  const verificationInFlight = useRef(false);
  const pendingOrder = useRef<{ fingerprint: string; key: string } | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  if (!ready) return <div className="skeleton m-4 h-48 rounded-card" />;

  if (lines.length === 0 && !placed) {
    return (
      <EmptyState
        icon="cart"
        title="Nothing to order yet"
        body="Your cart is empty."
        action={
          <Link href="/" className="btn-primary">
            Browse the menu
          </Link>
        }
      />
    );
  }

  const total = quote?.total ?? subtotal;
  // A guest verified before emails were collected has none on file yet.
  const knownNeedsEmail = mode === 'known' && !knownGuest?.email;

  /* ------------------------------ place order ----------------------------- */

  async function placeOrder(billEmail?: string) {
    if (orderInFlight.current) return;
    orderInFlight.current = true;
    setBusy(true);
    setErrors({});
    try {
      const body = JSON.stringify({
        items: lines.map((l) => ({
          menuItemId: l.id,
          quantity: l.quantity,
          note: l.note || undefined,
        })),
        offerId: offer?.id ?? null,
        offerCode: offer?.code ?? null,
        note: orderNote || null,
        email: billEmail ?? null,
      });
      const fingerprint = JSON.stringify([mobile.replace(/\D/g, ''), tableLabel, body]);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint));
      const signature = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
      let saved = pendingOrder.current;
      try {
        saved ??= JSON.parse(sessionStorage.getItem(PENDING_ORDER) ?? 'null');
      } catch {
        // The in-memory key still covers retries when storage is unavailable.
      }
      const key = saved?.fingerprint === signature ? saved.key : crypto.randomUUID();
      pendingOrder.current = { key, fingerprint: signature };
      try {
        sessionStorage.setItem(PENDING_ORDER, JSON.stringify(pendingOrder.current));
      } catch { /* Storage can be disabled. */ }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': key },
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors({ form: data.message ?? 'Could not place the order' });
        toast(data.message ?? 'Could not place the order', 'error');
        return;
      }
      setPlaced(true);
      pendingOrder.current = null;
      try { sessionStorage.removeItem(PENDING_ORDER); } catch { /* Storage can be disabled. */ }
      saveActiveOrder({
        id: data.id,
        orderNumber: data.orderNumber,
        status: data.status ?? 'new',
        createdAt: data.createdAt ?? new Date().toISOString(),
      });
      clear();
      toast(data.updated ? 'Added to your existing bill' : 'Order placed');
      router.push(`/order/${data.id}`);
    } catch {
      setErrors({ form: 'Network problem. Please try again.' });
    } finally {
      orderInFlight.current = false;
      setBusy(false);
    }
  }

  /* ------------------------- details -> send code ------------------------- */

  function validateForm(): boolean {
    const local: Record<string, string> = {};
    if (name.trim().length < 2) local.name = 'Please enter your name';
    if (!/^[6-9]\d{9}$/.test(mobile.replace(/\D/g, '')))
      local.mobile = 'Enter a 10-digit mobile number';
    if (!EMAIL_RE.test(email.trim())) local.email = 'Enter a valid email address';
    if (dob && dob > new Date().toISOString().slice(0, 10))
      local.dob = 'Check the date';
    if (!consent) local.consent = 'Please accept the privacy notice';
    setErrors(local);
    return Object.keys(local).length === 0;
  }

  async function submitDetails(resend = false) {
    if (!validateForm()) return;

    setBusy(true);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mobile, email: email.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrors({ email: data.message ?? 'Could not send the code' });
        return;
      }
      if (data.status === 'already_verified') {
        setMode('known');
        await placeOrder(knownGuest?.email ? undefined : email.trim());
        return;
      }
      setDevCode(data.devCode ?? null);
      setSentTo(data.sentTo ?? email.trim());
      setUsedSavedEmail(!!data.usedSavedEmail);
      setResendIn(RESEND_SECONDS);
      setCode('');
      setMode('otp');
      if (!resend) toast(`Code sent to ${data.sentTo ?? email.trim()}`, 'info');
    } catch {
      setErrors({ email: 'Network problem. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  /* --------------------------- verify -> place ---------------------------- */

  async function verifyAndPlace(withCode = code) {
    if (verificationInFlight.current || orderInFlight.current) return;
    if (withCode.length !== 6) {
      setErrors({ code: 'Enter the 6-digit code' });
      return;
    }
    verificationInFlight.current = true;
    setBusy(true);
    setErrors({});
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mobile,
          code: withCode,
          name: name.trim(),
          dob: dob || null,
          consent: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors({ code: data.message ?? 'That code is not right' });
        setCode('');
        setBusy(false);
        return;
      }
      setKnownGuest({ ...data.customer, verified: true });
      setMode('known');
      await placeOrder();
    } catch {
      setErrors({ code: 'Network problem. Please try again.' });
      setBusy(false);
    } finally {
      verificationInFlight.current = false;
    }
  }

  function onPrimary() {
    if (mode === 'known') {
      if (knownNeedsEmail && !EMAIL_RE.test(email.trim())) {
        setErrors({ email: 'Enter the email for your bill' });
        return;
      }
      void placeOrder(knownNeedsEmail ? email.trim() : undefined);
    } else if (mode === 'form') {
      void submitDetails();
    } else {
      void verifyAndPlace();
    }
  }

  /* -------------------------------- render -------------------------------- */

  return (
    <div className="pb-36">
      <Steps current={mode === 'otp' ? 2 : 1} />

      {/* Order summary */}
      <section className="mx-4 rounded-card border border-border bg-surface shadow-card">
        <button
          onClick={() => setShowItems((v) => !v)}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
          aria-expanded={showItems}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            <Icon name="cart" size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">
              {count} item{count === 1 ? '' : 's'}
              {tableLabel ? ` · ${tableLabel}` : ''}
            </span>
            <span className="block text-[13px] text-muted">
              {showItems ? 'Hide items' : 'View items'}
            </span>
          </span>
          <span className="text-right">
            <span className="block text-[16px] font-bold tabular-nums">
              {formatMoney(total, currency)}
            </span>
            {loading && <span className="block text-[11px] text-muted">updating…</span>}
          </span>
          <Icon
            name="chevron-down"
            size={18}
            className={cn('shrink-0 text-muted transition-transform', showItems && 'rotate-180')}
          />
        </button>

        {showItems && (
          <div className="border-t border-border px-4 pb-3 pt-1">
            <ul className="divide-y divide-border/70">
              {lines.map((l) => (
                <li key={l.id} className="flex items-start gap-2.5 py-2.5">
                  <span className="mt-1">
                    <VegMark isVeg={l.isVeg} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px]">
                      <span className="font-semibold tabular-nums">{l.quantity}×</span>{' '}
                      {l.name}
                    </span>
                    {l.note && (
                      <span className="mt-0.5 block text-[12px] text-muted">“{l.note}”</span>
                    )}
                  </span>
                  <span className="text-[14px] tabular-nums">
                    {formatMoney(l.price * l.quantity, currency)}
                  </span>
                </li>
              ))}
            </ul>
            {quote?.freeItemName && (
              <p className="flex items-center gap-2 pt-2 text-[13px] font-semibold text-success">
                <Icon name="gift" size={15} /> {quote.freeItemName} added free
              </p>
            )}
            {quote && quote.discount > 0 && (
              <p className="flex justify-between pt-2 text-[13px] text-success">
                <span>{quote.offerTitle ?? 'Discount'}</span>
                <span className="tabular-nums">− {formatMoney(quote.discount, currency)}</span>
              </p>
            )}
            {quote && quote.tax > 0 && (
              <p className="flex justify-between pt-1 text-[13px] text-muted">
                <span>Taxes ({quote.taxPercent}%)</span>
                <span className="tabular-nums">{formatMoney(quote.tax, currency)}</span>
              </p>
            )}
            <Link
              href="/cart"
              className="mt-3 flex items-center justify-center gap-1.5 rounded-control bg-surface-2 py-2.5 text-[13px] font-semibold text-accent"
            >
              <Icon name="edit" size={14} /> Edit order
            </Link>
          </div>
        )}
      </section>

      {/* Offers & Spin to Win right at checkout (order stays saved in cart) */}
      {(offers.length > 0 || spinEnabled) && (
        <section className="mx-4 mt-4 space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-muted">
              Offers &amp; rewards
            </h2>
            {offers.length > 0 && (
              <Link href="/offers" className="text-[12.5px] font-semibold text-accent">
                See all
              </Link>
            )}
          </div>

          {offers.length > 0 && (
            <div className="space-y-2">
              {offers.map((o) => {
                const applied = offer?.id === o.id;
                const meetsMin = subtotal >= o.minOrder;
                return (
                  <div
                    key={o.id}
                    className={cn(
                      'flex items-center gap-3 rounded-card border bg-surface px-3.5 py-3 shadow-card transition',
                      applied ? 'border-accent bg-accent-soft/50' : 'border-border',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-[16px]',
                        applied
                          ? 'bg-accent text-accent-fg'
                          : o.isPrize
                            ? 'bg-accent-soft text-accent'
                            : 'bg-surface-2 text-accent',
                      )}
                      aria-hidden="true"
                    >
                      {o.isPrize ? '🎁' : <Icon name="tag" size={16} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-fg">
                        {o.title}
                      </p>
                      <p className="truncate text-[12px] text-muted">
                        {o.code ? `${o.code}` : o.isPrize ? 'Won on Spin' : 'Offer'}
                        {o.minOrder > 0
                          ? ` · Min. ${formatMoney(o.minOrder, currency)}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!applied && !meetsMin}
                      onClick={() => {
                        if (applied) {
                          setOffer(null);
                          toast('Offer removed');
                        } else {
                          setOffer({ id: o.id, code: o.code, title: o.title });
                          toast(`Applied: ${o.title}`);
                        }
                      }}
                      className={cn(
                        'shrink-0 rounded-pill px-3 py-1.5 text-[12.5px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50',
                        applied
                          ? 'border border-accent/40 bg-surface text-accent'
                          : 'bg-accent text-accent-fg',
                      )}
                    >
                      {applied ? 'Remove' : meetsMin ? 'Apply' : 'Locked'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {spinEnabled && (
            <Link
              href="/games"
              className="flex items-center gap-3 rounded-card border border-accent/35 bg-accent-soft/60 px-3.5 py-3 shadow-card transition active:scale-[0.99]"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent text-[18px] text-accent-fg"
                aria-hidden="true"
              >
                🎯
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-fg">
                  Spin to Win a discount
                </p>
                <p className="text-[12px] text-muted">
                  Try your luck — your order stays saved
                </p>
              </div>
              <Icon name="chevron-right" size={18} className="shrink-0 text-accent" />
            </Link>
          )}
        </section>
      )}

      {/* Who is ordering */}
      {mode === 'known' && knownGuest && (
        <section className="mx-4 mt-5">
          <h2 className="text-[19px] font-bold">Ordering as</h2>
          <div className="mt-3 rounded-card border border-border bg-surface p-4 shadow-card">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-accent text-[17px] font-bold text-accent-fg">
                {knownGuest.name.trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold">{knownGuest.name}</p>
                <p className="truncate text-[13px] text-muted">
                  {knownGuest.mobile.length === 12
                    ? `+${knownGuest.mobile.slice(0, 2)} ${knownGuest.mobile.slice(2, 7)} ${knownGuest.mobile.slice(7)}`
                    : `+${knownGuest.mobile}`}
                  {knownGuest.visitCount
                    ? ` · visit #${knownGuest.visitCount + 1}`
                    : ' · first visit'}
                </p>
              </div>
              <span className="flex items-center gap-1 rounded-pill bg-success/10 px-2.5 py-1 text-[11px] font-semibold text-success">
                <Icon name="check" size={12} strokeWidth={3} /> Verified
              </span>
            </div>

            {knownGuest.email ? (
              <p className="mt-3.5 flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px]">
                <Icon name="note" size={15} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate">
                  Bill goes to <b className="font-semibold">{knownGuest.email}</b>
                </span>
              </p>
            ) : (
              <div className="mt-3.5">
                <Input
                  label="Email for your bill"
                  required
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                  error={errors.email}
                />
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setMode('form');
              setName('');
              setMobile('');
              setEmail('');
              setDob('');
              setConsent(false);
              setErrors({});
            }}
            className="mt-3 text-[13px] font-semibold text-accent"
          >
            Not you? Order with different details
          </button>

          {knownGuest.isBirthdayWeek && (
            <p className="mt-4 flex items-center gap-2 rounded-card bg-accent-soft p-3.5 text-[13px] font-semibold text-accent">
              <Icon name="cake" size={16} /> It is your birthday week. Check the Offers
              tab for your treat.
            </p>
          )}
        </section>
      )}

      {mode === 'form' && (
        <section className="mx-4 mt-5">
          <h2 className="text-[19px] font-bold">Your details</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            We email your bill as soon as the order is placed.
          </p>

          <div className="mt-4 space-y-4 rounded-card border border-border bg-surface p-4 shadow-card">
            <Input
              label="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="Your name"
              error={errors.name}
            />
            <div>
              <label htmlFor="co-mobile" className="label">
                Mobile number<span className="text-danger"> *</span>
              </label>
              <div
                className={cn(
                  'flex items-stretch overflow-hidden rounded-control border bg-surface transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20',
                  errors.mobile ? 'border-danger' : 'border-border',
                )}
              >
                <span className="flex items-center border-r border-border bg-surface-2 px-3 text-[15px] font-medium text-muted">
                  +91
                </span>
                <input
                  id="co-mobile"
                  type="tel"
                  inputMode="numeric"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  aria-invalid={!!errors.mobile}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-3 text-fg placeholder:text-muted/70 focus:outline-none"
                />
              </div>
              {errors.mobile && (
                <p className="mt-1.5 text-[13px] text-danger">{errors.mobile}</p>
              )}
            </div>
            <Input
              label="Email"
              required
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              hint="Your bill is sent here"
              error={errors.email}
            />

            <div>
              <Input
                label="Birthday (optional)"
                type="date"
                value={dob}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDob(e.target.value)}
                error={errors.dob}
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-accent">
                <Icon name="cake" size={14} className="shrink-0" />
                We send you a treat in your birthday week
              </p>
            </div>
          </div>

          <label className="mt-4 flex items-start gap-3 px-1">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--c-accent))]"
            />
            <span className="text-[12.5px] leading-relaxed text-muted">
              I agree that {restaurantName} may store these details to process this
              order and email my bill. See the{' '}
              <Link href="/privacy" className="font-semibold text-accent underline">
                privacy notice
              </Link>
              .
            </span>
          </label>
          {errors.consent && (
            <p className="mt-1.5 px-1 text-[13px] text-danger">{errors.consent}</p>
          )}
          <p className="mt-3 flex items-start gap-2 px-1 text-[12px] leading-relaxed text-muted">
            <Icon name="info" size={14} className="mt-0.5 shrink-0" />
            First order from this number? We email a one-time code to confirm it is
            you.
          </p>
        </section>
      )}

      {mode === 'otp' && (
        <section className="mx-4 mt-5">
          <h2 className="text-[19px] font-bold">Confirm it is you</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            {usedSavedEmail ? (
              <>
                This number is linked to the email you used before, so we sent the
                code to <b className="text-fg">{sentTo}</b>.
              </>
            ) : (
              <>
                We emailed a 6-digit code to <b className="text-fg">{sentTo}</b>.
              </>
            )}{' '}
            Your order is placed as soon as it checks out.
          </p>

          {devCode && (
            <p className="mt-3 flex items-center gap-2 rounded-control bg-warning/10 p-3 text-[13px] text-warning">
              <Icon name="info" size={15} />
              Development mode{emailConsoleOnly ? ' (emails print to the server log)' : ''}:
              your code is <strong className="tabular-nums">{devCode}</strong>
            </p>
          )}

          <div className="mt-4 rounded-card border border-border bg-surface p-4 shadow-card">
            <OtpInput
              value={code}
              onChange={setCode}
              onComplete={(v) => verifyAndPlace(v)}
              disabled={busy}
              invalid={!!errors.code}
            />
            {errors.code && <p className="mt-2 text-[13px] text-danger">{errors.code}</p>}

            <div className="mt-4 flex items-center justify-between text-[13px]">
              <button
                onClick={() => {
                  setMode('form');
                  setCode('');
                  setErrors({});
                }}
                className="font-semibold text-muted"
              >
                Change details
              </button>
              <button
                disabled={resendIn > 0 || busy}
                onClick={() => submitDetails(true)}
                className="font-semibold text-accent disabled:opacity-50"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </button>
            </div>
          </div>
          <p className="mt-2 px-1 text-[12px] text-muted">
            The code expires in 5 minutes. Check your spam folder if it does not arrive.
          </p>
        </section>
      )}

      {orderNote && (
        <p className="mx-4 mt-4 rounded-control bg-surface-2 p-3 text-[13px] text-muted">
          <strong className="font-semibold text-fg">Note for the kitchen:</strong> {orderNote}
        </p>
      )}

      {blocked.length > 0 && (
        <p className="mx-4 mt-4 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[13px] text-danger">
          <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
          <span>
            {blocked.join(', ')} just went off the menu. Remove{' '}
            {blocked.length === 1 ? 'it' : 'them'} in{' '}
            <Link href="/cart" className="font-semibold underline">
              your cart
            </Link>{' '}
            to continue.
          </span>
        </p>
      )}

      {errors.form && (
        <p className="mx-4 mt-4 rounded-control bg-danger/10 p-3 text-[13px] text-danger">
          {errors.form}
        </p>
      )}

      {/* Sticky action */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur">
        <div className="mx-auto max-w-app">
          <Button
            size="lg"
            loading={busy}
            onClick={onPrimary}
            disabled={blocked.length > 0}
            className="justify-between rounded-pill px-6"
          >
            <span>
              {mode === 'otp'
                ? 'Verify & place order'
                : 'Place order'}
            </span>
            <span className="tabular-nums">{formatMoney(total, currency)}</span>
          </Button>
          <p className="mt-2 text-center text-[11.5px] text-muted">
            No payment now · pay at the counter after your meal
          </p>
        </div>
      </div>
    </div>
  );
}

function Steps({ current }: { current: 1 | 2 }) {
  const labels = ['Order', 'Details', 'Place order'];
  return (
    <ol className="flex items-center gap-2 px-4 pb-4 pt-4">
      {labels.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold',
                done || active ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-muted',
                active && 'ring-4 ring-accent/15',
              )}
            >
              {done ? <Icon name="check" size={12} strokeWidth={3} /> : i + 1}
            </span>
            <span
              className={cn(
                'whitespace-nowrap text-[12px] font-semibold',
                done || active ? 'text-fg' : 'text-muted',
              )}
            >
              {label}
            </span>
            {i < labels.length - 1 && (
              <span className={cn('h-px flex-1', done ? 'bg-accent' : 'bg-border')} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
