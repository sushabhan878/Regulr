import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Icon } from '@/components/ui/icon';
import { platformHost, portalHost, readHost } from '@/lib/hostnames';
import { SURFACE_HEADER } from '@/lib/tenant-headers';

export const metadata: Metadata = { title: 'Wrong address', robots: { index: false } };
export const dynamic = 'force-dynamic';

/**
 * Shown when the dashboard is asked for on a guest hostname, or the guest menu
 * on an admin one.
 *
 * It names the right address when it can work it out, because the usual cause
 * is someone with a bookmark from before the two were split, not an attack.
 * Where it cannot - an unclaimed hostname - it says nothing about which
 * restaurants exist.
 */
export default async function WrongAddressPage() {
  const h = await headers();
  const host = readHost(h.get('host'));
  const wanted = h.get(SURFACE_HEADER) === 'admin' ? 'menu' : 'admin';

  const suggestion =
    host.kind === 'tenant'
      ? platformHost(host.slug, wanted)
      : wanted === 'admin'
        ? portalHost()
        : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-control bg-surface-2 text-muted">
        <Icon name="alert" size={22} />
      </span>

      <h1 className="text-lg font-bold">Nothing here at this address</h1>

      <p className="max-w-sm text-[14.5px] leading-relaxed text-muted">
        {wanted === 'admin'
          ? 'This address serves the guest menu. The dashboard lives on its own address.'
          : 'This address serves the dashboard. The menu lives on its own address.'}
      </p>

      {suggestion && (
        <a
          href={`https://${suggestion}`}
          className="btn-primary mt-1"
          rel="noreferrer"
        >
          Go to {suggestion}
        </a>
      )}
    </main>
  );
}
