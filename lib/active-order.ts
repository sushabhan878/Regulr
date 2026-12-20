import type { OrderStatus } from '@/db/schema';

export const ACTIVE_ORDER_KEY = 'regulr-active-order';
export const ACTIVE_ORDER_EVENT = 'regulr-active-order-change';
export const ACTIVE_ORDER_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

export type ActiveOrderSession = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
  expiresAt: number;
};

export function saveActiveOrder(order: {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
}) {
  if (typeof window === 'undefined') return;
  const createdMs = new Date(order.createdAt).getTime();
  const baseMs = Number.isFinite(createdMs) ? createdMs : Date.now();
  const expiresAt = baseMs + ACTIVE_ORDER_TTL_MS;
  if (Date.now() >= expiresAt) {
    clearActiveOrder();
    return;
  }
  const payload: ActiveOrderSession = {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    createdAt: order.createdAt,
    expiresAt,
  };
  try {
    localStorage.setItem(ACTIVE_ORDER_KEY, JSON.stringify(payload));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(ACTIVE_ORDER_EVENT));
}

export function readActiveOrder(): ActiveOrderSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveOrderSession>;
    if (
      !parsed?.id ||
      !parsed?.orderNumber ||
      !parsed?.status ||
      typeof parsed.expiresAt !== 'number'
    ) {
      localStorage.removeItem(ACTIVE_ORDER_KEY);
      return null;
    }
    if (Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(ACTIVE_ORDER_KEY);
      return null;
    }
    return parsed as ActiveOrderSession;
  } catch {
    return null;
  }
}

export function clearActiveOrder() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_ORDER_KEY);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(ACTIVE_ORDER_EVENT));
}
