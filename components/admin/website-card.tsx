'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { WebsiteMode } from '@/db/schema';
import { ApiError, api } from '@/lib/admin/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { useToast } from '@/components/ui/toast';

const MODES = [
  { value: 'none', label: 'No website', detail: 'Guests can still use your QR menu.' },
  { value: 'external', label: 'Existing website', detail: 'Use the web address you already have.' },
  { value: 'hosted', label: 'Build a website', detail: 'Pick a template and design your own site, with your live menu and hours.' },
] satisfies { value: WebsiteMode; label: string; detail: string }[];

export function WebsiteCard({ current, siteUrl, built = false }: {
  current: { mode: WebsiteMode; url: string };
  built?: boolean;
  siteUrl: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = useState(current.mode);
  const [url, setUrl] = useState(current.url);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed = mode !== current.mode || (mode === 'external' && url !== current.url);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const response = await api.put<{ data: { url: string; built: boolean } }>('website', {
        mode,
        ...(mode === 'external' ? { url } : {}),
      });
      setUrl(response.data.url);
      toast(mode === 'hosted' ? 'Now design your website.' : 'Website settings saved.');
      if (mode === 'hosted') router.push(response.data.built ? '/admin/website' : '/admin/website/templates');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save website settings.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="website" className="card p-4 sm:p-6">
      <h2 className="text-lg font-bold">Website</h2>
      <form className="mt-4 space-y-4" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-3">
          <legend className="sr-only">Website mode</legend>
          {MODES.map((option) => (
            <label key={option.value} className="flex cursor-pointer items-start gap-2 rounded-control border border-border p-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="radio" name="website-mode" value={option.value} checked={mode === option.value}
                onChange={() => { setMode(option.value); setError(''); }} className="mt-1 accent-[var(--accent)]" />
              <span>
                <span className="block text-sm font-bold">{option.label}</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted">{option.detail}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {mode === 'external' && (
          <Input label="Website address" value={url} maxLength={500} placeholder="https://yourrestaurant.com"
            disabled={busy} onChange={(event) => setUrl(event.target.value)} error={error} />
        )}
        {mode !== 'external' && error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          {changed && <Button type="submit" loading={busy}>{mode === 'hosted' ? 'Choose a template' : 'Save website settings'}</Button>}
          {mode === 'hosted' && current.mode === 'hosted' && (
            <>
              <Link href={built ? '/admin/website' : '/admin/website/templates'} className="btn-primary px-4 py-2 text-sm">
                <Icon name="palette" size={16} /> {built ? 'Open the website builder' : 'Choose a template'}
              </Link>
              {siteUrl && <a href={siteUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-accent">View live site</a>}
            </>
          )}
        </div>
      </form>
    </section>
  );
}
