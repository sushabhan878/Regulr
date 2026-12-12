'use client';

import { useRouter } from 'next/navigation';
import { Icon } from '@/components/ui/icon';

/** Back-navigation header for the cart, checkout and order screens. */
export function PageHeader({
  title,
  subtitle,
  backTo,
}: {
  title: string;
  subtitle?: string;
  backTo?: string;
}) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-bg/95 px-2 py-3 backdrop-blur">
      <button
        onClick={() => (backTo ? router.push(backTo) : router.back())}
        aria-label="Go back"
        className="tap flex h-10 w-10 items-center justify-center rounded-pill text-fg"
      >
        <Icon name="chevron-left" size={22} />
      </button>
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="truncate text-[12px] text-muted">{subtitle}</p>}
      </div>
    </header>
  );
}
