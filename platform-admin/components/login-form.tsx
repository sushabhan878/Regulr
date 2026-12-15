'use client';

import { useState } from 'react';
import { BrandMark } from './brand-mark';
import { Button, Input, RequestError, call } from './ui';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await call('/api/login', 'POST', { email, password });
      window.location.href = '/';
    } catch (err) {
      setError(err instanceof RequestError ? err.message : 'Could not sign in. Try again.');
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <form
      className="auth-card"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className="flex items-center gap-3 text-[20px] font-bold tracking-tight">
        <BrandMark size={40} /> Regulr
      </p>
      <p className="mt-8 text-[12.5px] font-bold uppercase tracking-[0.18em] text-accent">Console</p>
      <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight">Sign in to the console</h1>
      <p className="mt-2 text-[15px] text-muted">For platform administrators only.</p>
      <div className="mt-7 space-y-4">
        <Input label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </div>
      {error && <p className="mt-3 rounded-control bg-bad/10 p-3 text-[14.5px] text-bad">{error}</p>}
      <Button type="submit" loading={busy} className="mt-6 w-full !rounded-full !py-3">
        Sign in
      </Button>
    </form>
  );
}
