import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LandingMotion } from '@/components/landing/motion';
import { Icon } from '@/components/ui/icon';
import { brand } from '@/lib/brand';
import { landingAllowedHere, landingHref } from '@/lib/platform/landing';
// Only this route loads these, so the guest app keeps its system-font budget.
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces/wght-italic.css';
import './landing.css';

export const metadata: Metadata = {
  title: { absolute: `${brand.name} · QR menus, ordering and repeat guests for restaurants` },
  description:
    'A QR menu guests order from at the table, verified customer lists, offers, games and a website, in one dashboard.',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0c0a08',
};

export const dynamic = 'force-dynamic';

const PAGE_CSS =
  'html{background:#0c0a08;color-scheme:dark;scroll-behavior:smooth;scroll-padding-top:104px}';

/**
 * The marketing side, served on the bare platform domain (see middleware).
 * It has its own dark look (landing.css), which re-declares the design
 * tokens under .lp so shared components follow along.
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
  const links = [
    { href: features, label: 'Features' },
    { href: how, label: 'How it works' },
    { href: pricing, label: 'Pricing' },
    { href: faq, label: 'FAQ' },
  ];

  return (
    <div className="lp min-h-dvh bg-bg text-fg">
      {/* The page behind .lp, so overscroll is dark too. A plain rule rather than html:has(.lp), which is re-checked on every DOM change. */}
      <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />
      <LandingMotion />

      <header className="lp-nav">
        <div className="lp-nav-in">
          <Link href={home} className="flex items-center gap-2.5 font-heading text-[19px] font-bold tracking-tight">
            <span className="lp-logo-mark">
              <Icon name="qr" size={17} strokeWidth={2.4} />
            </span>
            {brand.name}
          </Link>
          <nav className="mx-auto hidden items-center gap-7 md:flex">
            {links.map((l) => (
              <a key={l.label} href={l.href} className="lp-link">
                {l.label}
              </a>
            ))}
          </nav>
          <Link href={signup} className="lp-btn lp-btn-primary lp-btn-sm ml-auto md:ml-0">
            Get started
          </Link>
        </div>
      </header>

      {children}

      <footer className="relative overflow-hidden border-t border-white/[0.08]">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 pb-10 pt-14 sm:px-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Link href={home} className="flex items-center gap-2.5 font-heading text-[19px] font-bold tracking-tight">
              <span className="lp-logo-mark">
                <Icon name="qr" size={17} strokeWidth={2.4} />
              </span>
              {brand.name}
            </Link>
            <p className="mt-4 text-[15px] leading-relaxed text-muted">
              QR menus, table ordering and repeat guests for restaurants, cafés and bars.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-10 gap-y-3 text-[15px] text-muted">
            {links.map((l) => (
              <a key={l.label} href={l.href} className="transition-colors hover:text-fg">
                {l.label}
              </a>
            ))}
            <Link href={signup} className="font-semibold text-accent transition-colors hover:text-fg">
              Get started
            </Link>
          </div>
        </div>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 pb-8 text-[13.5px] text-muted sm:px-8">
          <span>© {year} {brand.name}</span>
          {brand.contactEmail && (
            <a href={`mailto:${brand.contactEmail}`} className="transition-colors hover:text-fg">
              {brand.contactEmail}
            </a>
          )}
        </div>
        <p className="lp-wordmark" aria-hidden="true">
          {brand.name}
        </p>
      </footer>
    </div>
  );
}
