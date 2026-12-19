'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandMark } from './brand-mark';

const LINKS = [
  { href: '/', label: 'Restaurants' },
  { href: '/signups', label: 'Signup requests' },
  { href: '/payments', label: 'Payments' },
  { href: '/activity', label: 'Activity' },
];

export function ConsoleNav({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold">
          <BrandMark size={32} />
          <span>
            Regulr <span className="font-medium text-muted">console</span>
          </span>
        </Link>
        <nav className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? 'page' : undefined}
              className={clsx(
                'rounded-control px-3 py-1.5 text-[14.5px] font-medium',
                pathname === l.href ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink',
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-[14px]">
          <span className="hidden text-muted sm:inline">{email}</span>
          <button
            className="rounded-control px-2 py-1 font-semibold text-muted hover:text-bad"
            onClick={async () => {
              await fetch('/api/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
