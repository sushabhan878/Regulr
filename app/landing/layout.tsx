import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/ui/icon';
import { brand } from '@/lib/brand';
import { landingAllowedHere, landingHref } from '@/lib/platform/landing';

export const metadata: Metadata = {
  title: { absolute: `${brand.name} · QR menus, ordering and repeat guests for restaurants` },
  description:
    'A QR menu guests order from at the table, verified customer lists, offers, games and a website, in one dashboard.',
  robots: { index: true, follow: true },
};

export const dynamic = 'force-dynamic';

/**
 * The marketing side, served on the bare platform domain (see middleware).
 * Uses the dashboard's token set so it looks like the product it sells.
 */
export default async function LandingLayout({ children }: { children: React.ReactNode }) {
  if (!(await landingAllowedHere())) notFound();
  const year = new Date().getFullYear();
  const [home, signup, features, how, pricing, faq] = await Promise.all([
    landingHref('/'),
    landingHref('/signup'),
    landingHref('/#features'),
    landingHref('/#how'),
    landingHref('/#pricing'),
    landingHref('/#faq'),
  ]);

  return (
    <div data-theme="minimal_fresh" className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
          <Link href={home} className="flex items-center gap-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-control bg-accent text-accent-fg">
              <Icon name="qr" size={17} />
            </span>
            {brand.name}
          </Link>
          <nav className="hidden items-center gap-5 text-[14.5px] text-muted md:flex">
            <a href={features} className="hover:text-fg">Features</a>
            <a href={how} className="hover:text-fg">How it works</a>
            <a href={pricing} className="hover:text-fg">Pricing</a>
            <a href={faq} className="hover:text-fg">FAQ</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/admin/login" className="rounded-control px-3 py-2 text-[14.5px] font-semibold text-muted hover:text-fg">
              Sign in
            </Link>
            <Link
              href={signup}
              className="rounded-control bg-accent px-4 py-2 text-[14.5px] font-semibold text-accent-fg shadow-glow"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {children}

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-8 text-[14px] text-muted sm:px-6">
          <span className="font-semibold text-fg">{brand.name}</span>
          <span>© {year}</span>
          <div className="ml-auto flex flex-wrap gap-4">
            {brand.contactEmail && (
              <a href={`mailto:${brand.contactEmail}`} className="hover:text-fg">
                {brand.contactEmail}
              </a>
            )}
            <Link href="/admin/login" className="hover:text-fg">Owner sign in</Link>
            <Link href={signup} className="hover:text-fg">Get started</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
