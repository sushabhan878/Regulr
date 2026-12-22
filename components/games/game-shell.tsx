'use client';

import { Icon } from '@/components/ui/icon';

/** Common chrome for every game: title, score slot, restart and close. */
export function GameShell({
  title,
  status,
  onRestart,
  onClose,
  children,
  footer,
}: {
  title: string;
  status?: React.ReactNode;
  onRestart?: () => void;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="guest-enter flex min-h-[60dvh] flex-col">
      <header className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <button
          onClick={onClose}
          aria-label="Back to games"
          className="tap flex h-9 w-9 items-center justify-center rounded-pill text-fg"
        >
          <Icon name="chevron-left" size={20} />
        </button>
        <h2 className="flex-1 truncate text-[15px] font-bold">{title}</h2>
        {status}
        {onRestart && (
          <button
            onClick={onRestart}
            aria-label="Restart"
            className="tap flex h-9 w-9 items-center justify-center rounded-pill text-muted"
          >
            <Icon name="refresh" size={18} />
          </button>
        )}
      </header>

      <div className="flex flex-1 flex-col items-center justify-start p-4">
        {children}
      </div>

      {footer && (
        <footer className="border-t border-border px-4 py-3 text-center text-[12.5px] text-muted">
          {footer}
        </footer>
      )}
    </div>
  );
}

export function ScorePill({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <span className="flex flex-col items-center rounded-control bg-surface-2 px-2.5 py-1 leading-none">
      <span className="text-[9px] uppercase tracking-wide text-muted">{label}</span>
      <span key={typeof value === 'number' ? value : undefined} className="guest-score text-[14px] font-bold tabular-nums">{value}</span>
    </span>
  );
}

/** Tiny best-score store, per game, in localStorage. */
export function readBest(game: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    return Number(localStorage.getItem(`rm.best.${game}`) ?? 0);
  } catch {
    return 0;
  }
}

export function writeBest(game: string, score: number): number {
  const best = Math.max(readBest(game), score);
  try {
    localStorage.setItem(`rm.best.${game}`, String(best));
  } catch {
    /* private mode */
  }
  return best;
}
