import { Icon } from '@/components/ui/icon';

/**
 * The global 404. Reached by `notFound()` - most importantly from
 * `requireRestaurant()`, when a hostname points at this deployment but no
 * restaurant has claimed it.
 *
 * It names no restaurant and offers no link onward: on an unclaimed hostname
 * there is nothing to send anyone to, and listing the platform's tenants here
 * would be an odd thing to do.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-control bg-surface-2 text-muted">
        <Icon name="search" size={22} />
      </span>
      <h1 className="text-lg font-bold">Page not found</h1>
      <p className="max-w-sm text-[14.5px] leading-relaxed text-muted">
        This address is not serving a menu. If you scanned a QR code on a table,
        ask a steward - the code may have been replaced.
      </p>
    </main>
  );
}
