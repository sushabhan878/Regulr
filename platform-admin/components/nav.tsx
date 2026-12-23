'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { BrandMark } from './brand-mark';
import { ConsoleIcon } from './console-icon';

const LINKS = [
  { href: '/', label: 'Restaurants', icon: 'restaurants' },
  { href: '/signups', label: 'Signup requests', icon: 'signups' },
  { href: '/payments', label: 'Payments', icon: 'payments' },
  { href: '/activity', label: 'Activity', icon: 'activity' },
] as const;

export function ConsoleNav({ email }: { email: string }) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const brand = (
    <Link href="/" onClick={() => drawer.current?.close()} className="flex items-center gap-2.5">
      <BrandMark size={36} />
      <span className="font-bold leading-tight tracking-tight">Regulr
        <span className="block text-xs font-medium tracking-normal text-muted">Super admin</span>
      </span>
    </Link>
  );
  const sidebar = (
    <>
      <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-line px-4">
        {brand}
        <button className="rounded-control p-3 lg:hidden" aria-label="Close navigation" onClick={() => drawer.current?.close()}>
          <ConsoleIcon name="close" />
        </button>
      </div>
      <nav aria-label="Super admin" className="flex-1 space-y-1 p-2">
        {LINKS.map(({ href, label, icon }) => (
          <Link key={href} href={href} onClick={() => drawer.current?.close()}
            aria-current={pathname === href ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-control px-3 py-3 text-[15px] font-medium transition-colors ${
              pathname === href ? 'bg-accent text-accent-ink' : 'text-muted hover:bg-white/5 hover:text-ink'
            }`}>
            <ConsoleIcon name={icon} />{label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-2.5 px-2 pb-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft font-bold uppercase text-accent">{email[0]}</span>
          <span className="min-w-0 text-sm font-semibold">Platform operator
            <span title={email} className="block truncate text-xs font-normal text-muted">{email}</span>
          </span>
        </div>
        <button className="flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/5 hover:text-bad"
          onClick={async () => {
            await fetch('/api/logout', { method: 'POST' });
            window.location.href = '/login';
          }}>
          <ConsoleIcon name="logout" /> Sign out
        </button>
      </div>
    </>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col overflow-y-auto border-r border-line bg-surface lg:flex">{sidebar}</aside>
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-surface px-3 py-2.5 lg:hidden">
        <button aria-label="Open navigation" aria-haspopup="dialog" className="rounded-control p-3" onClick={() => drawer.current?.showModal()}>
          <ConsoleIcon name="menu" />
        </button>
        {brand}
      </header>
      <dialog ref={drawer} aria-label="Navigation" className="m-0 h-dvh max-h-none w-72 max-w-[90vw] bg-surface text-ink backdrop:bg-black/60"
        onClick={e => { if (e.target === e.currentTarget) drawer.current?.close(); }}>
        <div className="flex min-h-full flex-col">{sidebar}</div>
      </dialog>
    </>
  );
}
