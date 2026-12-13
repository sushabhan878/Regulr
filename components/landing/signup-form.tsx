'use client';

import { useEffect, useRef, useState } from 'react';
import { slugProblem, suggestSlug } from '@/lib/platform/slug-rules';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';

const EMPTY = {
  restaurantName: '',
  slug: '',
  ownerName: '',
  email: '',
  phone: '',
  city: '',
  message: '',
  website: '',
};

type SlugState = { kind: 'idle' } | { kind: 'checking' } | { kind: 'free' } | { kind: 'bad'; reason: string };

export function SignupForm({ addressPreview }: { addressPreview: string | null }) {
  const [form, setForm] = useState(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<SlugState>({ kind: 'idle' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const slug = form.slug;
    if (!slug) return setSlugState({ kind: 'idle' });
    const problem = slugProblem(slug);
    if (problem) return setSlugState({ kind: 'bad', reason: problem });
    setSlugState({ kind: 'checking' });
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/signup/check?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' });
        const body = (await res.json()) as { data?: { available: boolean; reason?: string } };
        if (mine !== seq.current || !body.data) return;
        setSlugState(body.data.available ? { kind: 'free' } : { kind: 'bad', reason: body.data.reason ?? 'Not available.' });
      } catch {
        if (mine === seq.current) setSlugState({ kind: 'idle' });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [form.slug]);

  const set =
    (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setForm((f) => {
        const next = { ...f, [key]: value };
        if (key === 'restaurantName' && !slugTouched) next.slug = suggestSlug(value);
        if (key === 'slug') next.slug = value.toLowerCase().replace(/[^a-z0-9-]/g, '');
        return next;
      });
      if (key === 'slug') setSlugTouched(true);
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
        <h2 className="mt-4 text-xl font-bold">Thanks, {form.ownerName.split(' ')[0]}!</h2>
        <p className="mt-1 text-[15px] text-muted">
          We have your details for <b className="text-fg">{form.restaurantName}</b>. We will call or email you shortly to
          set up your account.
        </p>
      </div>
    );
  }

  const preview = addressPreview && form.slug ? addressPreview.replace('your-address', form.slug) : null;
  const slugHint =
    slugState.kind === 'checking'
      ? 'Checking…'
      : slugState.kind === 'free'
        ? `Available${preview ? `: ${preview}` : ''}. It is printed on your QR codes, so pick one you will keep.`
        : 'Your menu’s web address. It is printed on your QR codes, so pick one you will keep.';

  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Input label="Restaurant name" required value={form.restaurantName} onChange={set('restaurantName')} error={errors.restaurantName} />
      <Input
        label="Web address"
        required
        value={form.slug}
        onChange={set('slug')}
        error={slugState.kind === 'bad' ? slugState.reason : errors.slug}
        hint={slugHint}
        spellCheck={false}
        autoCapitalize="none"
        placeholder="spice-route"
      />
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
      <Button type="submit" size="lg" loading={busy} disabled={slugState.kind === 'bad' || slugState.kind === 'checking'}>
        Get started
      </Button>
      <p className="text-center text-[13px] text-muted">We only use these details to set up your account and contact you about it.</p>
    </form>
  );
}
