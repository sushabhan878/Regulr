'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { saveActiveOrder } from '@/lib/active-order';
import { formatMoney } from '@/lib/money';
import { formatTime } from '@/lib/utils';
import { Icon, type IconName } from '@/components/ui/icon';
import type { OrderStatus } from '@/db/schema';

type OrderPayload = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  note: string | null;
  offerTitle: string | null;
  tableNumber: number | null;
  createdAt: string;
  items: {
    id: string;
    nameSnapshot: string;
    priceSnapshot: number;
    quantity: number;
    note: string | null;
  }[];
  currency: string;
};

const FLOW: {
  status: OrderStatus;
  short: string;
  title: string;
  hint: string;
  icon: IconName;
}[] = [
  {
    status: 'new',
    short: 'Placed',
    title: 'Order confirmed',
    hint: 'The kitchen has received your order.',
    icon: 'check',
  },
  {
    status: 'preparing',
    short: 'Preparing',
    title: 'Preparing your order',
    hint: 'Freshly cooking in the kitchen right now.',
    icon: 'flame',
  },
  {
    status: 'ready',
    short: 'Ready',
    title: 'Your order is ready',
    hint: 'Heading to your table shortly.',
    icon: 'bell',
  },
  {
    status: 'served',
    short: 'Served',
    title: 'Order served',
    hint: 'Enjoy your meal!',
    icon: 'utensils',
  },
];

export function OrderStatusView({
  initial,
  billEmail,
}: {
  initial: OrderPayload;
  billEmail?: string | null;
}) {
  const [order, setOrder] = useState(initial);

  // Persist this order in localStorage for 3 hours so the floating side widget
  // stays available whenever the guest navigates back to Menu, Offers, or Games.
  useEffect(() => {
    saveActiveOrder({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      createdAt: order.createdAt,
    });
  }, [order.id, order.orderNumber, order.status, order.createdAt]);

  // Poll while the order is still open. Stops once served or cancelled.
  useEffect(() => {
    if (order.status === 'served' || order.status === 'cancelled') return;
    const tick = async () => {
      try {
        const res = await fetch(`/api/orders/${order.id}`, { cache: 'no-store' });
        if (res.ok) setOrder(await res.json());
      } catch {
        /* retry on the next tick */
      }
    };
    const id = setInterval(tick, 10_000);
    return () => clearInterval(id);
  }, [order.id, order.status]);

  const cancelled = order.status === 'cancelled';
  const activeIndex = Math.max(0, FLOW.findIndex((s) => s.status === order.status));
  const currentStep = FLOW[activeIndex] ?? FLOW[0];
  const progressPct = cancelled ? 0 : (activeIndex / (FLOW.length - 1)) * 100;
  const isLive = !cancelled && order.status !== 'served';

  return (
    <div className="space-y-4 px-4 pb-10 pt-4">
      {/* Top bar with back link + live badge */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-muted transition hover:text-fg"
        >
          <Icon name="arrow-left" size={14} />
          Menu
        </Link>
        {isLive && (
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-success/10 px-3 py-1 text-[11.5px] font-semibold uppercase tracking-wide text-success">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            Live updates
          </span>
        )}
      </div>

      {/* Hero status card */}
      <section className="relative overflow-hidden rounded-card border border-border bg-surface p-5 text-center shadow-card">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-24 opacity-60 ${
            cancelled
              ? 'bg-gradient-to-b from-danger/15 to-transparent'
              : order.status === 'ready'
                ? 'bg-gradient-to-b from-success/20 to-transparent'
                : 'bg-gradient-to-b from-accent/15 to-transparent'
          }`}
        />

        <div className="relative">
          <span
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm ${
              cancelled
                ? 'bg-danger/15 text-danger'
                : order.status === 'ready' || order.status === 'served'
                  ? 'bg-success text-white'
                  : 'bg-accent text-accent-fg'
            }`}
          >
            <Icon
              name={cancelled ? 'x' : currentStep.icon}
              size={26}
              strokeWidth={2.6}
            />
          </span>

          <h1 className="mt-3.5 text-[22px] font-bold leading-tight tracking-tight">
            {cancelled ? 'Order cancelled' : currentStep.title}
          </h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {cancelled
              ? 'Please speak with a member of staff if you have questions.'
              : currentStep.hint}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5 text-[12px] font-medium">
            <span className="rounded-pill bg-surface-2 px-2.5 py-1 tabular-nums text-fg">
              #{order.orderNumber}
            </span>
            {order.tableNumber ? (
              <span className="rounded-pill bg-surface-2 px-2.5 py-1 text-muted">
                Table {order.tableNumber}
              </span>
            ) : null}
            <span className="rounded-pill bg-surface-2 px-2.5 py-1 tabular-nums text-muted">
              {formatTime(order.createdAt)}
            </span>
          </div>

          {billEmail && !cancelled && (
            <div className="mx-auto mt-3 inline-flex max-w-full items-center gap-1.5 rounded-pill border border-border/70 bg-bg/60 px-3 py-1 text-[12px] text-muted">
              <Icon name="note" size={13} className="shrink-0 text-accent" />
              <span className="truncate">
                Bill email: <strong className="font-semibold text-fg">{billEmail}</strong>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Modern horizontal progress tracker */}
      {!cancelled && (
        <section className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="relative flex items-center justify-between">
            {/* Track line behind steps */}
            <div className="absolute left-[12.5%] right-[12.5%] top-3.5 h-1 rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {FLOW.map((step, i) => {
              const done = i <= activeIndex;
              const current = i === activeIndex;
              return (
                <div
                  key={step.status}
                  className="relative z-10 flex w-1/4 flex-col items-center gap-1.5 text-center"
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition-all ${
                      done
                        ? 'bg-accent text-accent-fg shadow-sm'
                        : 'border border-border bg-surface text-muted'
                    } ${current ? 'ring-4 ring-accent/20' : ''}`}
                  >
                    {done ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}
                  </span>
                  <span
                    className={`text-[11px] leading-tight ${
                      current
                        ? 'font-bold text-fg'
                        : done
                          ? 'font-medium text-fg/80'
                          : 'text-muted'
                    }`}
                  >
                    {step.short}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Order receipt card */}
      <section className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted">
            Your order
          </h2>
          <span className="text-[12px] font-medium tabular-nums text-muted">
            {order.items.reduce((s, item) => s + item.quantity, 0)} item
            {order.items.reduce((s, item) => s + item.quantity, 0) === 1 ? '' : 's'}
          </span>
        </div>

        <ul className="divide-y divide-border/60">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 px-4 py-3">
              <span className="mt-0.5 flex h-6 min-w-[26px] shrink-0 items-center justify-center rounded-md bg-surface-2 px-1.5 text-[12px] font-bold tabular-nums text-fg">
                {item.quantity}×
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-medium leading-snug text-fg">
                  {item.nameSnapshot}
                </span>
                {item.note && (
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">
                    {item.note}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-[14px] font-semibold tabular-nums text-fg">
                {formatMoney(item.priceSnapshot * item.quantity, order.currency)}
              </span>
            </li>
          ))}
        </ul>

        <div className="space-y-1.5 border-t border-border/70 bg-surface-2/40 px-4 py-3.5 text-[13.5px]">
          <Row label="Item total" value={formatMoney(order.subtotal, order.currency)} />
          {order.discount > 0 && (
            <Row
              label={order.offerTitle ?? 'Discount'}
              value={`− ${formatMoney(order.discount, order.currency)}`}
              tone="success"
            />
          )}
          {order.tax > 0 && (
            <Row label="Taxes" value={formatMoney(order.tax, order.currency)} />
          )}
          <div className="flex items-baseline justify-between border-t border-border/80 pt-2.5 text-[15.5px] font-bold text-fg">
            <span>To pay at the counter</span>
            <span className="tabular-nums">
              {formatMoney(order.total, order.currency)}
            </span>
          </div>
        </div>
      </section>

      {order.note && (
        <div className="flex items-start gap-2.5 rounded-control border border-border/70 bg-surface-2/60 p-3.5 text-[13px] text-muted">
          <Icon name="note" size={15} className="mt-0.5 shrink-0 text-accent" />
          <p>
            <strong className="font-semibold text-fg">Kitchen note:</strong> {order.note}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2.5 pt-1">
        <Link href="/" className="btn-secondary flex-1 rounded-pill py-3 text-[14.5px]">
          Order more
        </Link>
        <Link href="/games" className="btn-primary flex-1 rounded-pill py-3 text-[14.5px]">
          <Icon name="gamepad" size={16} /> Play &amp; win
        </Link>
      </div>

      <p className="px-2 text-center text-[12px] leading-relaxed text-muted">
        Feel free to browse — tap the floating order pill on the right anytime in the next 3 hours to come back here.
      </p>
    </div>
  );
}

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'success';
}) {
  return (
    <div className="flex items-baseline justify-between">
      <span className={tone === 'success' ? 'font-medium text-success' : 'text-muted'}>
        {label}
      </span>
      <span
        className={`tabular-nums ${tone === 'success' ? 'font-semibold text-success' : 'text-fg'}`}
      >
        {value}
      </span>
    </div>
  );
}
