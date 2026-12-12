import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/admin/login-form';
import { requireSurface } from '@/lib/data/tenant';

export const metadata: Metadata = { title: 'Sign in' };

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  // This page sits outside adminPageContext, so it does its own check: a
  // domain connected as a guest menu must not show a sign-in form.
  await requireSurface('admin');

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
