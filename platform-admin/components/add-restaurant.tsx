'use client';

import { useEffect, useRef, useState } from 'react';
import { slugProblem, suggestSlug } from '@/lib/slug-rules';
import { Button, Input, Modal, RequestError, call } from './ui';

export type Prefill = {
  name?: string;
  slug?: string;
  ownerName?: string;
  ownerEmail?: string;
  phone?: string;
  city?: string;
  signupId?: string;
};

export type Created = { id: string; name: string; slug: string; ownerIsNew: boolean; setupLink: string | null; ownerEmail: string };

type SlugState = { kind: 'idle' } | { kind: 'checking' } | { kind: 'free' } | { kind: 'bad'; reason: string };

const EMPTY = { name: '', slug: '', ownerName: '', ownerEmail: '', phone: '', city: '' };

/** Used for a deal done offline, and to turn a signup request into a restaurant. */
export function AddRestaurant({
  open,
  prefill,
  domain,
  onClose,
  onCreated,
}: {
  open: boolean;
  prefill?: Prefill | null;
  domain: string | null;
  onClose: () => void;
  onCreated: (r: Created) => void;
}) {
  const [form, setForm] = useState(EMPTY);
  const [starter, setStarter] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<SlugState>({ kind: 'idle' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: prefill?.name ?? '',
      slug: prefill?.slug ?? '',
      ownerName: prefill?.ownerName ?? '',
      ownerEmail: prefill?.ownerEmail ?? '',
      phone: prefill?.phone ?? '',
      city: prefill?.city ?? '',
    });
    setSlugTouched(Boolean(prefill?.slug));
    setStarter(true);
    setErrors({});
  }, [open, prefill]);

  useEffect(() => {
    const slug = form.slug;
    if (!slug) return setSlugState({ kind: 'idle' });
    const problem = slugProblem(slug);
    if (problem) return setSlugState({ kind: 'bad', reason: problem });
    setSlugState({ kind: 'checking' });
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const res = await call<{ data: { available: boolean; reason?: string } }>(`/api/slug?slug=${encodeURIComponent(slug)}`);
        if (mine !== seq.current) return;
        setSlugState(res.data.available ? { kind: 'free' } : { kind: 'bad', reason: res.data.reason ?? 'Not available.' });
      } catch {
        if (mine === seq.current) setSlugState({ kind: 'idle' });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [form.slug]);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === 'name' && !slugTouched) next.slug = suggestSlug(value);
      if (key === 'slug') next.slug = value.toLowerCase().replace(/[^a-z0-9-]/g, '');
      return next;
    });
    if (key === 'slug') setSlugTouched(true);
  };

  async function submit() {
    setBusy(true);
    setErrors({});
    try {
      const res = await call<{ data: Omit<Created, 'ownerEmail'> }>('/api/restaurants', 'POST', {
        ...form,
        starter,
        ...(prefill?.signupId ? { signupId: prefill.signupId } : {}),
      });
      onCreated({ ...res.data, ownerEmail: form.ownerEmail });
    } catch (err) {
      setErrors(err instanceof RequestError ? (err.fields ?? { form: err.message }) : { form: 'Could not add it. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  const address = domain && form.slug ? `menu-${form.slug}.${domain}` : null;
  const slugHint =
    slugState.kind === 'checking'
      ? 'Checking…'
      : slugState.kind === 'free'
        ? `Available${address ? `: ${address}` : ''}. Printed on every QR code, so it cannot change later.`
        : 'Printed on every QR code, so it cannot change later.';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={prefill?.signupId ? 'Create restaurant from request' : 'Add restaurant'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} disabled={slugState.kind === 'bad' || slugState.kind === 'checking'} onClick={() => void submit()}>
            Create restaurant
          </Button>
        </div>
      }
    >
      <form
        className="space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Input label="Restaurant name" required value={form.name} onChange={set('name')} error={errors.name} autoFocus />
        <Input
          label="Address"
          required
          value={form.slug}
          onChange={set('slug')}
          error={slugState.kind === 'bad' ? slugState.reason : errors.slug}
          hint={slugHint}
          spellCheck={false}
          autoCapitalize="none"
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Input label="Owner name" required value={form.ownerName} onChange={set('ownerName')} error={errors.ownerName} />
          <Input label="Owner email" type="email" required value={form.ownerEmail} onChange={set('ownerEmail')} error={errors.ownerEmail} />
          <Input label="Phone" type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
          <Input label="City" value={form.city} onChange={set('city')} error={errors.city} />
        </div>
        <label className="flex items-start gap-2.5 text-[14.5px]">
          <input type="checkbox" checked={starter} onChange={(e) => setStarter(e.target.checked)} className="mt-1 h-4 w-4 accent-accent" />
          <span>
            Add a starter menu and 6 tables
            <span className="block text-[13px] text-muted">Sample dishes are marked, so the owner can edit or delete them.</span>
          </span>
        </label>
        {errors.form && <p className="rounded-control bg-bad/10 p-3 text-[14.5px] text-bad">{errors.form}</p>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
