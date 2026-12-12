'use client';

import { useEffect, useState } from 'react';
import { formatMoney } from '@/lib/money';
import { cdnImage, IMG } from '@/lib/images';
import { Badge, VegMark } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import type { MenuItem } from '@/db/schema';
import { useCart } from './cart-provider';

export function ItemSheet({
  item,
  currency,
  onClose,
}: {
  item: MenuItem | null;
  currency: string;
  onClose: () => void;
}) {
  const { add } = useCart();
  const { toast } = useToast();
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    setQty(1);
    setNote('');
  }, [item?.id]);

  if (!item) return null;

  const addToCart = () => {
    add(
      {
        id: item.id,
        name: item.name,
        price: item.price,
        imageUrl: item.imageUrl,
        isVeg: item.isVeg,
        note: note.trim() || undefined,
      },
      qty,
    );
    toast(`${qty} × ${item.name} added`);
    onClose();
  };

  return (
    <Sheet open={!!item} onClose={onClose} title={item.name}>
      {item.imageUrl && (
        <img
          src={cdnImage(item.imageUrl, IMG.full)}
          alt={item.name}
          className="h-48 w-full object-cover"
          loading="lazy"
        />
      )}

      <div className="px-4 pt-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <VegMark isVeg={item.isVeg} />
          {item.tags.map((t, i) => (
            <Badge key={`${t}-${i}`} tone="accent">
              {t}
            </Badge>
          ))}
        </div>

        <h3 className="text-lg font-bold">{item.name}</h3>
        <p className="mt-1 text-lg font-bold tabular-nums">
          {formatMoney(item.price, currency)}
        </p>
        {item.description && (
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            {item.description}
          </p>
        )}

        <label className="mt-4 block">
          <span className="label">Any request for the kitchen?</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            placeholder="Less spicy, no onion, extra gravy..."
            className="field"
          />
        </label>

        <div className="mt-5 flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-control border border-border">
            <button
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="tap flex h-11 w-11 items-center justify-center text-fg"
            >
              <Icon name="minus" size={18} />
            </button>
            <span className="w-7 text-center text-base font-bold tabular-nums">
              {qty}
            </span>
            <button
              onClick={() => setQty((q) => Math.min(20, q + 1))}
              aria-label="Increase quantity"
              className="tap flex h-11 w-11 items-center justify-center text-fg"
            >
              <Icon name="plus" size={18} />
            </button>
          </div>

          <Button
            onClick={addToCart}
            disabled={!item.isAvailable}
            className="flex-1"
          >
            {item.isAvailable
              ? `Add · ${formatMoney(item.price * qty, currency)}`
              : 'Not available'}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
