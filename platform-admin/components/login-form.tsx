'use client';

import { useState } from 'react';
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
      className="card w-full max-w-sm p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-control bg-accent font-bold text-white">PC</span>
      <h1 className="mt-4 text-xl font-bold">Platform console</h1>
      <p className="mt-1 text-[14.5px] text-muted">For platform administrators only.</p>
      <div className="mt-5 space-y-3.5">
        <Input label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </div>
      {error && <p className="mt-3 rounded-control bg-bad/10 p-3 text-[14.5px] text-bad">{error}</p>}
      <Button type="submit" loading={busy} className="mt-5 w-full">
        Sign in
      </Button>
    </form>
  );
}
