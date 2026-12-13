import type { Metadata } from 'next';
import Link from 'next/link';
import { SetPasswordForm } from '@/components/platform/set-password-form';
import { Icon } from '@/components/ui/icon';
import { requireSurface } from '@/lib/data/tenant';
import { peekPasswordLink } from '@/lib/platform/password-links';

export const metadata: Metadata = { title: 'Set your password', referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  await requireSurface('admin');
  const { token = '' } = await searchParams;
  const link = await peekPasswordLink(token);

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        {link ? (
          <SetPasswordForm token={token} email={link.email} name={link.name} />
        ) : (
          <div className="card p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-control bg-danger/10 text-danger">
              <Icon name="alert" size={20} />
            </span>
            <h1 className="mt-4 text-xl font-bold">This link no longer works</h1>
            <p className="mt-1 text-[14.5px] text-muted">
              It has expired or was already used. Ask whoever sent it for a new one. If you have
              already set your password, sign in instead.
            </p>
            <Link href="/admin/login" className="btn-ghost mt-4 block rounded-control py-2.5 text-center font-semibold">
              Go to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
