import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/login-form';
import { currentOperator } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await currentOperator()) redirect('/');
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <LoginForm />
    </div>
  );
}
