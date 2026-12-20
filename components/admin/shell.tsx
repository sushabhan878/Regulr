'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { warmScreen } from '@/lib/admin/client';
import { cn } from '@/lib/utils';
import { BrandMark } from '@/components/ui/brand-mark';
import { Icon, type IconName } from '@/components/ui/icon';
import { brand } from '@/lib/brand';

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/admin', label: 'Overview', icon: 'grid' },
  { href: '/admin/orders', label: 'Orders', icon: 'list' },
  { href: '/admin/menu', label: 'Menu', icon: 'utensils' },
  { href: '/admin/offers', label: 'Offers', icon: 'tag' },
  { href: '/admin/customers', label: 'Customers', icon: 'users' },
  { href: '/admin/tables', label: 'Tables & QR', icon: 'qr' },
  { href: '/admin/appearance', label: 'Appearance', icon: 'palette' },
  { href: '/admin/games', label: 'Games', icon: 'gamepad' },
  { href: '/admin/profile', label: 'Profile', icon: 'store' },
  { href: '/admin/website', label: 'Customize your website', icon: 'external-link' },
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
  const [mode, setMode] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('regulr-admin-mode');
      if (saved === 'light' || saved === 'dark') setMode(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const isLight = mode === 'light';
    document.documentElement.style.background = isLight ? '#f7f5f2' : '#0c0a08';
    document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isLight ? '#f7f5f2' : '#0c0a08');
  }, [mode]);

  function toggleMode() {
    const next = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    try {
      localStorage.setItem('regulr-admin-mode', next);
    } catch {
      // Ignore storage errors
    }
  }

  // The tab just clicked, highlighted at once rather than when the new screen
  // arrives. Cleared once the address has caught up (or the click led
  // nowhere new), so the pathname stays the source of truth.
  const [clicked, setClicked] = useState<string | null>(null);
  useEffect(() => setClicked(null), [pathname]);

  const current = clicked ?? pathname;
  const isActive = (href: string) =>
    current === href || (href !== '/admin' && current.startsWith(`${href}/`));

  async function signOut() {
    setSigningOut(true);
    await fetch('/api/admin/logout', { method: 'POST' });
    router.replace('/admin/login');
  }

  const nav = (
    <nav className="flex flex-col gap-0.5 p-2" aria-label="Dashboard">
      {NAV.filter((item) => {
        if (role === 'staff') return item.href === '/admin/orders';
        if (item.href === '/admin/profile') return role === 'owner';
        if (item.href === '/admin/website') return showWebsiteEditor;
        return true;
      }).map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={(e) => {
            setDrawer(false);
            // A modified click opens a new tab; this one is not navigating.
            if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && e.button === 0) {
              setClicked(item.href);
              if (item.href !== pathname) warmScreen(item.href);
            }
          }}
          aria-current={isActive(item.href) ? 'page' : undefined}
          className={cn(
            'relative flex items-center gap-2.5 rounded-control px-3 py-2.5 text-[15px] font-medium',
            isActive(item.href)
              ? 'bg-accent text-accent-fg'
              : 'text-muted hover:bg-surface-2 hover:text-fg',
          )}
        >
          <PendingDot />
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
      data-theme={mode === 'light' ? 'regulr-light' : 'regulr'}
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
            {role === 'owner' ? (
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
                    {adminName ? adminEmail : 'Owner'}
                  </span>
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-2 rounded-control px-1 py-1">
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
              </div>
            )}
            <button
              type="button"
              onClick={toggleMode}
              className="mt-2 flex w-full items-center gap-2 rounded-control px-2 py-2 text-[14.5px] font-medium text-muted hover:bg-surface-2 hover:text-fg"
            >
              <Icon name={mode === 'dark' ? 'sun' : 'moon'} size={16} />
              {mode === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              onClick={signOut}
              disabled={signingOut}
              className="mt-1 flex w-full items-center gap-2 rounded-control px-2 py-2 text-[14.5px] font-medium text-muted hover:bg-surface-2 hover:text-danger"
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
                  type="button"
                  onClick={toggleMode}
                  className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-[14.5px] font-medium text-muted hover:bg-surface-2 hover:text-fg"
                >
                  <Icon name={mode === 'dark' ? 'sun' : 'moon'} size={16} />
                  {mode === 'dark' ? 'Light mode' : 'Dark mode'}
                </button>
                <button
                  onClick={signOut}
                  className="mt-1 flex w-full items-center gap-2 rounded-control px-2 py-2 text-[14.5px] font-medium text-danger"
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
            <BrandMark size={30} glow={false} />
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

          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

/**
 * A small pulsing dot on a tab whose screen is still on its way. Usually the
 * section's skeleton appears first and this never shows; it covers the case
 * where the click beats the prefetch, so the click is never met with nothing.
 */
function PendingDot() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute left-1 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-pill bg-current transition-opacity',
        pending ? 'animate-pulse opacity-80' : 'opacity-0',
      )}
    />
  );
}

function Brand({ name }: { name: string }) {
  return (
    <div className="flex h-[76px] shrink-0 items-center gap-2.5 border-b border-border px-4">
      <BrandMark size={36} />
      <span className="min-w-0">
        <span className="block font-heading text-[17px] font-bold leading-tight tracking-tight">
          {brand.name}
        </span>
        <span className="block truncate text-[12.5px] text-muted">{name}</span>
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
