import assert from 'node:assert/strict';
import test from 'node:test';
import { combinedPrice, hasBillOffer, snapshotOffer } from '../lib/offers';

const percent = { id: 'a', title: 'Lunch', type: 'percent' as const, value: 10 };
const flat = { ...percent, type: 'flat' as const, value: 500 };
const original = { subtotal: 1005, discount: 0, offerId: null, offerSnapshot: null };
const addition = { subtotal: 505, discount: 0 };

test('percentage and tax round once on the full bill, ignoring other selections', () => {
  const bill = { ...original, offerSnapshot: snapshotOffer(percent), discount: 101 };
  assert.deepEqual(combinedPrice(bill, addition, flat, 5), {
    subtotal: 1510, discount: 151, tax: 68, total: 1427,
  });
});

test('flat discount is capped on the first order and only the remainder carries forward', () => {
  const bill = { ...original, subtotal: 200, discount: 200, offerSnapshot: flat };
  assert.equal(combinedPrice(bill, addition, null, 0).total, 205);
  assert.equal(combinedPrice({ ...bill, subtotal: 705, discount: 500 }, addition, null, 0).total, 710);
});

test('free dish is not awarded twice, even if the offer record is gone', () => {
  const bill = { ...original, discount: 300, offerSnapshot: { ...percent, type: 'free_item' as const } };
  assert.equal(combinedPrice(bill, addition, null, 0).discount, 300);
  assert.equal(hasBillOffer({ ...bill, offerSnapshot: null }), true);
});

test('first offer on an open bill uses the full subtotal', () => {
  assert.equal(hasBillOffer(original), false);
  assert.equal(combinedPrice(original, addition, percent, 0).discount, 151);
  assert.equal(combinedPrice(original, addition, null, 0).discount, 0);
});
