'use client';

import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';

/** The − 2 + control used on menu cards, in the item sheet and in the cart. */
export function QtyStepper({
  value,
  onChange,
  label,
  min = 0,
  max = 50,
  size = 'md',
  tone = 'outline',
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  /** The dish name, for the buttons' accessible labels. */
  label: string;
  min?: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'outline' | 'solid';
  className?: string;
}) {
  const btn = { sm: 'h-8 w-8', md: 'h-9 w-9', lg: 'h-12 w-12' }[size];
  const num = { sm: 'min-w-[22px] text-[14px]', md: 'min-w-[24px] text-[15px]', lg: 'min-w-[28px] text-[17px]' }[size];
  const icon = size === 'lg' ? 18 : 15;

  return (
    <div
      className={cn(
        'inline-flex items-center justify-between rounded-pill',
        tone === 'solid'
          ? 'bg-accent text-accent-fg shadow-glow'
          : 'border border-border bg-surface text-fg',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={value <= 1 && min === 0 ? `Remove ${label}` : `One less ${label}`}
        className={cn(
          'flex shrink-0 items-center justify-center rounded-pill transition active:scale-90 disabled:opacity-40',
          tone === 'outline' && 'text-accent',
          btn,
        )}
      >
        <Icon name="minus" size={icon} strokeWidth={2.6} />
      </button>
      <span className={cn('text-center font-bold tabular-nums', num)} aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`One more ${label}`}
        className={cn(
          'flex shrink-0 items-center justify-center rounded-pill transition active:scale-90 disabled:opacity-40',
          tone === 'outline' && 'text-accent',
          btn,
        )}
      >
        <Icon name="plus" size={icon} strokeWidth={2.6} />
      </button>
    </div>
  );
}
