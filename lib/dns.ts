/**
 * Does the TXT record we asked for actually exist?
 *
 * This check is what separates a connected domain from a claimed one. Without
 * it anyone could type `menu.some-bank.com` into the form and have this
 * deployment answer for it, which is a phishing primitive, not a feature.
 *
 * Node's resolver, so this must run in the Node runtime - route handlers do by
 * default. It is never called from middleware.
 */
import { Resolver } from 'node:dns/promises';

export type DnsCheck =
  | { ok: true }
  | { ok: false; reason: 'no_record' | 'wrong_value' | 'lookup_failed'; found: string[] };

/**
 * Public resolvers rather than the host's, which in a container is often a
 * local stub that caches aggressively - an owner who has just added the record
 * should not have to wait for someone else's TTL.
 */
function resolver(): Resolver {
  const r = new Resolver({ timeout: 4000, tries: 2 });
  r.setServers(['1.1.1.1', '8.8.8.8']);
  return r;
}

export async function checkTxt(name: string, expected: string): Promise<DnsCheck> {
  let records: string[][];
  try {
    records = await resolver().resolveTxt(name);
  } catch (err) {
    const code = (err as { code?: string }).code;
    // ENOTFOUND and ENODATA both mean "the name resolves but has no TXT here",
    // which is the ordinary state before the owner adds the record.
    if (code === 'ENOTFOUND' || code === 'ENODATA') {
      return { ok: false, reason: 'no_record', found: [] };
    }
    return { ok: false, reason: 'lookup_failed', found: [] };
  }

  // A TXT record arrives as an array of chunks that must be joined; a long
  // value is split at 255 characters by the protocol itself.
  const values = records.map((chunks) => chunks.join('').trim());
  if (values.length === 0) return { ok: false, reason: 'no_record', found: [] };
  if (!values.includes(expected)) {
    return { ok: false, reason: 'wrong_value', found: values.slice(0, 5) };
  }
  return { ok: true };
}
