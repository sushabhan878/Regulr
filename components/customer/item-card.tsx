'use client';

import { formatMoney } from '@/lib/money';
import { cdnImage, IMG } from '@/lib/images';
import { cn } from '@/lib/utils';
import { Badge, VegMark } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import type { MenuItem } from '@/db/schema';
import { useCart } from './cart-provider';

const TAG_TONE: Record<string, { tone: 'accent' | 'danger' | 'warning'; icon?: 'star' | 'flame' }> = {
  Bestseller: { tone: 'accent', icon: 'star' },
  Spicy: { tone: 'danger', icon: 'flame' },
  New: { tone: 'warning' },
};

export function ItemCard({
  item,
  currency,
  onOpen,
}: {
  item: MenuItem;
  currency: string;
  onOpen: () => void;
}) {
  const { quantityOf, add, setQuantity } = useCart();
  const qty = quantityOf(item.id);
  const disabled = !item.isAvailable;

  return (
    <article
      className={cn(
        'flex gap-3 border-b border-border px-4 py-3.5 last:border-b-0',
        disabled && 'opacity-60',
      )}
    >
      <button
        onClick={onOpen}
        className="min-w-0 flex-1 text-left"
        aria-label={`${item.name} details`}
      >
        <div className="mb-1 flex items-center gap-1.5">
          <VegMark isVeg={item.isVeg} />
          {item.tags.slice(0, 2).map((tag, i) => {
            const cfg = TAG_TONE[tag] ?? { tone: 'neutral' as const };
            return (
              <Badge key={`${tag}-${i}`} tone={cfg.tone as 'accent'} icon={cfg.icon}>
                {tag}
              </Badge>
            );
          })}
        </div>

        <h3 className="text-[15px] font-semibold leading-snug">{item.name}</h3>
        <p className="mt-0.5 text-[15px] font-bold tabular-nums">
          {formatMoney(item.price, currency)}
        </p>
        {item.description && (
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted">
            {item.description}
          </p>
        )}
        {disabled && (
          <p className="mt-1.5 text-[12px] font-semibold uppercase tracking-wide text-danger">
            Not available now
          </p>
        )}
      </button>

      <div className="flex w-[104px] shrink-0 flex-col items-center gap-2">
        {item.imageUrl ? (
          <button onClick={onOpen} className="w-full" aria-label={`${item.name} photo`}>
            <img
              src={cdnImage(item.imageUrl, IMG.thumb)}
              alt={item.name}
              width={200}
              height={160}
              loading="lazy"
              decoding="async"
              className="h-[82px] w-full rounded-control border border-border object-cover"
            />
          </button>
        ) : (
          <div className="flex h-[82px] w-full items-center justify-center rounded-control border border-dashed border-border text-muted">
            <Icon name="image" size={18} />
          </div>
        )}

        {disabled ? (
          <span className="text-[12px] font-semibold text-muted">Sold out</span>
        ) : qty === 0 ? (
          <button
            onClick={() =>
              add({
                id: item.id,
                name: item.name,
                price: item.price,
                imageUrl: item.imageUrl,
                isVeg: item.isVeg,
              })
            }
            className="tap w-full rounded-control border border-accent bg-surface px-2 py-1.5 text-[13px] font-bold text-accent"
          >
            ADD
          </button>
        ) : (
          <div className="flex w-full items-center justify-between rounded-control bg-accent text-accent-fg">
            <button
              onClick={() => setQuantity(item.id, qty - 1)}
              aria-label={`Remove one ${item.name}`}
              className="flex h-9 w-9 items-center justify-center"
            >
              <Icon name="minus" size={16} strokeWidth={2.6} />
            </button>
            <span className="text-[14px] font-bold tabular-nums">{qty}</span>
            <button
              onClick={() => setQuantity(item.id, qty + 1)}
              aria-label={`Add one ${item.name}`}
              className="flex h-9 w-9 items-center justify-center"
            >
              <Icon name="plus" size={16} strokeWidth={2.6} />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
