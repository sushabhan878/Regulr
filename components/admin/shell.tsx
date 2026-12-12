'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from '@/components/ui/icon';

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/admin', label: 'Overview', icon: 'grid' },
  { href: '/admin/orders', label: 'Orders', icon: 'list' },
  { href: '/admin/menu', label: 'Menu', icon: 'utensils' },
  { href: '/admin/offers', label: 'Offers', icon: 'tag' },
  { href: '/admin/customers', label: 'Customers', icon: 'users' },
  { href: '/admin/tables', label: 'Tables & QR', icon: 'qr' },
  { href: '/admin/appearance', label: 'Appearance', icon: 'palette' },
  { href: '/admin/website', label: 'Customize your website', icon: 'external-link' },
  { href: '/admin/games', label: 'Games', icon: 'gamepad' },
  { href: '/admin/profile', label: 'Profile', icon: 'store' },
];

export type ShellRestaurant = { id: string; name: string };

export function AdminShell({
  restaurantName,
  adminEmail,
  adminName,
  role,
  currentRestaurantId,
  restaurants,
  openOrders,
  guestUrl,
  showWebsiteEditor,
  children,
}: {
  restaurantName: string;
  adminEmail: string;
  adminName?: string | null;
  role?: 'owner' | 'manager' | 'staff';
  currentRestaurantId?: string;
  restaurants?: ShellRestaurant[];
  openOrders: number;
  guestUrl: string;
  showWebsiteEditor: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isActive = (href: string) =>
    pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`));

  async function signOut() {
    setSigningOut(true);
    await fetch('/api/admin/logout', { method: 'POST' });
    router.replace('/admin/login');
  }

  const nav = (
    <nav className="flex flex-col gap-0.5 p-2" aria-label="Dashboard">
      {NAV.filter((item) => item.href !== '/admin/website' || showWebsiteEditor).map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setDrawer(false)}
          aria-current={isActive(item.href) ? 'page' : undefined}
          className={cn(
            'flex items-center gap-2.5 rounded-control px-3 py-2.5 text-[15px] font-medium',
            isActive(item.href)
              ? 'bg-accent text-accent-fg'
              : 'text-muted hover:bg-surface-2 hover:text-fg',
          )}
        >
          <Icon name={item.icon} size={17} />
          <span className="flex-1">{item.label}</span>
          {item.href === '/admin/orders' && openOrders > 0 && (
            <span
              className={cn(
                'rounded-pill px-1.5 text-[12px] font-bold',
                isActive(item.href)
                  ? 'bg-black/20'
                  : 'bg-danger text-white',
              )}
            >
              {openOrders}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );

  return (
    // The shell owns the viewport and never scrolls. The sidebar stays put and
    // only <main> scrolls, so the navigation is always one click away however
    // far down a long list of orders or dishes someone is.
    <div
      data-theme="minimal_fresh"
      className="admin-ui flex h-dvh overflow-hidden bg-surface-2 text-fg"
    >
      <div className="flex h-full w-full">
        {/* Desktop sidebar */}
        <aside className="hidden h-full w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
          <Brand name={restaurantName} />
          {restaurants && restaurants.length > 1 && currentRestaurantId && (
            <RestaurantSwitcher
              current={currentRestaurantId}
              options={restaurants}
            />
          )}
          <div className="hide-scrollbar flex-1 overflow-y-auto">{nav}</div>
          <div className="border-t border-border p-3">
            <Link
              href="/admin/profile#account"
              className="flex items-center gap-2 rounded-control px-1 py-1 hover:bg-surface-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-accent-soft text-[13px] font-bold text-accent">
                {(adminName || adminEmail).slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold leading-tight">
                  {adminName || adminEmail}
                </span>
                <span className="block truncate text-[12.5px] text-muted">
                  {adminName ? adminEmail : role ? ROLE_LABEL[role] : 'Signed in'}
                </span>
              </span>
            </Link>
            <button
              onClick={signOut}
              disabled={signingOut}
              className="mt-2 flex w-full items-center gap-2 rounded-control px-2 py-2 text-[14.5px] font-medium text-muted hover:bg-surface-2 hover:text-danger"
            >
              <Icon name="logout" size={16} /> Sign out
            </button>
            <Link
              href={guestUrl}
              target="_blank"
              className="mt-1 flex w-full items-center gap-2 rounded-control px-2 py-2 text-[14.5px] font-medium text-muted hover:bg-surface-2 hover:text-fg"
            >
              <Icon name="external-link" size={16} /> View guest app
            </Link>
          </div>
        </aside>

        {/* Mobile drawer */}
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              aria-label="Close menu"
              onClick={() => setDrawer(false)}
              className="absolute inset-0 bg-black/40"
            />
            <aside className="relative z-10 flex h-full w-72 flex-col bg-surface">
              <Brand name={restaurantName} />
              <div className="hide-scrollbar flex-1 overflow-y-auto">{nav}</div>
              <div className="border-t border-border p-3">
                <button
                  onClick={signOut}
                  className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-[14.5px] font-medium text-danger"
                >
                  <Icon name="logout" size={16} /> Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        <div className="flex h-full min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-3 py-2.5 lg:hidden">
            <button
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
              className="tap flex h-10 w-10 items-center justify-center rounded-control"
            >
              <Icon name="menu" size={20} />
            </button>
            <span className="truncate font-bold">{restaurantName}</span>
            <Link
              href={guestUrl}
              target="_blank"
              className="ml-auto flex h-10 w-10 items-center justify-center rounded-control text-muted"
              aria-label="View guest app"
            >
              <Icon name="external-link" size={18} />
            </Link>
          </header>

          <main className="scrollbar-slim min-w-0 flex-1 overflow-y-auto overscroll-contain">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

function Brand({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-border px-4 py-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-control bg-accent text-accent-fg">
        <Icon name="utensils" size={17} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[15.5px] font-bold leading-tight">
          {name}
        </span>
        <span className="block text-[12px] text-muted">Owner dashboard</span>
      </span>
    </div>
  );
}

const ROLE_LABEL: Record<'owner' | 'manager' | 'staff', string> = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
};

/**
 * One login can hold several restaurants. Switching re-signs the session
 * cookie on the server, so the whole dashboard reloads against the new tenant
 * rather than trying to swap it out underneath the open page.
 */
function RestaurantSwitcher({
  current,
  options,
}: {
  current: string;
  options: ShellRestaurant[];
}) {
  const [busy, setBusy] = useState(false);

  async function pick(id: string) {
    if (id === current || busy) return;
    setBusy(true);
    const res = await fetch('/api/admin/account/switch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurantId: id }),
    });
    if (res.ok) window.location.href = '/admin';
    else setBusy(false);
  }

  return (
    <div className="border-b border-border px-3 py-2.5">
      <label
        htmlFor="shell-restaurant"
        className="mb-1 block text-[12px] font-semibold uppercase tracking-wide text-muted"
      >
        Restaurant
      </label>
      <div className="relative">
        <select
          id="shell-restaurant"
          value={current}
          disabled={busy}
          onChange={(e) => void pick(e.target.value)}
          className="field-select"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">
          <Icon name="chevron-down" size={15} />
        </span>
      </div>
    </div>
  );
}
