import { CartProvider } from '@/components/customer/cart-provider';
import { CartBar } from '@/components/customer/cart-bar';
import { TabBar } from '@/components/customer/tab-bar';
import { ToastProvider } from '@/components/ui/toast';

export function CustomerFrame({ children, currency }: {
  children: React.ReactNode;
  currency: string;
}) {
  return (
    <CartProvider>
      <ToastProvider>
        <div
          className="mx-auto flex min-h-dvh max-w-app flex-col"
          style={{ ['--toast-offset' as string]: '140px' }}
        >
          <main className="flex-1 pb-[calc(76px+env(safe-area-inset-bottom))]">
            {children}
          </main>
          <CartBar currency={currency} />
          <TabBar />
        </div>
      </ToastProvider>
    </CartProvider>
  );
}
