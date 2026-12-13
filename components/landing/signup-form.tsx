'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';

const EMPTY = {
  restaurantName: '',
  ownerName: '',
  email: '',
  phone: '',
  city: '',
  message: '',
  website: '',
};

export function SignupForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const set =
    (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setForm((f) => ({ ...f, [key]: value }));
    };

  async function submit() {
    setBusy(true);
    setErrors({});
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) return setDone(true);
      const body = (await res.json().catch(() => ({}))) as { message?: string; fields?: Record<string, string> };
      setErrors(body.fields ?? { form: body.message ?? 'Something went wrong. Try again.' });
    } catch {
      setErrors({ form: 'Could not send. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="card p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-control bg-success/10 text-success">
          <Icon name="check-circle" size={20} />
        </span>
        <h2 className="mt-4 text-xl font-bold">Thanks, {form.ownerName.split(' ')[0]}! Check your inbox</h2>
        <p className="mt-1 text-[15px] text-muted">
          We have emailed your login details for <b className="text-fg">{form.restaurantName}</b> to{' '}
          <b className="text-fg">{form.email}</b>: your dashboard address, your email and a password. It can take a minute
          to arrive; check your spam folder if you do not see it.
        </p>
      </div>
    );
  }

  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Input label="Restaurant name" required value={form.restaurantName} onChange={set('restaurantName')} error={errors.restaurantName} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Your name" required value={form.ownerName} onChange={set('ownerName')} error={errors.ownerName} autoComplete="name" />
        <Input label="City" value={form.city} onChange={set('city')} error={errors.city} />
        <Input label="Email" type="email" required value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <Input label="Phone" type="tel" required value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
      </div>
      <Textarea
        label="Anything we should know?"
        value={form.message}
        onChange={set('message')}
        error={errors.message}
        rows={3}
        placeholder="Number of tables, outlets, when you want to start…"
      />
      {/* Hidden from people; bots fill it in. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={form.website}
        onChange={set('website')}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        aria-hidden="true"
      />
      {errors.form && (
        <p className="flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
          <Icon name="alert" size={15} className="mt-0.5" /> {errors.form}
        </p>
      )}
      <Button type="submit" size="lg" loading={busy}>
        Get started
      </Button>
      <p className="text-center text-[13px] text-muted">We only use these details to set up your account and contact you about it.</p>
    </form>
  );
}
