'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatMoney } from '@/lib/money';
import { formatTime } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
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
  items: { id: string; nameSnapshot: string; priceSnapshot: number; quantity: number; note: string | null }[];
  currency: string;
};

const FLOW: { status: OrderStatus; label: string; hint: string }[] = [
  { status: 'new', label: 'Order placed', hint: 'The kitchen has your order' },
  { status: 'preparing', label: 'Preparing', hint: 'Your food is being cooked' },
  { status: 'ready', label: 'Ready', hint: 'Coming to your table' },
  { status: 'served', label: 'Served', hint: 'Enjoy your meal' },
];

export function OrderStatusView({
  initial,
  billEmail,
}: {
  initial: OrderPayload;
  billEmail?: string | null;
}) {
  const [order, setOrder] = useState(initial);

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
  const activeIndex = FLOW.findIndex((s) => s.status === order.status);

  return (
    <div className="pb-10">
      <section className="px-4 pt-5 text-center">
        <span
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-pill ${
            cancelled ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'
          }`}
        >
          <Icon name={cancelled ? 'x' : 'check'} size={30} strokeWidth={3} />
        </span>
        <h1 className="mt-3 text-xl font-bold">
          {cancelled ? 'Order cancelled' : 'Order confirmed'}
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          #{order.orderNumber}
          {order.tableNumber ? ` · Table ${order.tableNumber}` : ''} ·{' '}
          {formatTime(order.createdAt)}
        </p>
        {billEmail && !cancelled && (
          <p className="mx-auto mt-3 inline-flex max-w-full items-center gap-2 rounded-pill bg-surface-2 px-3.5 py-1.5 text-[12.5px] text-muted">
            <Icon name="note" size={14} className="shrink-0" />
            <span className="truncate">
              Bill emailed to <b className="font-semibold text-fg">{billEmail}</b>
            </span>
          </p>
        )}
      </section>

      {!cancelled && (
        <ol className="mx-4 mt-6 space-y-0">
          {FLOW.map((step, i) => {
            const done = i <= activeIndex;
            const current = i === activeIndex;
            return (
              <li key={step.status} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-pill text-[11px] font-bold ${
                      done ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-muted'
                    } ${current ? 'ring-4 ring-accent/20' : ''}`}
                  >
                    {done ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}
                  </span>
                  {i < FLOW.length - 1 && (
                    <span
                      className={`w-0.5 flex-1 ${
                        i < activeIndex ? 'bg-accent' : 'bg-border'
                      }`}
                      style={{ minHeight: 26 }}
                    />
                  )}
                </div>
                <div className="pb-5">
                  <p
                    className={`text-[15px] font-semibold ${
                      done ? 'text-fg' : 'text-muted'
                    }`}
                  >
                    {step.label}
                  </p>
                  {current && (
                    <p className="text-[12.5px] text-muted">{step.hint}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <section className="mx-4 mt-2 overflow-hidden rounded-card border border-border bg-surface shadow-card">
        <h2 className="border-b border-border px-4 py-3 text-[13px] font-bold uppercase tracking-wide text-muted">
          Your order
        </h2>
        <ul className="divide-y divide-border">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-baseline gap-3 px-4 py-2.5">
              <span className="text-[13px] font-bold tabular-nums text-muted">
                {item.quantity}×
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px]">
                  {item.nameSnapshot}
                </span>
                {item.note && (
                  <span className="block truncate text-[12px] text-muted">
                    {item.note}
                  </span>
                )}
              </span>
              <span className="text-[14px] tabular-nums">
                {formatMoney(item.priceSnapshot * item.quantity, order.currency)}
              </span>
            </li>
          ))}
        </ul>

        <div className="space-y-1 border-t border-border px-4 py-3 text-[14px]">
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
          <div className="flex items-baseline justify-between border-t border-border pt-2 text-[15px] font-bold">
            <span>To pay at the counter</span>
            <span className="tabular-nums">
              {formatMoney(order.total, order.currency)}
            </span>
          </div>
        </div>
      </section>

      {order.note && (
        <p className="mx-4 mt-3 rounded-control bg-surface-2 p-3 text-[13px] text-muted">
          <strong className="font-semibold text-fg">Your note:</strong> {order.note}
        </p>
      )}

      <div className="mt-6 flex gap-2 px-4">
        <Link href="/" className="btn-secondary flex-1 rounded-pill">
          Order more
        </Link>
        <Link href="/games" className="btn-primary flex-1 rounded-pill">
          <Icon name="gamepad" size={16} /> Play while you wait
        </Link>
      </div>

      <p className="mt-4 px-4 text-center text-[12px] text-muted">
        This page updates on its own. Keep it open to follow your order.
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
      <span className={tone === 'success' ? 'text-success' : 'text-muted'}>
        {label}
      </span>
      <span
        className={`tabular-nums ${tone === 'success' ? 'font-semibold text-success' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}
