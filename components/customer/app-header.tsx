import Link from 'next/link';
import type { DiningTable, Restaurant } from '@/db/schema';
import { cdnImage, IMG } from '@/lib/images';
import { Icon } from '@/components/ui/icon';

/** The restaurant's welcome card. Cover image only on the Menu tab. */
export function AppHeader({
  restaurant,
  table,
  showCover = false,
}: {
  restaurant: Restaurant;
  table: DiningTable | null;
  showCover?: boolean;
}) {
  const cover = showCover && restaurant.coverUrl;
  const tableName = table ? table.label ?? `Table ${table.number}` : null;

  return (
    <header className="relative">
      {cover ? (
        <div className="relative h-44 w-full overflow-hidden">
          <img
            src={cdnImage(restaurant.coverUrl!, IMG.hero)}
            alt=""
            className="h-full w-full object-cover"
            loading="eager"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-bg" />
        </div>
      ) : (
        <div className="h-20 w-full bg-gradient-to-b from-accent-soft to-bg" />
      )}

      <div className="relative -mt-14 px-4">
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center gap-3.5">
            {restaurant.logoUrl ? (
              <img
                src={cdnImage(restaurant.logoUrl, IMG.logo)}
                alt=""
                className="h-14 w-14 shrink-0 rounded-control border border-border bg-surface object-cover"
              />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-control bg-accent text-accent-fg">
                <Icon name="utensils" size={24} />
              </span>
            )}

            <div className="min-w-0 flex-1">
              <h1 className="text-[20px] font-bold leading-tight">{restaurant.name}</h1>
              {restaurant.tagline && (
                <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">
                  {restaurant.tagline}
                </p>
              )}
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {tableName && (
              <span className="inline-flex items-center gap-1.5 rounded-pill bg-accent px-3 py-1.5 text-[12px] font-semibold text-accent-fg">
                <Icon name="table" size={14} />
                {tableName}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-2 px-3 py-1.5 text-[12px] font-medium text-muted">
              <Icon name="clock" size={14} />
              {tableName ? 'Order from your seat' : 'Order from your phone'}
            </span>
            <Link
              href="/offers"
              className="ml-auto inline-flex items-center gap-1.5 rounded-pill bg-accent-soft px-3 py-1.5 text-[12px] font-semibold text-accent"
            >
              <Icon name="tag" size={14} />
              Offers
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
