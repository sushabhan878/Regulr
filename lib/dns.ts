/**
 * Does the TXT record we asked for actually exist?
 *
 * This check is what separates a connected domain from a claimed one. Without
 * it anyone could type `menu.some-bank.com` into the form and have this
 * deployment answer for it, which is a phishing primitive, not a feature.
 *
 * Asked over DNS-over-HTTPS rather than with Node's resolver, so the same code
 * runs under Node and on Cloudflare Workers (which has no UDP DNS). Public
 * resolvers rather than the host's, which in a container is often a local stub
 * that caches aggressively - an owner who has just added the record should not
 * have to wait for someone else's TTL. Cloudflare first, Google if that fails.
 */

export type DnsCheck =
  | { ok: true }
  | { ok: false; reason: 'no_record' | 'wrong_value' | 'lookup_failed'; found: string[] };

const RESOLVERS = [
  'https://cloudflare-dns.com/dns-query',
  'https://dns.google/resolve',
] as const;

/** DNS RCODEs in the JSON answer's `Status`. */
const NOERROR = 0;
const NXDOMAIN = 3;
const TXT = 16;

type DohAnswer = { type: number; data: string };
type DohResponse = { Status: number; Answer?: DohAnswer[] };

/**
 * A TXT record's data arrives as one or more quoted strings - a long value is
 * split at 255 characters by the protocol itself - which must be joined.
 *   "abc" "def"  ->  abcdef
 */
function txtValue(data: string): string {
  const chunks = [...data.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) =>
    m[1].replace(/\\(.)/g, '$1'),
  );
  return (chunks.length ? chunks.join('') : data).trim();
}

async function lookup(endpoint: string, name: string): Promise<DohResponse> {
  const url = `${endpoint}?name=${encodeURIComponent(name)}&type=TXT`;
  const res = await fetch(url, {
    headers: { accept: 'application/dns-json' },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`DoH ${endpoint} answered ${res.status}`);
  return (await res.json()) as DohResponse;
}

export async function checkTxt(name: string, expected: string): Promise<DnsCheck> {
  let answer: DohResponse | null = null;
  for (const endpoint of RESOLVERS) {
    try {
      answer = await lookup(endpoint, name);
      break;
    } catch {
      // Try the next resolver.
    }
  }
  if (!answer) return { ok: false, reason: 'lookup_failed', found: [] };

  // NXDOMAIN and an empty NOERROR both mean "no TXT here yet", which is the
  // ordinary state before the owner adds the record.
  if (answer.Status === NXDOMAIN) return { ok: false, reason: 'no_record', found: [] };
  if (answer.Status !== NOERROR) return { ok: false, reason: 'lookup_failed', found: [] };

  // The answer can also hold the CNAME chain that led here; keep TXT only.
  const values = (answer.Answer ?? []).filter((a) => a.type === TXT).map((a) => txtValue(a.data));
  if (values.length === 0) return { ok: false, reason: 'no_record', found: [] };
  if (!values.includes(expected)) {
    return { ok: false, reason: 'wrong_value', found: values.slice(0, 5) };
  }
  return { ok: true };
}
