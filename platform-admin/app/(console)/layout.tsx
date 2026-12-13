import { ConsoleNav } from '@/components/nav';
import { ToastProvider } from '@/components/ui';
import { requireOperator } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const op = await requireOperator();
  return (
    <ToastProvider>
      <ConsoleNav email={op.email} />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </ToastProvider>
  );
}
