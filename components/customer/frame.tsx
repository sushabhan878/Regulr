import { ActiveOrderWidget } from '@/components/customer/active-order-widget';
import { AppearancePreviewBridge } from '@/components/customer/appearance-preview';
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
      {/* The toast stack is rendered by ToastProvider itself, so the offset
          is set above it for the stack to inherit: clear of the bottom bars. */}
      <div className="contents" style={{ ['--toast-offset' as string]: '150px' }}>
      <ToastProvider>
        <div className="guest-app mx-auto flex min-h-dvh max-w-app flex-col">
          <main className="flex-1 pb-[calc(150px+env(safe-area-inset-bottom))]">
            {children}
          </main>
          <ActiveOrderWidget />
          <CartBar currency={currency} />
          <TabBar />
          {/* Inert unless framed by the dashboard's Appearance preview. */}
          <AppearancePreviewBridge />
        </div>
      </ToastProvider>
      </div>
    </CartProvider>
  );
}
