import type { Metadata } from 'next';
import { ToastProvider } from '@/components/ui/toast';

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

/**
 * The dashboard always renders in the Minimal Fresh token set, so changing the
 * guest theme never changes the admin. The inner div re-declares the tokens,
 * which CSS custom properties happily inherit.
 */
export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div data-theme="minimal_fresh" className="min-h-dvh bg-surface-2 text-fg">
      <ToastProvider>{children}</ToastProvider>
    </div>
  );
}
