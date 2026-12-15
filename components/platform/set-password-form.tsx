'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ApiError, api } from '@/lib/admin/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';

export function SetPasswordForm({
  token,
  email,
  name,
}: {
  token: string;
  email: string;
  name: string | null;
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    if (password !== confirm) return setError('The two passwords do not match.');
    setBusy(true);
    setError(null);
    try {
      await api.post('set-password', { token, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save it. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="auth-card">
        <span className="flex h-11 w-11 items-center justify-center rounded-control bg-success/10 text-success">
          <Icon name="check-circle" size={20} />
        </span>
        <h1 className="mt-4">Password set</h1>
        <p className="mt-1 text-[14.5px] text-muted">Sign in with {email} and your new password.</p>
        <Link
          href="/admin/login"
          className="tap mt-5 flex w-full items-center justify-center rounded-control bg-accent px-5 py-3.5 font-semibold text-accent-fg shadow-glow"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form
      className="auth-card"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className="text-[12.5px] font-bold uppercase tracking-[0.18em] text-accent">Set your password</p>
      <h1 className="mt-3">{name ? `Welcome, ${name.split(' ')[0]}` : 'Set your password'}</h1>
      <p className="mt-1 text-[14.5px] text-muted">
        Choose the password you will sign in with as <b className="text-fg">{email}</b>. Only you will know it.
      </p>
      <div className="mt-5 space-y-3.5">
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 10 characters, with a letter and a number."
          required
          autoFocus
        />
        <Input
          label="Type it again"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
      </div>
      {error && (
        <p className="mt-3 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
          <Icon name="alert" size={15} className="mt-0.5" /> {error}
        </p>
      )}
      <Button type="submit" size="lg" loading={busy} className="mt-5">
        Set password
      </Button>
    </form>
  );
}
