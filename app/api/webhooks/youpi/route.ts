import { recordDelivery } from '@/lib/billing/record';

import { verifyDelivery } from '@/lib/billing/youpi';

export async function POST(req: Request) {
  const key = process.env.YOUPI_WEBHOOK_SECRET;
  const merchant = process.env.YOUPI_MERCHANT_ID;
  if (!key || !merchant) return new Response(null, { status: 503 });
  const reader = req.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if ((size += value.length) > 65536) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(Buffer.from(value));
  }
  const e = verifyDelivery(req.headers, Buffer.concat(chunks), key, merchant);
  if (!e) return new Response(null, { status: 400 });
  const status = await recordDelivery(e, merchant);
  return new Response(null, { status });
}
