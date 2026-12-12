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
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 px-3">
      <Link
        href="/cart"
        className="pointer-events-auto mx-auto flex max-w-app items-center justify-between gap-3 rounded-control bg-accent px-4 py-3 text-accent-fg shadow-float active:scale-[0.99]"
      >
        <span className="flex items-center gap-2.5">
          <span className="relative flex h-8 w-8 items-center justify-center rounded-pill bg-black/15">
            <Icon name="cart" size={17} />
          </span>
          <span className="text-left leading-tight">
            <span className="block text-[11px] opacity-85">
              {count} item{count === 1 ? '' : 's'}
            </span>
            <span className="block text-[15px] font-bold">
              {formatMoney(subtotal, currency)}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-1 text-sm font-bold">
          View cart
          <Icon name="arrow-right" size={16} />
        </span>
      </Link>
    </div>
  );
}
