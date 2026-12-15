import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@/components/ui/toast';
// Only the dashboard loads these, so the guest app keeps its system-font budget.
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/dm-sans';
import './admin.css';

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0c0a08',
};

/** The page behind the dashboard, so overscroll is dark too. */
const PAGE_CSS = 'html{background:#0c0a08;color-scheme:dark}';

/**
 * The dashboard always renders in Regulr's own token set, so changing the
 * guest theme never changes the admin. The inner div re-declares the tokens,
 * which CSS custom properties happily inherit.
 */
export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div data-theme="regulr" className="min-h-dvh bg-surface-2 text-fg">
      <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />
      <ToastProvider>{children}</ToastProvider>
    </div>
  );
}
