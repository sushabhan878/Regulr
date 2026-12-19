'use client';

import {PaymentQr,type Checkout} from '@/components/payment-qr';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export function PendingPaymentRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) router.refresh();
    };
    const timer = window.setInterval(refresh, 8000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);
  return null;
}

export function BillingButtons({ lifetime, pending }: { lifetime: string | null; pending: string | null }) {
  const [session,setSession]=useState<Checkout>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function checkout(plan: string) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/billing', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan }),
      });
      const result = await response.json();
      if (response.ok && result.qr) {

        setSession(result);

        setBusy(false);
        return;
      }
      if (response.ok && result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      setError(result.message || 'Please refresh and try again.');
    } catch { setError('Connection lost. Retry to resume your payment.'); }
    setBusy(false);
  }
  if(session) return <><PendingPaymentRefresh/><PaymentQr session={session}/></>;
  return (
    <>
      {pending && <PendingPaymentRefresh />}
      <div className="mt-5 flex flex-wrap gap-3">
        {['monthly', 'lifetime']
          .filter((plan) => !pending || plan === pending)
          .map((plan) => {
            const blocked = !pending && plan === 'lifetime' && lifetime;
            const isLifetime = plan === 'lifetime';
            return (
              <button
                key={plan}
                type="button"
                disabled={busy || !!blocked}
                onClick={() => checkout(plan)}
                className={
                  isLifetime
                    ? 'inline-flex items-center justify-center rounded-control bg-accent px-5 py-2.5 text-[14.5px] font-bold text-accent-fg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60'
                    : 'inline-flex items-center justify-center rounded-control border border-border bg-surface-2 px-5 py-2.5 text-[14.5px] font-semibold text-fg transition hover:border-accent/60 hover:text-accent disabled:cursor-not-allowed disabled:opacity-60'
                }
              >
                {pending && 'Resume · '}
                {isLifetime ? '₹19,999 lifetime' : '₹1,499 monthly'}
                {blocked && ' · ' + blocked}
              </button>
            );
          })}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[13.5px] text-danger">
          {error}
        </p>
      )}
    </>
  );
}
