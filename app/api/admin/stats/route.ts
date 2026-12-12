import { handler, ok } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { getDashboardStats } from '@/lib/admin/stats';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;
  const restaurant = ctx.restaurant;
  return ok(await getDashboardStats(restaurant.id));
});
