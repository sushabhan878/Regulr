'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ACTIVE_ORDER_EVENT,
  ACTIVE_ORDER_KEY,
  clearActiveOrder,
  readActiveOrder,
  saveActiveOrder,
  type ActiveOrderSession,
} from '@/lib/active-order';
import { Icon } from '@/components/ui/icon';
import type { OrderStatus } from '@/db/schema';

const STATUS_SHORT: Record<OrderStatus, string> = {
  new: 'Placed',
  preparing: 'Cooking',
  ready: 'Ready!',
  served: 'Served',
  cancelled: 'Cancelled',
};

/**
 * Floating side bubble (Grammarly-style) anchored to the right edge of the
 * guest app whenever an order has been placed in the last 3 hours.
 *
 * Tapping it jumps straight back to `/order/[id]` so guests can always find
 * their live order status after navigating to Menu, Offers, or Games.
 */
export function ActiveOrderWidget() {
  const pathname = usePathname();
  const [active, setActive] = useState<ActiveOrderSession | null>(null);

  useEffect(() => {
    const sync = () => setActive(readActiveOrder());
    sync();

    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_ORDER_KEY || e.key === null) sync();
    };
    window.addEventListener(ACTIVE_ORDER_EVENT, sync);
    window.addEventListener('storage', onStorage);

    // Automatically vanish once the 3-hour window expires.
    const expiryTimer = window.setInterval(sync, 30_000);

    return () => {
      window.removeEventListener(ACTIVE_ORDER_EVENT, sync);
      window.removeEventListener('storage', onStorage);
      clearInterval(expiryTimer);
    };
  }, []);

  // Lightly refresh status while the guest browses other tabs.
  useEffect(() => {
    if (!active) return;
    if (active.status === 'served' || active.status === 'cancelled') return;
    if (pathname === `/order/${active.id}`) return;

    const tick = async () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      try {
        const res = await fetch(`/api/orders/${active.id}`, { cache: 'no-store' });
        if (res.status === 404 || res.status === 401) {
          clearActiveOrder();
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          id: string;
          orderNumber: string;
          status: OrderStatus;
          createdAt: string;
        };
        if (data.status !== active.status) {
          saveActiveOrder(data);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const id = window.setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, [active, pathname]);

  // Hide when expired, missing, or already viewing this order's tracking page.
  if (!active || pathname === `/order/${active.id}`) return null;

  const isLive = active.status === 'new' || active.status === 'preparing' || active.status === 'ready';
  const isReady = active.status === 'ready';
  const isCancelled = active.status === 'cancelled';

  return (
    <Link
      href={`/order/${active.id}`}
      aria-label={`Track order #${active.orderNumber} (${STATUS_SHORT[active.status]})`}
      className={`fixed right-0 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center gap-1 rounded-l-2xl border border-r-0 px-2.5 py-3 shadow-float backdrop-blur transition-transform duration-200 hover:-translate-x-0.5 active:scale-95 ${
        isReady
          ? 'border-success/50 bg-success text-white'
          : isCancelled
            ? 'border-danger/40 bg-surface text-danger'
            : 'border-accent/40 bg-accent text-accent-fg'
      }`}
    >
      <span className="relative flex h-6 w-6 items-center justify-center">
        {isLive && (
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-ping rounded-full bg-current opacity-25"
          />
        )}
        <Icon name={isReady ? 'bell' : isCancelled ? 'alert' : 'utensils'} size={16} />
      </span>
      <span className="text-[10px] font-bold uppercase tracking-wider [writing-mode:horizontal-tb]">
        {STATUS_SHORT[active.status]}
      </span>
      <span className="text-[9.5px] font-medium tabular-nums opacity-85">
        #{active.orderNumber.slice(-3)}
      </span>
    </Link>
  );
}
