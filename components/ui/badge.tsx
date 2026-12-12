import { cn } from '@/lib/utils';
import { Icon, type IconName } from './icon';

const TONES = {
  neutral: 'bg-surface-2 text-muted border-border',
  accent: 'bg-accent-soft text-accent border-transparent',
  success: 'bg-success/10 text-success border-transparent',
  warning: 'bg-warning/10 text-warning border-transparent',
  danger: 'bg-danger/10 text-danger border-transparent',
} as const;

export function Badge({
  children,
  tone = 'neutral',
  icon,
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONES;
  icon?: IconName;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 text-[11px] font-semibold leading-5',
        TONES[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} size={12} strokeWidth={2.5} />}
      {children}
    </span>
  );
}

/** The green/brown square every Indian menu needs. */
export function VegMark({ isVeg }: { isVeg: boolean }) {
  const color = isVeg ? 'rgb(22 128 74)' : 'rgb(185 48 38)';
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      className="inline-flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px]"
      style={{ borderColor: color }}
    >
      <span
        className="block h-[6px] w-[6px] rounded-full"
        style={{ backgroundColor: color }}
      />
    </span>
  );
}
