'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { formatMoney } from '@/lib/money';
import { offMenu, useQuote } from '@/lib/hooks/use-quote';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { BillSummary } from './bill-summary';
import { useCart } from './cart-provider';
import { OtpInput } from './otp-input';

type GuestInfo = {
  name: string;
  mobile: string;
  dob: string | null;
  verified: boolean;
  visitCount: number;
  isBirthdayWeek: boolean;
} | null;

type Step = 'identity' | 'otp' | 'review';

const RESEND_SECONDS = 30;

export function CheckoutFlow({
  currency,
  restaurantName,
  tableLabel,
  guest,
  emailConsoleOnly,
}: {
  currency: string;
  restaurantName: string;
  tableLabel: string | null;
  guest: GuestInfo;
  emailConsoleOnly: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { lines, subtotal, offer, orderNote, clear, ready } = useCart();
  const { quote, loading } = useQuote(lines, offer);
  const blocked = offMenu(quote, lines);

  const [step, setStep] = useState<Step>(guest?.verified ? 'review' : 'identity');
  const [name, setName] = useState(guest?.name ?? '');
  const [dob, setDob] = useState(guest?.dob ?? '');
  const [mobile, setMobile] = useState(guest?.mobile?.replace(/^91/, '') ?? '');
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [usedSavedEmail, setUsedSavedEmail] = useState(false);
  const [consent, setConsent] = useState(!!guest);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  if (ready && lines.length === 0 && !placed) {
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

  /* ----------------------------- step 1: send ---------------------------- */

  async function sendCode(resend = false) {
    setErrors({});
    const local: Record<string, string> = {};
    if (name.trim().length < 2) local.name = 'Please enter your name';
    if (!dob) local.dob = 'Please pick your date of birth';
    if (!/^[6-9]\d{9}$/.test(mobile.replace(/\D/g, '')))
      local.mobile = 'Enter a 10-digit Indian mobile number';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      local.email = 'Enter your email address';
    if (!consent) local.consent = 'Please accept the privacy notice';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }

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
        setStep('review');
        toast('Welcome back!');
        return;
      }
      setDevCode(data.devCode ?? null);
      setSentTo(data.sentTo ?? email.trim());
      setUsedSavedEmail(!!data.usedSavedEmail);
      setResendIn(RESEND_SECONDS);
      setStep('otp');
      if (!resend) toast(`Code sent to ${data.sentTo ?? email.trim()}`, 'info');
    } catch {
      setErrors({ email: 'Network problem. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  /* ---------------------------- step 2: verify --------------------------- */

  async function verify(withCode = code) {
    if (withCode.length !== 6) {
      setErrors({ code: 'Enter the 6-digit code' });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mobile, code: withCode, name, dob, consent: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors({ code: data.message ?? 'That code is not right' });
        setCode('');
        return;
      }
      toast(
        data.customer?.isReturning
          ? `Good to see you again, ${data.customer.name.split(' ')[0]}!`
          : 'Verified',
      );
      setStep('review');
      router.refresh();
    } catch {
      setErrors({ code: 'Network problem. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  /* ----------------------------- step 3: place --------------------------- */

  async function placeOrder() {
    setBusy(true);
    setErrors({});
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          items: lines.map((l) => ({
            menuItemId: l.id,
            quantity: l.quantity,
            note: l.note,
          })),
          offerId: offer?.id ?? null,
          offerCode: offer?.code ?? null,
          note: orderNote || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors({ form: data.message ?? 'Could not place the order' });
        toast(data.message ?? 'Could not place the order', 'error');
        return;
      }
      setPlaced(true);
      clear();
      router.push(`/order/${data.id}`);
    } catch {
      setErrors({ form: 'Network problem. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  /* -------------------------------- render ------------------------------- */

  return (
    <div className="pb-8">
      <Steps step={step} />

      {step === 'identity' && (
        <section className="px-4">
          <h2 className="text-[17px] font-bold">Who is ordering?</h2>
          <p className="mt-1 text-[13px] text-muted">
            We email you a code to confirm it is you, so your order, offers and
            birthday treat stay yours. One time only.
          </p>

          <div className="mt-4 space-y-3.5">
            <Input
              label="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="Ananya Sharma"
              error={errors.name}
            />
            <Input
              label="Date of birth"
              required
              type="date"
              value={dob}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setDob(e.target.value)}
              hint="So we can send you a birthday offer"
              error={errors.dob}
            />
            <Input
              label="Mobile number"
              required
              type="tel"
              inputMode="numeric"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
              autoComplete="tel-national"
              placeholder="98765 43210"
              error={errors.mobile}
            />
            <Input
              label="Email"
              required
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="ananya@gmail.com"
              hint="We send your verification code here"
              error={errors.email}
            />

            <label className="flex items-start gap-2.5 pt-1">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--c-accent))]"
              />
              <span className="text-[12.5px] leading-relaxed text-muted">
                I agree that {restaurantName} may store my name, date of birth,
                mobile number and email to process this order and send me offers. See the{' '}
                <Link href="/privacy" className="font-semibold text-accent underline">
                  privacy notice
                </Link>
                .
              </span>
            </label>
            {errors.consent && (
              <p className="text-[13px] text-danger">{errors.consent}</p>
            )}
          </div>

          <Button
            size="lg"
            className="mt-5"
            loading={busy}
            onClick={() => sendCode()}
          >
            Send verification code
          </Button>
        </section>
      )}

      {step === 'otp' && (
        <section className="px-4">
          <h2 className="text-[17px] font-bold">Enter the code</h2>
          <p className="mt-1 text-[13px] text-muted">
            {usedSavedEmail
              ? <>This number is linked to the email you verified with before, so we sent the 6-digit code to <b className="text-fg">{sentTo}</b>.</>
              : <>We emailed a 6-digit code to <b className="text-fg">{sentTo}</b>.</>}{' '}
            It expires in 5 minutes; check your spam folder if it does not arrive.
          </p>

          {devCode && (
            <p className="mt-3 flex items-center gap-2 rounded-control bg-warning/10 p-3 text-[13px] text-warning">
              <Icon name="info" size={15} />
              Development mode{emailConsoleOnly ? ' (emails print to the server log)' : ''}:
              your code is <strong className="tabular-nums">{devCode}</strong>
            </p>
          )}

          <div className="mt-4">
            <OtpInput
              value={code}
              onChange={setCode}
              onComplete={(v) => verify(v)}
              disabled={busy}
              invalid={!!errors.code}
            />
            {errors.code && (
              <p className="mt-2 text-[13px] text-danger">{errors.code}</p>
            )}
          </div>

          <Button size="lg" className="mt-4" loading={busy} onClick={() => verify()}>
            Verify and continue
          </Button>

          <div className="mt-3 flex items-center justify-between text-[13px]">
            <button
              onClick={() => {
                setStep('identity');
                setCode('');
              }}
              className="font-semibold text-muted underline"
            >
              Change details
            </button>
            <button
              disabled={resendIn > 0 || busy}
              onClick={() => sendCode(true)}
              className="font-semibold text-accent disabled:opacity-50"
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
            </button>
          </div>
        </section>
      )}

      {step === 'review' && (
        <section>
          <div className="mx-4 flex items-center gap-3 rounded-card border border-success/30 bg-success/10 p-3.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-pill bg-success text-white">
              <Icon name="check" size={18} strokeWidth={3} />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-bold">
                {guest?.name ?? name} · verified
              </p>
              <p className="truncate text-[12px] text-muted">
                +{guest?.mobile ?? `91${mobile}`}
                {guest?.visitCount
                  ? ` · visit #${guest.visitCount + 1}`
                  : ' · first visit'}
              </p>
            </div>
          </div>

          {guest?.isBirthdayWeek && (
            <p className="mx-4 mt-3 flex items-center gap-2 rounded-control bg-accent-soft p-3 text-[13px] font-semibold text-accent">
              <Icon name="cake" size={16} /> It is your birthday week - check the
              Offers tab.
            </p>
          )}

          <ul className="mt-4 divide-y divide-border border-y border-border">
            {lines.map((l) => (
              <li key={l.id} className="flex items-baseline gap-3 px-4 py-2.5">
                <span className="text-[13px] font-bold tabular-nums text-muted">
                  {l.quantity}×
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px]">{l.name}</span>
                  {l.note && (
                    <span className="block truncate text-[12px] text-muted">
                      {l.note}
                    </span>
                  )}
                </span>
                <span className="text-[14px] tabular-nums">
                  {formatMoney(l.price * l.quantity, currency)}
                </span>
              </li>
            ))}
          </ul>

          {quote?.freeItemName && (
            <p className="mx-4 mt-3 flex items-center gap-2 text-[13px] font-semibold text-success">
              <Icon name="gift" size={15} /> {quote.freeItemName} added free
            </p>
          )}

          <BillSummary
            quote={quote}
            loading={loading}
            fallbackSubtotal={subtotal}
            currency={currency}
          />

          {orderNote && (
            <p className="mx-4 mt-3 rounded-control bg-surface-2 p-3 text-[13px] text-muted">
              <strong className="font-semibold text-fg">Note:</strong> {orderNote}
            </p>
          )}

          {/*
            * The same condition that disables Place order, said out loud. The
            * cart page already explained this; here the button simply greyed
            * out, which left the guest at a dead end with nothing to read and
            * no control on the page to fix it - hence the way back to the cart.
            */}
          {blocked.length > 0 && (
            <p className="mx-4 mt-3 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[13px] text-danger">
              <Icon name="alert" size={15} className="mt-0.5" />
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
            <p className="mx-4 mt-3 rounded-control bg-danger/10 p-3 text-[13px] text-danger">
              {errors.form}
            </p>
          )}

          <div className="mt-5 px-4">
            <Button
              size="lg"
              loading={busy}
              onClick={placeOrder}
              disabled={blocked.length > 0}
            >
              Place order {tableLabel ? `for ${tableLabel}` : ''} ·{' '}
              {formatMoney(quote?.total ?? subtotal, currency)}
            </Button>
            <p className="mt-2 text-center text-[12px] text-muted">
              No payment now. Pay at the counter after your meal.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

function Steps({ step }: { step: Step }) {
  const order: Step[] = ['identity', 'otp', 'review'];
  const labels: Record<Step, string> = {
    identity: 'Details',
    otp: 'Verify',
    review: 'Confirm',
  };
  const current = order.indexOf(step);

  return (
    <ol className="flex items-center gap-1.5 px-4 py-3.5">
      {order.map((s, i) => (
        <li key={s} className="flex flex-1 items-center gap-1.5">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold ${
              i <= current ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-muted'
            }`}
          >
            {i < current ? <Icon name="check" size={12} strokeWidth={3} /> : i + 1}
          </span>
          <span
            className={`text-[12px] font-semibold ${
              i <= current ? 'text-fg' : 'text-muted'
            }`}
          >
            {labels[s]}
          </span>
          {i < order.length - 1 && (
            <span
              className={`h-px flex-1 ${i < current ? 'bg-accent' : 'bg-border'}`}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
