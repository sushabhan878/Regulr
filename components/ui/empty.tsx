import { Icon, type IconName } from './icon';

export function EmptyState({
  icon = 'info',
  title,
  body,
  action,
}: {
  icon?: IconName;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-pill bg-surface-2 text-muted">
        <Icon name={icon} size={22} />
      </span>
      <div>
        <p className="font-semibold">{title}</p>
        {body && <p className="mt-1 max-w-xs text-sm text-muted">{body}</p>}
      </div>
      {action}
    </div>
  );
}
