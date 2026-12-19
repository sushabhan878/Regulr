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
  return <>
    {pending && <PendingPaymentRefresh/>}
    <div className="mt-4 flex flex-wrap gap-3">
      {['monthly', 'lifetime'].filter(plan => !pending || plan === pending).map(plan => {
        const blocked = !pending && plan === 'lifetime' && lifetime;
        return <button key={plan} type="button" disabled={busy || !!blocked}
          onClick={() => checkout(plan)} className="rounded-xl border px-4 py-3 font-semibold text-accent disabled:opacity-60">
          {pending && 'Resume · '}{plan === 'monthly' ? '₹1,499 monthly' : '₹19,999 lifetime'}
          {blocked && ' · ' + blocked}
        </button>;
      })}
    </div>
    {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
  </>;
}
