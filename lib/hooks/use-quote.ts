'use client';

import { useEffect, useRef, useState } from 'react';
import type { CartLine, SelectedOffer } from '@/components/customer/cart-provider';

export type Quote = {
  locked: boolean;
  billId: string | null;
  previousSubtotal: number;
  currency: string;
  taxPercent: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  offerId: string | null;
  offerTitle: string | null;
  offerMessage: string | null;
  freeItemName: string | null;
  /** On the menu, but switched off right now. Names, ready to show. */
  unavailable: string[];
  /** No longer on the menu at all. Ids - only the cart knows the names. */
  missing: string[];
};

/**
 * Everything in the cart the kitchen cannot serve, named for the guest.
 *
 * Both reasons read the same way to someone holding a phone, so they are one
 * list; the two components that have to say it share this rather than each
 * deciding for themselves which halves of the quote to look at.
 */
export function offMenu(quote: Quote | null, lines: CartLine[]): string[] {
  if (!quote) return [];
  const names = new Map(lines.map((l) => [l.id, l.name]));
  return [
    ...(quote.unavailable ?? []),
    ...(quote.missing ?? []).map((id) => names.get(id) ?? 'An item in your cart'),
  ];
}

/**
 * Server-priced bill. The client never decides the total; it asks.
 * Debounced so quantity taps do not fire a request per tap.
 */
export function useQuote(lines: CartLine[], offer: SelectedOffer | null) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const seq = useRef(0);

  const signature = JSON.stringify([
    lines.map((l) => [l.id, l.quantity]),
    offer?.id ?? null,
    offer?.code ?? null,
  ]);

  useEffect(() => {
    const mine = ++seq.current;
    if (lines.length === 0) {
      setQuote(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setQuote(null);
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/quote', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            items: lines.map((l) => ({
              menuItemId: l.id,
              quantity: l.quantity,
              note: l.note,
            })),
            offerId: offer?.id ?? null,
            offerCode: offer?.code ?? null,
          }),
        });
        const data = (await res.json()) as Quote;
        if (mine === seq.current && res.ok) setQuote(data);
      } catch {
        /* Checkout offers a retry when pricing fails. */
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, revision]);

  return { quote, loading, refresh: () => setRevision(n => n + 1) };
}
