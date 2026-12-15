import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/login-form';
import { currentOperator } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await currentOperator()) redirect('/');
  return (
    <div className="auth">
      <LoginForm />
      <p className="mt-6 text-[13.5px] text-muted">Restaurant owners sign in at their own dashboard address.</p>
    </div>
  );
}
