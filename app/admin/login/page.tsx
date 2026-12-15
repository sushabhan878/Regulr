import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthFrame } from '@/components/admin/auth-frame';
import { LoginForm } from '@/components/admin/login-form';
import { getRestaurant } from '@/lib/data/restaurant';
import { requireSurface } from '@/lib/data/tenant';

export const metadata: Metadata = { title: 'Sign in' };

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  // This page sits outside adminPageContext, so it does its own check: a
  // domain connected as a guest menu must not show a sign-in form.
  await requireSurface('admin');

  const restaurant = await getRestaurant().catch(() => null);

  return (
    <AuthFrame restaurantName={restaurant?.name}>
      <Suspense fallback={null}>
        <LoginForm restaurantName={restaurant?.name ?? null} />
      </Suspense>
    </AuthFrame>
  );
}
