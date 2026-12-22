'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import type { Quote } from '@/lib/hooks/use-quote';
import type { PublicOffer } from '@/lib/offers';
import { formatMoney } from '@/lib/money';
import { useCart } from './cart-provider';
import { SpinNotice } from './spin-notice';

export function CheckoutOffers({ quote, loading, refresh, busy, currency }: {
  quote: Quote | null;
  loading: boolean;
  refresh: () => void;
  busy: boolean;
  currency: string;
}) {
  const { offer, setOffer } = useCart();
  const [code, setCode] = useState('');
  const [offers, setOffers] = useState<PublicOffer[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/offers', { signal: controller.signal, cache: 'no-store' })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.offers && !controller.signal.aborted) setOffers(data.offers);
      })
      .catch(() => { /* The code field and full Offers page still work. */ });
    return () => controller.abort();
  }, []);

  const coupon = code.trim().toUpperCase();
  const match = offers.find(o => o.code?.toUpperCase() === coupon);
  const usedCode = !!coupon && match?.reason === 'per_customer_limit';
  const canApply = !!quote && !loading && !busy && !quote.locked;
  const pending = offers.filter(o => o.id !== quote?.offerId);

  return (
    <section aria-label="Offers" className="card mx-4 mt-4 space-y-3 p-4 text-sm">
      <h2 className="flex items-center gap-2 font-bold">
        <Icon name="tag" size={16} className="text-accent" /> Offers
      </h2>
      {quote?.billId && (
        <p className="text-muted">Full bill includes {formatMoney(quote.previousSubtotal, currency)} in earlier items before discounts and tax.</p>
      )}
      <div aria-live="polite">
        {!quote ? (
          loading ? 'Checking your bill…' : (
            <button onClick={refresh} className="font-semibold text-accent">Couldn’t load your bill. Retry</button>
          )
        ) : quote.offerTitle ? (
          <div className="space-y-1 rounded-control border border-success/30 bg-success/10 p-3 text-success">
            <p className="font-bold">{quote.offerTitle} · Applied</p>
            <p>You save {formatMoney(quote.discount, currency)} on this bill.
              {quote.freeItemName && ` Free item · ${quote.freeItemName}`}
            </p>
            {quote.locked && <p className="text-xs">Your original offer applies to this bill. Fixed discounts and free items apply once.</p>}
          </div>
        ) : (
          <p className={quote.offerMessage ? 'text-danger' : 'text-muted'}>
            {quote.offerMessage || 'One offer can be applied per bill.'}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between">
        <Link href="/offers?from=checkout" prefetch={false} className="flex items-center gap-1 py-1 font-semibold text-accent">
          View all offers <Icon name="arrow-right" size={14} />
        </Link>
        {offer && quote && !quote.locked && <button disabled={busy} onClick={() => setOffer(null)} className="text-muted underline">Remove offer</button>}
      </div>
      {quote && !quote.offerTitle && (
        <form className="flex gap-2" onSubmit={event => {
          event.preventDefault();
          if (!canApply || !coupon || usedCode) return;
          setOffer({ code: coupon });
          setCode('');
        }}>
          <input className="field min-w-0 flex-1 uppercase placeholder:normal-case" aria-label="Offer code"
            value={code} onChange={e => setCode(e.target.value)} maxLength={32} placeholder="Enter offer code" />
          <button disabled={!canApply || !coupon || usedCode} className="rounded-control bg-accent px-4 font-bold text-accent-fg disabled:opacity-50">
            {usedCode ? 'Already used' : 'Apply'}
          </button>
        </form>
      )}
      {pending.length > 0 && (
        <ul className="divide-y divide-border border-t border-border">
          {pending.map(o => {
            const used = o.reason === 'per_customer_limit';
            const belowMin = quote && quote.subtotal < o.minOrder;
            const unavailable = used || !o.eligible || belowMin || quote?.locked;
            return (
              <li key={o.id} className={`flex items-center justify-between gap-2 py-3 ${unavailable ? 'text-muted opacity-[.65] grayscale' : ''}`}>
                <div>
                  <p className="font-semibold">{o.title}</p>
                  <p className="text-xs text-muted">
                    {o.isPrize ? 'Spin to Win' : o.code || 'Offer'}
                    {o.minOrder > 0 && ` · Minimum ${formatMoney(o.minOrder, currency)}`}
                  </p>
                </div>
                <button disabled={!canApply || !!unavailable}
                  onClick={() => setOffer({ id: o.id, code: o.code, title: o.title })}
                  className="shrink-0 rounded-pill bg-accent px-3 py-2 text-xs font-bold text-accent-fg disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted">
                  {used ? 'Already used' : unavailable ? 'Unavailable' : quote?.offerTitle ? 'Replace' : 'Apply'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <SpinNotice appliedId={quote?.offerId} locked={quote?.locked} />
    </section>
  );
}
