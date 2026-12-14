'use client';

import { useEffect, useState } from 'react';
import { formatMoney } from '@/lib/money';
import { cdnImage, IMG } from '@/lib/images';
import { Badge, VegMark } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import type { MenuItem } from '@/db/schema';
import { useCart } from './cart-provider';
import { QtyStepper } from './qty-stepper';

const NOTE_IDEAS = ['Less spicy', 'Extra spicy', 'No onion', 'No garlic', 'Jain'];

export function ItemSheet({
  item,
  currency,
  onClose,
}: {
  item: MenuItem | null;
  currency: string;
  onClose: () => void;
}) {
  const { lines, add, setQuantity, setNote: setLineNote, remove } = useCart();
  const { toast } = useToast();
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  const existing = item ? lines.find((l) => l.id === item.id) : undefined;

  // Opening a dish already in the cart starts from what is there, so the
  // sheet edits that line instead of piling a second batch on top of it.
  useEffect(() => {
    setQty(existing?.quantity ?? 1);
    setNote(existing?.note ?? '');
    // Only when a different dish opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  if (!item) return null;

  const save = () => {
    const trimmed = note.trim();
    if (existing) {
      setQuantity(item.id, qty);
      setLineNote(item.id, trimmed);
      toast(`${item.name} updated`);
    } else {
      add(
        {
          id: item.id,
          name: item.name,
          price: item.price,
          imageUrl: item.imageUrl,
          isVeg: item.isVeg,
          note: trimmed || undefined,
        },
        qty,
      );
      toast(`${qty} × ${item.name} added`);
    }
    onClose();
  };

  const addIdea = (idea: string) => {
    setNote((n) => {
      if (n.toLowerCase().includes(idea.toLowerCase())) return n;
      const next = n.trim() ? `${n.trim()}, ${idea.toLowerCase()}` : idea;
      return next.slice(0, 140);
    });
  };

  return (
    <Sheet open={!!item} onClose={onClose} title={item.name}>
      {item.imageUrl && (
        <img
          src={cdnImage(item.imageUrl, IMG.full)}
          alt={item.name}
          className="h-56 w-full object-cover"
          loading="lazy"
        />
      )}

      <div className="px-5 pb-2 pt-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <VegMark isVeg={item.isVeg} />
          {item.tags.map((t, i) => (
            <Badge key={`${t}-${i}`} tone="accent">
              {t}
            </Badge>
          ))}
        </div>

        <h3 className="mt-2.5 text-[22px] font-bold leading-tight">{item.name}</h3>
        <p className="mt-1 text-[18px] font-bold tabular-nums">
          {formatMoney(item.price, currency)}
        </p>
        {item.description && (
          <p className="mt-3 text-[14px] leading-relaxed text-muted">{item.description}</p>
        )}

        <div className="mt-6">
          <label htmlFor="item-note" className="text-[15px] font-bold">
            Cooking instructions
            <span className="ml-1.5 text-[12px] font-medium text-muted">optional</span>
          </label>
          <div className="hide-scrollbar -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5">
            {NOTE_IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => addIdea(idea)}
                className="shrink-0 rounded-pill border border-border bg-surface px-3 py-1.5 text-[12.5px] font-medium text-fg transition active:scale-95"
              >
                + {idea}
              </button>
            ))}
          </div>
          <textarea
            id="item-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            rows={2}
            placeholder="Anything the kitchen should know about this dish?"
            className="field mt-2.5 resize-none"
          />
          <p className="mt-1 text-right text-[11px] text-muted tabular-nums">
            {note.length}/140
          </p>
        </div>
      </div>

      <div className="sticky bottom-0 border-t border-border bg-surface/95 px-5 pt-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <QtyStepper
            value={qty}
            onChange={setQty}
            label={item.name}
            min={1}
            max={50}
            size="lg"
          />
          <Button
            onClick={save}
            disabled={!item.isAvailable}
            size="lg"
            className="flex-1 justify-between rounded-pill px-5"
          >
            {item.isAvailable ? (
              <>
                <span>{existing ? 'Update' : 'Add to order'}</span>
                <span className="tabular-nums">{formatMoney(item.price * qty, currency)}</span>
              </>
            ) : (
              'Not available'
            )}
          </Button>
        </div>
        {existing && (
          <button
            onClick={() => {
              remove(item.id);
              toast(`${item.name} removed`);
              onClose();
            }}
            className="mt-2 w-full py-1 text-center text-[13px] font-semibold text-muted"
          >
            Remove from order
          </button>
        )}
      </div>
    </Sheet>
  );
}
