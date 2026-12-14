'use client';

import { formatMoney } from '@/lib/money';
import { cdnImage, IMG } from '@/lib/images';
import { cn } from '@/lib/utils';
import { Badge, VegMark } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import type { MenuItem } from '@/db/schema';
import { useCart } from './cart-provider';
import { QtyStepper } from './qty-stepper';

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
  const { lines, add, setQuantity } = useCart();
  const line = lines.find((l) => l.id === item.id);
  const qty = line?.quantity ?? 0;
  const disabled = !item.isAvailable;

  const control = disabled ? (
    <span className="rounded-pill bg-surface-2 px-3 py-1.5 text-[12px] font-semibold text-muted">
      Sold out
    </span>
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
      aria-label={`Add ${item.name}`}
      className="flex h-9 w-[92px] items-center justify-center gap-1 rounded-pill border border-accent/30 bg-surface text-[14px] font-bold text-accent shadow-card transition active:scale-95"
    >
      ADD <Icon name="plus" size={14} strokeWidth={2.8} />
    </button>
  ) : (
    <QtyStepper
      value={qty}
      onChange={(q) => setQuantity(item.id, q)}
      label={item.name}
      tone="solid"
      size="md"
      className="w-[92px]"
    />
  );

  return (
    <article
      className={cn(
        'flex gap-3.5 rounded-card border border-border bg-surface p-3.5 shadow-card',
        disabled && 'opacity-60',
      )}
    >
      <button
        onClick={onOpen}
        className="min-w-0 flex-1 text-left"
        aria-label={`${item.name} details`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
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

        <h3 className="mt-2 text-[16px] font-semibold leading-snug">{item.name}</h3>
        <p className="mt-1 text-[15px] font-bold tabular-nums">
          {formatMoney(item.price, currency)}
        </p>
        {item.description && (
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted">
            {item.description}
          </p>
        )}
        {line?.note ? (
          <p className="mt-2 flex items-center gap-1 text-[12px] font-medium text-accent">
            <Icon name="note" size={12} />
            <span className="truncate">{line.note}</span>
          </p>
        ) : qty > 0 ? (
          <p className="mt-2 flex items-center gap-1 text-[12px] font-semibold text-accent">
            <Icon name="plus" size={12} /> Add a note
          </p>
        ) : null}
      </button>

      <div className="flex w-[112px] shrink-0 flex-col items-center">
        {item.imageUrl ? (
          <>
            <button onClick={onOpen} className="block w-full" aria-label={`${item.name} photo`}>
              <img
                src={cdnImage(item.imageUrl, IMG.thumb)}
                alt={item.name}
                width={224}
                height={224}
                loading="lazy"
                decoding="async"
                className="h-[112px] w-full rounded-control object-cover"
              />
            </button>
            <div className="-mt-5">{control}</div>
          </>
        ) : (
          <div className="flex h-full w-full items-end justify-center">{control}</div>
        )}
      </div>
    </article>
  );
}
