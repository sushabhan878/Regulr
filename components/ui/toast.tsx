'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/utils';
import { Icon } from './icon';

type Tone = 'success' | 'error' | 'info';
type Toast = { id: number; message: string; tone: Tone };

const ToastCtx = createContext<{
  toast: (message: string, tone?: Tone) => void;
}>({ toast: () => {} });

export const useToast = () => useContext(ToastCtx);

const ICONS: Record<Tone, 'check-circle' | 'alert' | 'info'> = {
  success: 'check-circle',
  error: 'alert',
  info: 'info',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);

  /** Each toast's dismissal timer, so none outlives the provider. */
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(
    () => () => {
      for (const t of timers.current) clearTimeout(t);
      timers.current.clear();
    },
    [],
  );

  const toast = useCallback((message: string, tone: Tone = 'success') => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, message, tone }]);
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, tone === 'error' ? 5000 : 3000);
    timers.current.add(timer);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--toast-offset,80px))] z-[60] flex flex-col items-center gap-2 px-4"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex w-full max-w-app animate-pop items-center gap-2.5 rounded-control px-4 py-3 text-sm font-medium shadow-float',
              t.tone === 'success' && 'bg-success text-white',
              t.tone === 'error' && 'bg-danger text-white',
              t.tone === 'info' && 'bg-fg text-bg',
            )}
          >
            <Icon name={ICONS[t.tone]} size={18} />
            <span className="flex-1">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
