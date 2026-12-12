import { cookies } from 'next/headers';
import { handler, ok } from '@/lib/api';
import { ADMIN_COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const POST = handler(async () => {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  return ok({ status: 'signed_out' });
});
