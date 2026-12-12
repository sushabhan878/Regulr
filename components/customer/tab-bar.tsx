'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from '@/components/ui/icon';
import { useCart } from './cart-provider';

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Menu', icon: 'utensils' },
  { href: '/offers', label: 'Offers', icon: 'tag' },
  { href: '/games', label: 'Play Games', icon: 'gamepad' },
];

export function TabBar() {
  const pathname = usePathname();
  const { count } = useCart();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul className="mx-auto flex max-w-app items-stretch">
        {TABS.map((tab) => {
          const active =
            tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-[60px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold',
                  active ? 'text-accent' : 'text-muted',
                )}
              >
                <span className="relative">
                  <Icon name={tab.icon} size={22} strokeWidth={active ? 2.4 : 1.9} />
                  {tab.href === '/' && count > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 min-w-[16px] rounded-pill bg-accent px-1 text-[10px] leading-4 text-accent-fg">
                      {count}
                    </span>
                  )}
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
