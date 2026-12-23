import { ConsoleNav } from '@/components/nav';
import { ToastProvider } from '@/components/ui';
import { requireOperator } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const op = await requireOperator();
  return (
    <ToastProvider>
      <ConsoleNav email={op.email} />
      <main className="console-content lg:ml-64">
        <div className="mx-auto max-w-[1560px] px-4 py-5 sm:p-6 xl:p-8">{children}</div>
      </main>
    </ToastProvider>
  );
}
