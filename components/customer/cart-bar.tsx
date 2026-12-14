'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { formatMoney } from '@/lib/money';
import { Icon } from '@/components/ui/icon';
import { useCart } from './cart-provider';

/** Floating cart bar: visible on every tab except the cart and checkout. */
export function CartBar({ currency }: { currency: string }) {
  const { count, subtotal, ready } = useCart();
  const pathname = usePathname();

  const hidden =
    !ready ||
    count === 0 ||
    pathname.startsWith('/cart') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/order/');

  if (hidden) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom))] z-40 px-3">
      <Link
        href="/cart"
        className="pointer-events-auto mx-auto flex max-w-app animate-slide-up items-center justify-between gap-3 rounded-pill bg-accent py-2.5 pl-2.5 pr-5 text-accent-fg shadow-float transition-transform active:scale-[0.98]"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-pill bg-black/15 text-[14px] font-bold tabular-nums">
            {count}
          </span>
          <span className="text-left leading-tight">
            <span className="block text-[11px] font-medium opacity-85">
              {count} item{count === 1 ? '' : 's'} added
            </span>
            <span className="block text-[16px] font-bold tabular-nums">
              {formatMoney(subtotal, currency)}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-[15px] font-bold">
          View cart
          <Icon name="arrow-right" size={17} />
        </span>
      </Link>
    </div>
  );
}
