'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatMoney } from '@/lib/money';
import { offMenu, useQuote } from '@/lib/hooks/use-quote';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { VegMark } from '@/components/ui/badge';
import { BillSummary } from './bill-summary';
import { useCart } from './cart-provider';

export function CartView({
  currency,
  tableLabel,
}: {
  currency: string;
  tableLabel: string | null;
}) {
  const router = useRouter();
  const {
    lines,
    ready,
    subtotal,
    setQuantity,
    setNote,
    remove,
    offer,
    setOffer,
    orderNote,
    setOrderNote,
  } = useCart();
  const { quote, loading } = useQuote(lines, offer);
  const blocked = offMenu(quote, lines);
  const [code, setCode] = useState('');
  const [openNote, setOpenNote] = useState<string | null>(null);

  if (!ready) return <div className="skeleton m-4 h-40 rounded-card" />;

  if (lines.length === 0) {
    return (
      <EmptyState
        icon="cart"
        title="Your cart is empty"
        body="Add something from the menu and it will show up here."
        action={
          <Link href="/" className="btn-primary">
            Browse the menu
          </Link>
        }
      />
    );
  }

  const applyCode = () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setOffer({ code: trimmed });
    setCode('');
  };

  return (
    <div className="pb-40">
      {/* Items */}
      <ul className="divide-y divide-border">
        {lines.map((line) => (
          <li key={line.id} className="flex gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <VegMark isVeg={line.isVeg} />
                <p className="truncate text-[15px] font-semibold">{line.name}</p>
              </div>
              <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                {formatMoney(line.price, currency)} each
              </p>

              {openNote === line.id ? (
                <input
                  autoFocus
                  defaultValue={line.note ?? ''}
                  onBlur={(e) => {
                    setNote(line.id, e.target.value);
                    setOpenNote(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                  placeholder="Note for the kitchen"
                  maxLength={140}
                  className="field mt-2 py-2 text-[13px]"
                />
              ) : (
                <button
                  onClick={() => setOpenNote(line.id)}
                  className="mt-1.5 flex items-center gap-1 text-[12px] font-semibold text-accent"
                >
                  <Icon name="note" size={13} />
                  {line.note ? line.note : 'Add a note'}
                </button>
              )}
            </div>

            <div className="flex w-[104px] shrink-0 flex-col items-end gap-2">
              <div className="flex w-full items-center justify-between rounded-control border border-border">
                <button
                  onClick={() => setQuantity(line.id, line.quantity - 1)}
                  aria-label={`Remove one ${line.name}`}
                  className="flex h-9 w-9 items-center justify-center text-fg"
                >
                  <Icon name="minus" size={15} />
                </button>
                <span className="text-[14px] font-bold tabular-nums">
                  {line.quantity}
                </span>
                <button
                  onClick={() => setQuantity(line.id, line.quantity + 1)}
                  aria-label={`Add one ${line.name}`}
                  className="flex h-9 w-9 items-center justify-center text-fg"
                >
                  <Icon name="plus" size={15} />
                </button>
              </div>
              <p className="text-[14px] font-bold tabular-nums">
                {formatMoney(line.price * line.quantity, currency)}
              </p>
              <button
                onClick={() => remove(line.id)}
                className="flex items-center gap-1 text-[12px] text-muted"
              >
                <Icon name="trash" size={12} /> Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      <Link
        href="/"
        className="mx-4 mt-3 flex items-center justify-center gap-1.5 rounded-control border border-dashed border-border py-2.5 text-[13px] font-semibold text-accent"
      >
        <Icon name="plus" size={15} /> Add more items
      </Link>

      {/* Offer */}
      <section className="card mx-4 mt-4 p-4">
        <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold uppercase tracking-wide text-muted">
          <Icon name="tag" size={14} /> Offer
        </h2>

        {offer && quote?.offerTitle ? (
          <div className="flex items-start justify-between gap-3 rounded-control bg-success/10 p-3">
            <div>
              <p className="text-[14px] font-bold text-success">
                {quote.offerTitle}
              </p>
              <p className="text-[12px] text-success/80">
                You save {formatMoney(quote.discount, currency)}
                {quote.freeItemName ? ` · ${quote.freeItemName} added free` : ''}
              </p>
            </div>
            <button
              onClick={() => setOffer(null)}
              className="text-[12px] font-semibold text-muted underline"
            >
              Remove
            </button>
          </div>
        ) : (
          <>
            {offer && quote?.offerMessage && (
              <p className="mb-2 flex items-start gap-1.5 text-[13px] text-danger">
                <Icon name="alert" size={14} className="mt-0.5" />
                {quote.offerMessage}
              </p>
            )}
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && applyCode()}
                placeholder="Enter a code"
                aria-label="Offer code"
                maxLength={24}
                className="field py-2.5 uppercase tracking-wide"
              />
              <Button variant="secondary" onClick={applyCode} className="shrink-0">
                Apply
              </Button>
            </div>
            <Link
              href="/offers"
              className="mt-2.5 flex items-center gap-1 text-[13px] font-semibold text-accent"
            >
              See all offers <Icon name="arrow-right" size={14} />
            </Link>
          </>
        )}
      </section>

      {/* Order note */}
      <section className="mx-4 mt-4">
        <label className="label" htmlFor="order-note">
          Anything else for the kitchen?
        </label>
        <input
          id="order-note"
          value={orderNote}
          onChange={(e) => setOrderNote(e.target.value)}
          maxLength={240}
          placeholder="Allergies, celebration, serve together..."
          className="field"
        />
      </section>

      <BillSummary
        quote={quote}
        loading={loading}
        fallbackSubtotal={subtotal}
        currency={currency}
      />

      {blocked.length > 0 && (
        <p className="mx-4 mt-3 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[13px] text-danger">
          <Icon name="alert" size={15} className="mt-0.5" />
          {blocked.join(', ')} just went off the menu. Remove{' '}
          {blocked.length === 1 ? 'it' : 'them'} to continue.
        </p>
      )}

      {/* Sticky CTA */}
      <div className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-app items-center gap-3">
          <div className="leading-tight">
            <p className="text-[11px] text-muted">
              {tableLabel ?? 'No table scanned'}
            </p>
            <p className="text-[16px] font-bold tabular-nums">
              {formatMoney(quote?.total ?? subtotal, currency)}
            </p>
          </div>
          <Button
            onClick={() => router.push('/checkout')}
            disabled={blocked.length > 0}
            className="flex-1"
          >
            Proceed <Icon name="arrow-right" size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}
