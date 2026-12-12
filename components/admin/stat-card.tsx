import { Icon, type IconName } from '@/components/ui/icon';

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: IconName;
  tone?: 'neutral' | 'accent' | 'success' | 'danger';
}) {
  const tones = {
    neutral: 'bg-surface-2 text-muted',
    accent: 'bg-accent-soft text-accent',
    success: 'bg-success/10 text-success',
    danger: 'bg-danger/10 text-danger',
  } as const;

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13.5px] font-medium uppercase tracking-wide text-muted">
          {label}
        </p>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-control ${tones[tone]}`}
        >
          <Icon name={icon} size={16} />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[14px] text-muted">{hint}</p>}
    </div>
  );
}

/** Dependency-free bar chart: 7 columns, labelled, accessible. */
export function MiniBars({
  data,
  format,
}: {
  data: { date: string; value: number }[];
  format: (v: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2" role="img" aria-label="Last seven days">
      {data.map((d) => {
        const day = new Date(d.date).toLocaleDateString('en-IN', {
          weekday: 'short',
        });
        return (
          <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="text-[11px] tabular-nums text-muted">
              {d.value > 0 ? format(d.value) : ''}
            </span>
            <div
              className="w-full rounded-t-[4px] bg-accent/80"
              style={{ height: `${Math.max(3, (d.value / max) * 92)}px` }}
              title={`${day}: ${format(d.value)}`}
            />
            <span className="text-[11px] text-muted">{day}</span>
          </div>
        );
      })}
    </div>
  );
}
