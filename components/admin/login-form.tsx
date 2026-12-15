'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApiError, api } from '@/lib/admin/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';

type Choice = { id: string; name: string; slug: string; role: string };

type LoginResult =
  | { status: 'signed_in' }
  | { status: 'choose_restaurant'; restaurants: Choice[] };

export function LoginForm({ restaurantName = null }: { restaurantName?: string | null }) {
  const params = useSearchParams();
  const next = params.get('next') ?? '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Set when one login holds several restaurants and one must be picked. */
  const [choices, setChoices] = useState<Choice[] | null>(null);

  const land = () => {
    // A full navigation, so middleware sees the fresh cookie.
    window.location.href = next.startsWith('/admin') ? next : '/admin';
  };

  async function attempt(restaurantId?: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<LoginResult>('login', {
        email,
        password,
        ...(restaurantId ? { restaurantId } : {}),
      });
      if (res.status === 'choose_restaurant') {
        setChoices(res.restaurants);
        setBusy(false);
        return;
      }
      land();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not sign in. Try again.',
      );
      // Only the password is cleared, so a typo in it does not mean retyping
      // the email as well.
      setPassword('');
      setChoices(null);
      setBusy(false);
    }
  }

  /* -------------------------- restaurant picker -------------------------- */

  if (choices) {
    return (
      <div className="w-full">
        <div className="auth-card">
          <h1>Which restaurant?</h1>
          <p className="mt-1 text-[14.5px] text-muted">
            Your account manages {choices.length} of them. You can switch at any
            time from the dashboard.
          </p>

          <div className="mt-5 space-y-2">
            {choices.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={busy}
                onClick={() => void attempt(c.id)}
                className="flex w-full items-center gap-3 rounded-control border border-border px-3 py-3 text-left hover:border-accent hover:bg-accent-soft disabled:opacity-60"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                  <Icon name="store" size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">
                    {c.name}
                  </span>
                  <span className="block truncate text-[13px] capitalize text-muted">
                    {c.role}
                  </span>
                </span>
                <Icon name="chevron-right" size={16} className="text-muted" />
              </button>
            ))}
          </div>

          {error && (
            <p className="mt-3 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
              <Icon name="alert" size={15} className="mt-0.5" />
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              setChoices(null);
              setPassword('');
            }}
            className="btn-ghost mt-4 w-full py-2 text-[14.5px]"
          >
            Use a different account
          </button>
        </div>
      </div>
    );
  }

  /* ------------------------------ credentials ---------------------------- */

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void attempt();
      }}
      className="w-full"
    >
      <div className="auth-card">
        <p className="text-[12.5px] font-bold uppercase tracking-[0.18em] text-accent">Owner sign in</p>
        <h1 className="mt-3">{restaurantName ? `Welcome back to ${restaurantName}` : 'Welcome back'}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Use your own email and password. There is no public sign-up; an owner
          adds the rest of the team from the dashboard.
        </p>

        <div className="mt-7 space-y-4">
          <Input
            label="Email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@restaurant.com"
          />
          <Input
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p className="mt-3 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
            <Icon name="alert" size={15} className="mt-0.5" />
            {error}
          </p>
        )}

        <Button size="lg" type="submit" loading={busy} className="mt-6 !rounded-pill">
          Sign in <Icon name="arrow-right" size={17} />
        </Button>
      </div>

      <p className="mt-5 text-center text-[13.5px] text-muted">
        Five failed attempts locks this network out for 15 minutes.
      </p>
    </form>
  );
}
