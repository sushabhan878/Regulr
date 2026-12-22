import assert from 'node:assert/strict';
import test from 'node:test';
import { billEmail, type BillInput } from '../lib/bill-email';
import { getSentMessageId } from '../lib/email';

const bill: BillInput = {
  to: 'guest@example.com',
  guestName: 'Guest',
  restaurant: { name: 'Cafe', currency: 'INR', taxPercent: 0, address: null, phone: null },
  order: {
    id: 'first', orderNumber: '100', createdAt: new Date(), subtotal: 1000, tax: 0,
    total: 1000, discount: 0, note: null, offerTitle: null, tableLabel: null,
    items: [{ name: 'Tea', quantity: 1, price: 1000, note: null }],
  },
  orderUrl: null,
};

test('all updates reference the original delivered bill, even after a rename', () => {
  const first = billEmail(bill);
  const thread = { subject: first.subject, messageId: '<actual@delivery.example>' };
  const update = billEmail({
    ...bill, thread, updated: true, addedItems: bill.order.items,
    restaurant: { ...bill.restaurant, name: 'Renamed' },
  });
  assert.equal(update.subject, 'Re: ' + first.subject);
  assert.equal(update.headers?.['In-Reply-To'], thread.messageId);
  assert.equal(update.headers?.References, first.headers?.References + ' ' + thread.messageId);
  assert.match(update.html, /Full updated bill/);
});

test('fallback references are shared only within an order', () => {
  const first = billEmail(bill);
  const update = billEmail({ ...bill, updated: true });
  const other = billEmail({ ...bill, order: { ...bill.order, id: 'second' } });
  assert.ok(first.headers?.References);
  assert.equal(first.headers.References, update.headers?.References);
  assert.notEqual(first.headers.References, other.headers?.References);
});

test('lookup uses the SMTP ID and rejects invalid header values', async (t) => {
  const key = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 'test';
  t.after(() => {
    if (key === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = key;
  });
  let value = 'actual@delivery.example';
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message_id: value }));
  assert.equal(await getSentMessageId('resource'), '<actual@delivery.example>');
  value = '<actual@delivery.example>';
  assert.equal(await getSentMessageId('resource'), value);
  value = 'invalid@delivery.example\r\nX-Header: injected';
  assert.equal(await getSentMessageId('resource'), null);
});
