import { timingSafeEqual } from 'node:crypto';
import type { Client } from 'pg';
import { bankRow, deviceKey, mac } from '../lib/billing/kotak';

// Only compares a statement to an already accepted phone proof. No invoice writes.
export async function checkPilot(client: Client, key: string, csv: string) {
  const credit = bankRow(csv);
  if (!credit || credit.paise !== 100) return 'invalid-row';
  const { rows } = await client.query(
    `SELECT p.digest, p.device_id
     FROM regulr_proofs p JOIN regulr_observers d ON p.device_id=d.id
     WHERE p.paise=100 AND d.revoked_at IS NULL AND d.paired_at <= p.received_at
       AND p.received_at BETWEEN $1::timestamptz AND $1::timestamptz + interval '20 minutes'`,
    [credit.instant],
  );
  if (!rows.length) return 'missing-alert';
  const matches = rows.filter(row => {
    const expected = mac(deviceKey(key, row.device_id),'kotak:' + credit.reference);
    return /^[a-f0-9]{64}$/.test(row.digest) &&
      timingSafeEqual(Buffer.from(row.digest),Buffer.from(expected));
  });
  if (matches.length > 1) return 'ambiguous';
  return matches.length === 1 ? 'matched' : 'reference-mismatch';
}
