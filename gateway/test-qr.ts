import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { checkoutQr, upiRequest } from './qr';

async function main() {
  const id = randomUUID();
  for (const paise of [149801,149899,149900,1999801,1999899,1999900]) {
    const uri = new URL(upiRequest('fictional@invalid','Regulr Test',paise,id));
    assert.equal(uri.protocol,'upi:');
    assert.equal(uri.host,'pay');
    assert.equal(uri.searchParams.get('tr'),id.replaceAll('-',''));
    assert.equal(uri.searchParams.get('am'),(paise/100).toFixed(2));
    assert.equal(uri.searchParams.get('cu'),'INR');
    assert.match(await checkoutQr(uri.href),/<svg/);
  }
  assert.throws(()=>upiRequest('fictional@invalid','Regulr Test',1,id));
  assert.throws(()=>upiRequest('bad','Regulr Test',149900,id));
  for(const n of [99,100,101]) assert.throws(()=>upiRequest('fictional@invalid','Regulr Test',n,id));
  console.log('UPI URI and QR generation checks passed');
}
void main();
