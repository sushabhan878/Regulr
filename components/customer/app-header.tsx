import Link from 'next/link';
import type { DiningTable, Restaurant } from '@/db/schema';
import { cdnImage, IMG } from '@/lib/images';
import { Icon } from '@/components/ui/icon';

/** Compact, sticky header. Cover image only on the Menu tab. */
export function AppHeader({
  restaurant,
  table,
  showCover = false,
}: {
  restaurant: Restaurant;
  table: DiningTable | null;
  showCover?: boolean;
}) {
  return (
    <header className="relative">
      {showCover && restaurant.coverUrl && (
        <div className="relative h-28 w-full overflow-hidden">
          <img
            src={cdnImage(restaurant.coverUrl, IMG.hero)}
            alt=""
            className="h-full w-full object-cover"
            loading="eager"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
        </div>
      )}

      <div
        className={
          showCover && restaurant.coverUrl
            ? 'relative -mt-8 px-4'
            : 'sticky top-0 z-30 border-b border-border bg-bg/90 px-4 py-3 backdrop-blur'
        }
      >
        <div className="flex items-center gap-3">
          {restaurant.logoUrl ? (
            <img
              src={cdnImage(restaurant.logoUrl, IMG.logo)}
              alt=""
              className="h-11 w-11 shrink-0 rounded-control border border-border bg-surface object-cover"
            />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-accent text-accent-fg">
              <Icon name="utensils" size={20} />
            </span>
          )}

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-bold leading-tight">
              {restaurant.name}
            </h1>
            <p className="truncate text-[12px] text-muted">
              {table
                ? `${table.label ?? `Table ${table.number}`} · order from your seat`
                : (restaurant.tagline ?? 'Browse the menu')}
            </p>
          </div>

          {table ? (
            <span className="flex shrink-0 flex-col items-center rounded-control border border-border bg-surface px-2.5 py-1 leading-none">
              <span className="text-[9px] uppercase tracking-wide text-muted">
                Table
              </span>
              <span className="text-base font-bold">{table.number}</span>
            </span>
          ) : (
            <Link
              href="/offers"
              className="tap flex shrink-0 items-center gap-1 rounded-pill bg-accent-soft px-3 py-2 text-[12px] font-semibold text-accent"
            >
              <Icon name="tag" size={14} />
              Offers
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
