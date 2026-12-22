'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatMoney } from '@/lib/money';
import { cdnImage, IMG } from '@/lib/images';
import { offMenu, useQuote } from '@/lib/hooks/use-quote';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { VegMark } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { BillSummary } from './bill-summary';
import { useCart } from './cart-provider';
import { QtyStepper } from './qty-stepper';

type CartOffer = {
  id: string;
  title: string;
  code: string | null;
  minOrder: number;
  isPrize: boolean;
};

export function CartView({
  currency,
  tableLabel,
  offers = [],
  spinEnabled = false,
}: {
  currency: string;
  tableLabel: string | null;
  offers?: CartOffer[];
  spinEnabled?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const {
    lines,
    ready,
    count,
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
          <Link href="/" className="btn-primary rounded-pill px-6">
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
    <div className="pb-36">
      {/* Items */}
      <section className="mx-4 mt-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[19px] font-bold">Your order</h2>
          <span className="text-[13px] text-muted">
            {count} item{count === 1 ? '' : 's'}
          </span>
        </div>

        <ul className="space-y-3">
          {lines.map((line) => (
            <li
              key={line.id}
              className="rounded-card border border-border bg-surface p-3.5 shadow-card"
            >
              <div className="flex gap-3">
                {line.imageUrl ? (
                  <img
                    src={cdnImage(line.imageUrl, IMG.thumb)}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-control object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-control bg-surface-2 text-muted">
                    <Icon name="utensils" size={20} />
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="flex min-w-0 items-center gap-1.5">
                      <VegMark isVeg={line.isVeg} />
                      <span className="truncate text-[15px] font-semibold">{line.name}</span>
                    </p>
                    <button
                      onClick={() => remove(line.id)}
                      aria-label={`Remove ${line.name}`}
                      className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-muted hover:bg-surface-2"
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                  <p className="text-[13px] text-muted tabular-nums">
                    {formatMoney(line.price, currency)} each
                  </p>

                  <div className="mt-2.5 flex items-center justify-between gap-3">
                    <QtyStepper
                      value={line.quantity}
                      onChange={(q) => setQuantity(line.id, q)}
                      label={line.name}
                      size="sm"
                    />
                    <p className="text-[15px] font-bold tabular-nums">
                      {formatMoney(line.price * line.quantity, currency)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Per-item note */}
              {openNote === line.id ? (
                <div className="mt-3">
                  <textarea
                    autoFocus
                    defaultValue={line.note ?? ''}
                    onBlur={(e) => {
                      setNote(line.id, e.target.value.trim());
                      setOpenNote(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        (e.target as HTMLTextAreaElement).blur();
                      }
                    }}
                    rows={2}
                    placeholder="e.g. less spicy, no onion, extra gravy"
                    maxLength={140}
                    className="field resize-none py-2.5 text-[14px]"
                  />
                </div>
              ) : line.note ? (
                <button
                  onClick={() => setOpenNote(line.id)}
                  className="mt-3 flex w-full items-start gap-2 rounded-control bg-surface-2 px-3 py-2 text-left text-[13px]"
                >
                  <Icon name="note" size={14} className="mt-0.5 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 text-fg">{line.note}</span>
                  <span className="shrink-0 font-semibold text-accent">Edit</span>
                </button>
              ) : (
                <button
                  onClick={() => setOpenNote(line.id)}
                  className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-accent"
                >
                  <Icon name="plus" size={14} /> Add cooking instructions
                </button>
              )}
            </li>
          ))}
        </ul>

        <Link
          href="/"
          className="mt-3 flex items-center justify-center gap-1.5 rounded-card border border-dashed border-border py-3 text-[14px] font-semibold text-accent"
        >
          <Icon name="plus" size={15} /> Add more items
        </Link>
      </section>

      {/* Order note */}
      <section className="mx-4 mt-6">
        <label className="text-[15px] font-bold" htmlFor="order-note">
          Note for the kitchen
          <span className="ml-1.5 text-[12px] font-medium text-muted">optional</span>
        </label>
        <textarea
          id="order-note"
          value={orderNote}
          onChange={(e) => setOrderNote(e.target.value)}
          maxLength={240}
          rows={2}
          placeholder="Allergies, a celebration, serve everything together…"
          className="field mt-2 resize-none"
        />
      </section>

      {/* Offer */}
      <section className="mx-4 mt-6 rounded-card border border-border bg-surface p-4 shadow-card">
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold">
          <Icon name="tag" size={16} className="text-accent" /> Offers
        </h2>

        {quote?.offerTitle && <Link href="/offers" prefetch={false} className="mb-3 block text-sm font-semibold text-accent">View all offers</Link>}
        {quote?.offerTitle ? (
          <div className="flex items-start justify-between gap-3 rounded-control bg-success/10 p-3">
            <div>
              <p className="text-[14px] font-bold text-success">{quote.offerTitle}</p>
              <p className="text-[12px] text-success/80">
                You save {formatMoney(quote.discount, currency)}
                {quote.freeItemName ? ` · ${quote.freeItemName} added free` : ''}
              </p>
            </div>
            {quote.locked ? <span className="text-xs font-semibold text-muted">On this bill</span> : <button
              onClick={() => setOffer(null)}
              className="text-[12px] font-semibold text-muted underline"
            >
              Remove
            </button>}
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
              className="mt-3 flex items-center gap-1 text-[13px] font-semibold text-accent"
            >
              View all offers <Icon name="arrow-right" size={14} />
            </Link>
          </>
        )}

        {!quote?.locked && offers.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-border/70 pt-3">
            {offers.map((o) => {
              const applied = offer?.id === o.id;
              const meetsMin = subtotal + (quote?.previousSubtotal ?? 0) >= o.minOrder;
              return (
                <div
                  key={o.id}
                  className={cn(
                    'flex items-center gap-2.5 rounded-control border px-3 py-2.5 transition',
                    applied ? 'border-accent bg-accent-soft/50' : 'border-border/80 bg-surface-2/40',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-[15px]',
                      applied
                        ? 'bg-accent text-accent-fg'
                        : o.isPrize
                          ? 'bg-accent-soft text-accent'
                          : 'bg-surface text-accent',
                    )}
                    aria-hidden="true"
                  >
                    {o.isPrize ? '🎁' : <Icon name="tag" size={14} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-fg">
                      {o.title}
                    </p>
                    <p className="truncate text-[11.5px] text-muted">
                      {o.code ? o.code : o.isPrize ? 'Won on Spin' : 'Offer'}
                      {o.minOrder > 0 ? ` · Min. ${formatMoney(o.minOrder, currency)}` : ''}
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
                      'shrink-0 rounded-pill px-2.5 py-1 text-[12px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50',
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
            className="mt-3 flex items-center gap-3 rounded-control border border-accent/35 bg-accent-soft/60 px-3 py-2.5 transition active:scale-[0.99]"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-accent text-[16px] text-accent-fg"
              aria-hidden="true"
            >
              🎯
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-fg">Spin to Win a discount</p>
              <p className="text-[11.5px] text-muted">Try your luck — your cart stays saved</p>
            </div>
            <Icon name="chevron-right" size={16} className="shrink-0 text-accent" />
          </Link>
        )}
      </section>

      <BillSummary
        quote={quote}
        loading={loading}
        fallbackSubtotal={subtotal}
        currency={currency}
      />

      {blocked.length > 0 && (
        <p className="mx-4 mt-4 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[13px] text-danger">
          <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
          {blocked.join(', ')} just went off the menu. Remove{' '}
          {blocked.length === 1 ? 'it' : 'them'} to continue.
        </p>
      )}

      {/* Sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-app items-center gap-4">
          <div className="leading-tight">
            <p className="text-[11px] text-muted">{tableLabel ?? 'Total'}</p>
            <p className="text-[18px] font-bold tabular-nums">
              {formatMoney(quote?.total ?? subtotal, currency)}
            </p>
          </div>
          <Button
            size="lg"
            onClick={() => router.push('/checkout')}
            disabled={blocked.length > 0}
            className="flex-1 rounded-pill"
          >
            Confirm order <Icon name="arrow-right" size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}
