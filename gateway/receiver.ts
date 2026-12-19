import { neon } from '@neondatabase/serverless';
import { verifyDelivery } from '../lib/billing/youpi';

type Receiver = { RECEIVER_DB:string; MERCHANT:string; SIGNING_KEY:string };
const receiver = {
  async fetch(req:Request,env:Receiver) {
    if (req.method!=='POST' || new URL(req.url).pathname!=='/api/webhooks/youpi') return new Response(null,{status:404});
    const event = verifyDelivery(req.headers,Buffer.from(await req.arrayBuffer()),env.SIGNING_KEY,env.MERCHANT);
    if (!event) return new Response(null,{status:401});
    const sql = neon(env.RECEIVER_DB);
    const [match] = await sql`
      INSERT INTO youpi_stage.receipts(delivery,payment,outcome)
      SELECT ${event.deliveryId},id,${event.event} FROM youpi_stage.sessions
      WHERE id=${event.paymentId} AND invoice=${event.orderId}
        AND merchant=${env.MERCHANT} AND paise=${event.amountPaise}
      ON CONFLICT DO NOTHING RETURNING delivery`;
    if (!match) {
      const [prior] = await sql`SELECT delivery FROM youpi_stage.receipts
        WHERE delivery=${event.deliveryId} AND payment=${event.paymentId} AND outcome=${event.event}`;
      if (!prior) return new Response(null,{status:409});
    }
    return new Response(null,{status:204});
  }
};
export default receiver;
