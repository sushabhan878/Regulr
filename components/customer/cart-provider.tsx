'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

/**
 * The cart lives in the browser (localStorage), not the database: a guest who
 * is still browsing has not identified themselves yet. Prices here are only
 * for display - the server re-prices everything in /api/quote and /api/orders.
 */
export type CartLine = {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
  isVeg: boolean;
  quantity: number;
  note?: string;
};

/** The offer the guest picked in the Offers tab or typed as a code. */
export type SelectedOffer = {
  id?: string | null;
  code?: string | null;
  title?: string | null;
};

type CartState = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  ready: boolean;
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void;
  setQuantity: (id: string, quantity: number) => void;
  setNote: (id: string, note: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  quantityOf: (id: string) => number;
  offer: SelectedOffer | null;
  setOffer: (offer: SelectedOffer | null) => void;
  orderNote: string;
  setOrderNote: (note: string) => void;
};

const KEY = 'rm.cart.v1';
const OFFER_KEY = 'rm.offer.v1';
const CartCtx = createContext<CartState | null>(null);

export function useCart(): CartState {
  const ctx = useContext(CartCtx);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [offer, setOfferState] = useState<SelectedOffer | null>(null);
  const [orderNote, setOrderNote] = useState('');
  const [ready, setReady] = useState(false);

  // Hydrate once on mount so SSR and the first client render agree.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartLine[];
        if (Array.isArray(parsed)) {
          setLines(
            parsed
              .filter((l) => l && typeof l.id === 'string' && l.quantity > 0)
              .slice(0, 60),
          );
        }
      }
    } catch {
      /* corrupt storage is not worth crashing over */
    }
    try {
      const rawOffer = sessionStorage.getItem(OFFER_KEY);
      if (rawOffer) setOfferState(JSON.parse(rawOffer) as SelectedOffer);
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* private mode / quota */
    }
  }, [lines, ready]);

  const add = useCallback<CartState['add']>((line, quantity = 1) => {
    setLines((prev) => {
      const found = prev.find((l) => l.id === line.id);
      if (found) {
        return prev.map((l) =>
          l.id === line.id
            ? { ...l, quantity: Math.min(50, l.quantity + quantity) }
            : l,
        );
      }
      return [...prev, { ...line, quantity: Math.min(50, quantity) }];
    });
  }, []);

  const setQuantity = useCallback<CartState['setQuantity']>((id, quantity) => {
    setLines((prev) =>
      quantity <= 0
        ? prev.filter((l) => l.id !== id)
        : prev.map((l) =>
            l.id === id ? { ...l, quantity: Math.min(50, quantity) } : l,
          ),
    );
  }, []);

  const setNote = useCallback<CartState['setNote']>((id, note) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, note: note.slice(0, 140) } : l)),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const setOffer = useCallback((next: SelectedOffer | null) => {
    setOfferState(next);
    try {
      if (next) sessionStorage.setItem(OFFER_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(OFFER_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const clear = useCallback(() => {
    setLines([]);
    setOrderNote('');
    setOfferState(null);
    try {
      sessionStorage.removeItem(OFFER_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<CartState>(() => {
    const count = lines.reduce((s, l) => s + l.quantity, 0);
    const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
    return {
      lines,
      count,
      subtotal,
      ready,
      add,
      setQuantity,
      setNote,
      remove,
      clear,
      quantityOf: (id) => lines.find((l) => l.id === id)?.quantity ?? 0,
      offer,
      setOffer,
      orderNote,
      setOrderNote,
    };
  }, [
    lines,
    ready,
    add,
    setQuantity,
    setNote,
    remove,
    clear,
    offer,
    setOffer,
    orderNote,
  ]);

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}
