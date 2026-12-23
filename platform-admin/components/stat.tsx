import { ConsoleIcon, type ConsoleIconName } from './console-icon';

export function Stat({ label, value, hint, icon }: {
  label: string; value: string | number; hint?: string; icon: ConsoleIconName;
}) {
  return (
    <div className="card flex min-w-0 flex-col p-3.5 sm:p-5">
      <div className="flex min-h-9 items-center justify-between gap-1">
        <p className="text-[13px] font-semibold leading-tight text-muted sm:text-sm">{label}</p>
        <span className="hidden h-8 w-8 shrink-0 place-items-center rounded-control bg-accent-soft text-accent sm:grid"><ConsoleIcon name={icon} /></span>
      </div>
      <p className="mt-2 text-[28px] font-bold leading-tight tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-1.5 text-xs leading-5 text-muted sm:text-[13px]">{hint}</p>}
    </div>
  );
}
