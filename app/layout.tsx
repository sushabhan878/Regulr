import type { Metadata, Viewport } from 'next';
import { getRestaurant } from '@/lib/data/restaurant';
import { accentOverride } from '@/lib/theme';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const r = await getRestaurant().catch(() => null);
  const name = r?.name ?? 'Restaurant Menu';
  return {
    title: { default: name, template: `%s · ${name}` },
    description:
      r?.tagline ?? 'Scan, browse the menu and order from your table.',
    applicationName: name,
    manifest: '/manifest.webmanifest',
    appleWebApp: { capable: true, title: name, statusBarStyle: 'default' },
    formatDetection: { telephone: false },
    robots: { index: true, follow: true },
    openGraph: {
      title: name,
      description: r?.tagline ?? 'Order from your table.',
      images: r?.coverUrl ? [r.coverUrl] : undefined,
      type: 'website',
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf5ec' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0b0f' },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // One read, cached and tagged: the theme the owner picked in Appearance.
  const r = await getRestaurant().catch(() => null);

  return (
    <html
      lang="en"
      data-theme={r?.theme ?? 'classic_warm'}
      style={accentOverride(r?.accentColor ?? null)}
      suppressHydrationWarning
    >
      {/*
        Security suites and similar extensions stamp their own attributes onto
        <body> before React hydrates (Bitdefender writes bis_register and
        __processed_<uuid>__). That is a difference React cannot know about, so
        it is told not to treat this element's attributes as a mismatch.
      */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
