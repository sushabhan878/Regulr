'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SiteContent } from '@/db/schema';
import { ApiError, api } from '@/lib/admin/client';
import { TEMPLATES, templateMeta, type TemplateId } from '@/lib/site/templates';
import type { SiteView } from '@/lib/site/view';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Toggle } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { useToast } from '@/components/ui/toast';
import { ImageField } from './image-field';
import { TemplateThumb } from './template-thumb';

type Published = { revision: string; template: TemplateId; content: SiteContent };
type Tab = 'templates' | 'content' | 'visit';
const TABS: { id: Tab; label: string }[] = [
  { id: 'templates', label: 'Design' },
  { id: 'content', label: 'Page content' },
  { id: 'visit', label: 'Visit & search' },
];
const EMPTY_HIGHLIGHT = { title: '', body: '' };
const SECTION_CONTROLS = [
  { key: 'showAbout', label: 'Story' },
  { key: 'showHighlights', label: 'Highlights' },
  { key: 'showMenu', label: 'Menu highlights' },
  { key: 'showOffers', label: 'Public offers' },
  { key: 'showGallery', label: 'Gallery' },
  { key: 'showQuote', label: 'Guest quote' },
  { key: 'showVisit', label: 'Visit details' },
] as const;

export function WebsiteEditor({ initial, selected, restaurantName, siteUrl, draftScope }: {
  initial: Published;
  selected?: TemplateId;
  restaurantName: string;
  siteUrl: string | null;
  draftScope: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [published, setPublished] = useState(initial);
  const [template, setTemplate] = useState(selected ?? initial.template);
  const [content, setContent] = useState(initial.content);
  const [tab, setTab] = useState<Tab>('templates');
  const [busy, setBusy] = useState<'preview' | 'publish' | null>(null);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [stale, setStale] = useState(false);
  const [preview, setPreview] = useState<{ view: SiteView; snapshot: string } | null>(null);
  const [restored, setRestored] = useState(false);
  const restoredKey = useRef<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const previewRef = useRef<HTMLElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const snapshot = JSON.stringify({ template, content });
  const dirty = snapshot !== JSON.stringify({ template: published.template, content: published.content });
  const meta = templateMeta(template);
  const draftKey = `restaurant-website:${draftScope}`;

  useEffect(() => {
    if (restoredKey.current === draftKey) return;
    restoredKey.current = draftKey;
    try {
      const value = sessionStorage.getItem(draftKey);
      if (value) {
        const saved = JSON.parse(value) as Published;
        if (saved.revision === initial.revision) {
          setContent(saved.content);
          setTemplate(selected ?? saved.template);
        }
      }
    } catch {
      // Editing still works when the browser blocks session storage.
    }
    setRestored(true);
  }, [draftKey, initial.revision, selected]);

  useEffect(() => {
    if (!restored) return;
    try {
      if (dirty) sessionStorage.setItem(draftKey, JSON.stringify({ revision: published.revision, template, content }));
      else sessionStorage.removeItem(draftKey);
    } catch {
      // Publishing is independent of browser storage.
    }
  }, [content, draftKey, dirty, published.revision, restored, template]);

  useEffect(() => {
    if (!preview) return;
    const send = () => frame.current?.contentWindow?.postMessage(
      { type: 'restaurant-website-draft', view: preview.view }, window.location.origin,
    );
    const onReady = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow &&
          event.data === 'restaurant-website-preview-ready') send();
    };
    window.addEventListener('message', onReady);
    send();
    return () => window.removeEventListener('message', onReady);
  }, [preview]);

  function set<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    setContent((current) => ({ ...current, [key]: value }));
  }

  function setHighlight(index: number, field: 'title' | 'body', value: string) {
    setContent((current) => {
      const highlights = Array.from({ length: 4 }, (_, i) => current.highlights?.[i] ?? EMPTY_HIGHLIGHT);
      highlights[index] = { ...highlights[index], [field]: value };
      return { ...current, highlights };
    });
  }

  function setGalleryImage(index: number, value: string) {
    setContent((current) => ({
      ...current,
      gallery: Array.from({ length: Math.max(index + 1, current.gallery?.length ?? 0) },
        (_, i) => i === index ? value : current.gallery?.[i] ?? ''),
    }));
  }

  function fieldError(key: string) {
    return errors[`content.${key}`];
  }

  function showError(err: unknown) {
    const fields = err instanceof ApiError ? err.fields ?? {} : {};
    setErrors(fields);
    setError(err instanceof ApiError ? err.message : 'The request failed. Try again.');
    setStale(err instanceof ApiError && err.status === 409);
    const first = Object.keys(fields)[0];
    if (first?.startsWith('content.')) {
      const field = first.split('.')[1];
      setTab(['name', 'logoUrl', 'accent'].includes(field) ? 'templates'
        : /^(booking|map|seo|visit)/.test(field) ? 'visit' : 'content');
    }
  }

  async function publish() {
    if (busy || !dirty) return;
    setBusy('publish');
    setError('');
    setErrors({});
    try {
      const result = await api.patch<{ data: Published }>('website', { template, content, revision: published.revision });
      setPublished(result.data);
      setContent((current) => current === content ? result.data.content : current);
      toast('Website changes published.');
      router.refresh();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  }

  async function showPreview() {
    if (busy) return;
    setBusy('preview');
    setError('');
    setErrors({});
    try {
      const result = await api.post<{ data: SiteView }>('website', { template, content });
      setPreview({ view: result.data, snapshot });
      requestAnimationFrame(() => previewRef.current?.scrollIntoView({ block: 'start' }));
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  }

  const textField = (key: keyof SiteContent, label: string, maxLength: number, placeholder?: string) => (
    <Input label={label} maxLength={maxLength} placeholder={placeholder}
      value={String(content[key] ?? '')} error={fieldError(key)}
      onChange={(event) => set(key, event.target.value)} />
  );

  const picture = (key: 'logoUrl' | 'heroImageUrl' | 'aboutImageUrl', label: string, aspect?: string) => (
    <WebsiteImage label={label} value={content[key] ?? ''} error={fieldError(key)}
      aspect={aspect} onChange={(value) => set(key, value)} />
  );

  const gallery = content.gallery ?? [];
  const filledSlots = gallery.reduce((last, value, index) => value ? index + 1 : last, 0);
  const gallerySlots = Math.min(8, filledSlots + 1);

  return (
    <div className="min-h-full bg-surface-2">
      <header className="border-b border-border bg-[#172e28] px-4 py-8 text-[#fff9ed] sm:px-8 sm:py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-5">
          <div>
            <Link href="/admin/profile#website" className="text-sm font-semibold text-[#ceeadc] underline decoration-white/30 underline-offset-4">Website settings</Link>
            <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-5xl">Customize your website</h1>
            <p className="mt-2 text-sm text-[#d3e3d8]">{restaurantName} · {templateMeta(published.template).name}</p>
          </div>
          {siteUrl ? <a href={siteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            View live site <Icon name="external-link" size={15} />
          </a> : <Link href="/admin/profile#addresses" className="text-sm font-semibold text-[#ceeadc] underline">Connect a website domain</Link>}
        </div>
      </header>

      <div className="sticky top-0 z-10 border-b border-border bg-surface px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1" aria-label="Website editor">
            {TABS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
                className={cn('rounded-control px-3 py-2 text-sm font-semibold', tab === id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2')}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span aria-live="polite" className="mr-1 text-xs font-medium text-muted">{dirty ? 'Unpublished changes' : 'All changes published'}</span>
            <Button size="sm" variant="secondary" loading={busy === 'preview'} disabled={Boolean(busy)} onClick={() => void showPreview()}>Preview</Button>
            <Button size="sm" loading={busy === 'publish'} disabled={!dirty || Boolean(busy) || stale} onClick={() => void publish()}>Publish changes</Button>
            {dirty && <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={() => {
              setTemplate(published.template);
              setContent(published.content);
              setErrors({});
              setError('');
              setPreview(null);
            }}>Discard edits</Button>}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
        {error && <div role="alert" className="rounded-control border border-danger/30 bg-surface p-3 text-sm text-danger">
          {error}
          {stale && <button type="button" className="ml-2 font-semibold underline" onClick={() => window.location.reload()}>Reload editor</button>}
        </div>}

        <fieldset disabled={Boolean(busy)} className="min-w-0 space-y-5">
          <legend className="sr-only">{TABS.find((item) => item.id === tab)?.label}</legend>
          {tab === 'templates' && (
            <>
              <EditorPanel title="Choose a template">
                <p className="text-sm text-muted">Photography in the gallery shows each design’s style. Preview uses your own restaurant details and photos.</p>
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {TEMPLATES.map((item) => (
                    <li key={item.id} className="flex flex-col gap-1.5">
                      <button type="button" aria-pressed={template === item.id} onClick={() => setTemplate(item.id)}
                        className={cn('h-full w-full rounded-card border bg-surface p-2.5 text-left transition-colors hover:border-accent',
                          template === item.id ? 'border-accent ring-1 ring-accent' : 'border-border')}>
                        <TemplateThumb meta={item} />
                        <span className="flex items-center justify-between gap-2 px-1 pt-2">
                          <span className="font-bold">{item.name}</span>
                          {template === item.id && <Icon name="check" size={17} className="text-accent" />}
                        </span>
                        <span className="block px-1 pb-1 pt-0.5 text-xs text-muted">{item.bestFor}</span>
                      </button>
                      <a href={`/admin/website/preview/${item.id}`} target="_blank" rel="noreferrer"
                        className="w-fit px-2 text-xs font-semibold text-accent underline" aria-label={`Open ${item.name} full preview`}>
                        Full preview
                      </a>
                    </li>
                  ))}
                </ul>
              </EditorPanel>
              <EditorPanel title="Website branding">
                <div className="grid gap-4 sm:grid-cols-2">
                  {textField('name', 'Website name', 100, restaurantName)}
                  <div className="flex items-end gap-2">
                    <input aria-label="Pick accent color" type="color" value={/^#[0-9a-f]{6}$/i.test(content.accent ?? '') ? content.accent : meta.swatch.accent}
                      onChange={(event) => set('accent', event.target.value)} className="h-11 w-12 shrink-0 cursor-pointer rounded-control border border-border bg-surface p-1" />
                    {textField('accent', 'Accent color', 7, meta.swatch.accent)}
                  </div>
                </div>
                {picture('logoUrl', 'Website logo', 'aspect-square')}
                <p className="text-sm text-muted">Leave an override blank to use your restaurant’s name and logo or the template’s accent.</p>
              </EditorPanel>
            </>
          )}
          {tab === 'content' && (
            <>
              <EditorPanel title="Opening section">
                {textField('eyebrow', 'Short line above the headline', 80)}
                {textField('headline', 'Headline', 120, content.name || restaurantName)}
                <Textarea label="Intro" value={content.subline ?? ''} maxLength={280} error={fieldError('subline')}
                  placeholder="Uses your restaurant tagline" onChange={(event) => set('subline', event.target.value)} />
                {textField('ctaLabel', 'Menu button text', 40, 'See the menu')}
                {picture('heroImageUrl', 'Hero photo', 'aspect-video')}
              </EditorPanel>
              <EditorPanel title="Story">
                {textField('aboutTitle', 'Story heading', 80, 'Our story')}
                <Textarea label="Story" value={content.aboutBody ?? ''} maxLength={2400} rows={6} error={fieldError('aboutBody')}
                  onChange={(event) => set('aboutBody', event.target.value)} />
                {picture('aboutImageUrl', 'Story photo')}
              </EditorPanel>
              <EditorPanel title="Highlights">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="grid gap-3 sm:grid-cols-[1fr_1.5fr]">
                    {(['title', 'body'] as const).map((field) => (
                      <Input key={field} label={`Highlight ${i + 1} ${field === 'body' ? 'description' : 'title'}`}
                        maxLength={field === 'body' ? 220 : 60} error={fieldError(`highlights.${i}.${field}`)}
                        value={content.highlights?.[i]?.[field] ?? ''} onChange={(event) => setHighlight(i, field, event.target.value)} />
                    ))}
                  </div>
                ))}
              </EditorPanel>
              <EditorPanel title="Menu and gallery">
                {textField('menuTitle', 'Menu section heading', 80)}
                {textField('galleryTitle', 'Gallery heading', 80)}
                <p className="text-sm text-muted">The website uses your current dishes and prices. With no gallery photos, it shows your menu photos.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {Array.from({ length: gallerySlots }, (_, i) => (
                    <WebsiteImage key={i} label={`Gallery photo ${i + 1}`} value={gallery[i] ?? ''}
                      error={fieldError(`gallery.${i}`)} aspect="aspect-square" onChange={(value) => setGalleryImage(i, value)} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 text-sm font-semibold text-accent">
                  <Link href="/admin/menu" target="_blank" rel="noreferrer" className="underline">Edit menu</Link>
                  <Link href="/admin/offers" target="_blank" rel="noreferrer" className="underline">Edit offers</Link>
                </div>
              </EditorPanel>
              <EditorPanel title="Guest quote">
                <Textarea label="Quote" value={content.quote ?? ''} maxLength={300} error={fieldError('quote')}
                  onChange={(event) => set('quote', event.target.value)} />
                {textField('quoteBy', 'Attribution', 60)}
              </EditorPanel>
              <EditorPanel title="Visible sections">
                <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
                  {SECTION_CONTROLS.map(({ key, label }) => (
                    <Toggle key={key} label={label} checked={content[key] !== false} onChange={(value) => set(key, value)} />
                  ))}
                </div>
              </EditorPanel>
            </>
          )}
          {tab === 'visit' && (
            <>
              <EditorPanel title="Visit and reservations">
                <p className="text-sm text-muted">Address, hours, contact details and social links come from your restaurant profile.</p>
                <Link href="/admin/profile" target="_blank" rel="noreferrer" className="inline-block text-sm font-semibold text-accent underline">Edit restaurant profile</Link>
                {textField('visitTitle', 'Visit section heading', 80)}
                {textField('mapEmbedUrl', 'Google Maps embed address', 1200, 'https://www.google.com/maps/embed?…')}
                <p className="text-sm text-muted">In Google Maps, choose Share, then Embed a map, and copy the iframe’s address.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {textField('bookingUrl', 'Reservation link', 500, 'https://…')}
                  {textField('bookingLabel', 'Reservation button text', 40, 'Reserve a table')}
                </div>
              </EditorPanel>
              <EditorPanel title="Search and link sharing">
                {textField('seoTitle', 'Page title', 70, content.name || restaurantName)}
                <Textarea label="Page description" value={content.seoDescription ?? ''} error={fieldError('seoDescription')}
                  placeholder="Uses the opening section intro" maxLength={160} onChange={(event) => set('seoDescription', event.target.value)} />
                <p className="text-sm text-muted">The hero photo is used for the link preview.</p>
              </EditorPanel>
            </>
          )}
        </fieldset>

        {preview && (
          <section ref={previewRef} className="scroll-mt-32 rounded-card border border-border bg-surface p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold">Website preview</h2>
                {preview.snapshot !== snapshot && <p className="text-xs text-muted">Choose Preview again to see your latest edits.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" aria-pressed={!mobile} onClick={() => setMobile(false)}>Desktop</Button>
                <Button size="sm" variant="secondary" aria-pressed={mobile} onClick={() => setMobile(true)}>Mobile</Button>
                <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>Close</Button>
              </div>
            </div>
            <div className="rounded-control bg-surface-2 p-1">
              <iframe ref={frame} title="Restaurant website preview" src={`/admin/website/preview/${published.template}?embed=1`}
                className={cn('mx-auto block h-[72vh] w-full rounded-control border border-border bg-white', mobile && 'max-w-[390px]')} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function EditorPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card space-y-4 p-4 sm:p-6"><h2 className="text-lg font-bold">{title}</h2>{children}</section>;
}

function WebsiteImage({ label, value, error, aspect, onChange }: {
  label: string; value: string; error?: string; aspect?: string; onChange: (url: string) => void;
}) {
  return (
    <div className="space-y-2">
      <ImageField label={label} value={value} onChange={onChange} aspect={aspect} folder="branding" />
      <details open={error ? true : undefined}>
        <summary className="cursor-pointer text-sm text-muted">Use an image address</summary>
        <div className="pt-2"><Input label={`${label} address`} type="url" maxLength={500} value={value}
          error={error} hint="Cloudinary and Unsplash image addresses are supported."
          onChange={(event) => onChange(event.target.value)} /></div>
      </details>
    </div>
  );
}
