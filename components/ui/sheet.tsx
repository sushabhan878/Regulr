'use client';

import { cn } from '@/lib/utils';
import { Icon } from './icon';
import { useDialog } from './use-dialog';

/**
 * Mobile bottom sheet. Closes on Escape and on a backdrop tap; the focus and
 * scroll behaviour is shared with Modal in `useDialog`.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const panelRef = useDialog(open, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 animate-fade-in bg-black/50"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'relative z-10 max-h-[88dvh] w-full max-w-app animate-slide-up overflow-y-auto',
          'rounded-t-card bg-surface pb-[max(env(safe-area-inset-bottom),16px)] outline-none',
          className,
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur">
          <h2 className="truncate text-base font-bold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="tap -mr-2 flex items-center justify-center rounded-pill p-2 text-muted"
          >
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
