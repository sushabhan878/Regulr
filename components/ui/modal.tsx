'use client';

import { cn } from '@/lib/utils';
import { Icon } from './icon';
import { useDialog } from './use-dialog';

/** Centred dialog for the admin dashboard. */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  // Escape, a Tab trap, body-scroll lock, and focus handed back on close.
  const panelRef = useDialog(open, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 animate-fade-in bg-black/40"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-card bg-surface',
          'animate-slide-up shadow-float outline-none sm:animate-pop sm:rounded-card',
          width,
        )}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-base font-bold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="tap -mr-2 rounded-pill p-2 text-muted"
          >
            <Icon name="x" />
          </button>
        </header>
        {/* The dialog is short enough that a scrollbar only adds noise; the
            fading edge at the footer is the cue that there is more below. */}
        <div className="hide-scrollbar flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>
        {footer && (
          <footer className="flex items-center justify-end gap-2 border-t border-border bg-surface-2 px-5 py-3">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
