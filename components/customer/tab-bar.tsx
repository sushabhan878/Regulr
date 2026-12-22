'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from '@/components/ui/icon';
import { useCart } from './cart-provider';

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Menu', icon: 'utensils' },
  { href: '/offers', label: 'Offers', icon: 'tag' },
  { href: '/games', label: 'Games', icon: 'gamepad' },
];

function PendingTab() {
  const { pending } = useLinkStatus();
  return pending ? <span className="guest-progress" role="status" aria-label="Loading" /> : null;
}

/** Hidden in the cart and at checkout, which carry their own bottom action. */
export function TabBar() {
  const pathname = usePathname();
  const { count } = useCart();

  if (pathname.startsWith('/cart') || pathname.startsWith('/checkout')) return null;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md shadow-[0_-6px_24px_rgb(0_0_0/0.04)]"
    >
      <ul className="mx-auto flex max-w-app items-stretch px-2">
        {TABS.map((tab) => {
          const active =
            tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                prefetch={active || tab.href === '/offers' ? false : true}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'guest-tab relative flex min-h-[64px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
                  active ? 'text-accent' : 'text-muted',
                )}
              >
                <span
                  className={cn(
                    'relative flex h-8 w-14 items-center justify-center rounded-pill transition-colors',
                    active && 'bg-accent-soft',
                  )}
                >
                  <Icon name={tab.icon} size={21} strokeWidth={active ? 2.3 : 1.9} />
                  {tab.href === '/' && count > 0 && (
                    <span className="absolute -top-1 right-1.5 min-w-[17px] rounded-pill bg-accent px-1 text-center text-[10px] font-bold leading-[17px] text-accent-fg ring-2 ring-surface">
                      {count}
                    </span>
                  )}
                </span>
                {tab.label}<PendingTab />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
