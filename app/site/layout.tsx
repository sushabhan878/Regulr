/**
 * The public website.
 *
 * Lives under /site because the guest ordering app already owns `/`, and two
 * route groups cannot both answer the same path. Middleware sends platform
 * website hostnames here and serves /site directly on single-restaurant installs.
 */
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { currentTenant, requireSurface } from '@/lib/data/tenant';
import { HOST_ROLE_HEADER } from '@/lib/tenant-headers';

// Resolved from the hostname, so there is nothing to render at build time.
// The reads underneath (restaurant, menu) are still cached and tag-revalidated,
// which is what keeps this fast.
export const dynamic = 'force-dynamic';

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // A domain connected as a guest menu or a dashboard does not serve the
  // website. Middleware enforces this for the platform's own hostnames; a
  // custom one needs the database, so it is checked here.
  await requireSurface('site');
  if ((await headers()).get(HOST_ROLE_HEADER) === 'foreign' && (await currentTenant()).surface === 'site') {
    notFound();
  }
  return <>{children}</>;
}
