import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const notification = z.object({
  deliveryId: z.string().uuid(),
  timestamp: z.number().int(),
  orderId: z.string().uuid(),
  paymentId: z.string().min(1),
  metadata: z.object({ regulrMerchant: z.string() }),
  amountPaise: z.number().int().positive(),
  currency: z.literal('INR'),
  method: z.literal('UPI'),
  event: z.enum(['RECONCILED','OBSERVED_SUCCESS','MANUAL_REVIEW','FAILED','CANCELLED','EXPIRED']),
  settlementState: z.string(),
});

export function verifyDelivery(headers: Headers, body: Buffer, key: string, merchant: string) {
  const time = headers.get('x-gateway-timestamp');
  const sig = headers.get('x-gateway-signature-v2');
  // YouPI signs retries with the original time. Persist delivery IDs beyond this window.
  if (!time || !/^\d{13}$/.test(time) || Number(time) > Date.now() + 60000 ||
      Date.now() - Number(time) > 86400000 || !sig || !/^sha256=[a-f0-9]{64}$/.test(sig)) return;
  const mac = createHmac('sha256', key).update(time + '.').update(body).digest();
  if (!timingSafeEqual(mac, Buffer.from(sig.slice(7), 'hex'))) return;
  try {
    const e = notification.parse(JSON.parse(body.toString()));
    if (e.timestamp !== Number(time) || e.deliveryId !== headers.get('x-gateway-delivery-id') ||
        e.metadata.regulrMerchant !== merchant || e.event !== headers.get('x-gateway-event') ||
        (e.event === 'RECONCILED' && e.settlementState !== 'RECONCILED')) return;
    return e;
  } catch { return; }
}

export function transition(current: string, event: string) {
  if (['FAILED','CANCELLED','EXPIRED'].includes(current)) return current;
  if (current === 'RECONCILED' || event === 'RECONCILED') return 'RECONCILED';
  if (current === 'MANUAL_REVIEW' || (current === 'OBSERVED_SUCCESS' && event !== 'MANUAL_REVIEW')) return current;
  return current === 'PENDING' || current === 'OBSERVED_SUCCESS' ? event : current;
}
