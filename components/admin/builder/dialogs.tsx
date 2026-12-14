'use client';

import { useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { ApiError, api } from '@/lib/admin/client';
import { SECTIONS, SECTION_TYPES, type SectionType } from '@/lib/site/doc';
import { STOCK, STOCK_CATEGORIES, stock, type StockCategory } from '@/lib/site/stock';
import { cn } from '@/lib/utils';

/* ------------------------------ add a section ----------------------------- */

/** A tiny line drawing of each section, so the choice is visual. */
function SectionSketch({ type }: { type: SectionType }) {
  const bar = (x: number, y: number, w: number, h = 3, o = 0.35) => <rect x={x} y={y} width={w} height={h} rx={1.5} fill="currentColor" opacity={o} />;
  const box = (x: number, y: number, w: number, h: number, o = 0.18) => <rect x={x} y={y} width={w} height={h} rx={3} fill="currentColor" opacity={o} />;
  const art: Record<SectionType, React.ReactNode> = {
    hero: <>{box(0, 0, 120, 70, 0.22)}{bar(10, 34, 60, 6, 0.7)}{bar(10, 45, 40)}{box(10, 54, 24, 8, 0.6)}</>,
    story: <>{box(8, 10, 44, 50)}{bar(62, 18, 40, 5, 0.6)}{bar(62, 30, 50)}{bar(62, 37, 46)}{bar(62, 44, 50)}</>,
    features: <>{[8, 45, 82].map((x) => <g key={x}>{box(x, 14, 30, 42, 0.14)}<circle cx={x + 9} cy={24} r={5} fill="currentColor" opacity={0.5} />{bar(x + 4, 35, 20)}{bar(x + 4, 42, 16)}</g>)}</>,
    menu: <>{bar(40, 8, 40, 5, 0.6)}{[22, 32, 42, 52].map((y) => <g key={y}>{bar(10, y, 36)}{bar(50, y + 1, 40, 1, 0.25)}{bar(96, y, 14, 3, 0.6)}</g>)}</>,
    gallery: <>{[8, 36, 64, 92].map((x) => <g key={x}>{box(x, 14, 22, 20, 0.25)}{box(x, 38, 22, 20, 0.18)}</g>)}</>,
    reviews: <>{[8, 45, 82].map((x) => <g key={x}>{box(x, 14, 30, 42, 0.12)}{bar(x + 4, 20, 14, 3, 0.6)}{bar(x + 4, 28, 22)}{bar(x + 4, 34, 18)}{bar(x + 4, 46, 12, 3, 0.5)}</g>)}</>,
    stats: <>{box(0, 0, 120, 70, 0.1)}{[14, 50, 86].map((x) => <g key={x}>{bar(x, 24, 20, 12, 0.6)}{bar(x - 2, 42, 24)}</g>)}</>,
    offers: <>{box(0, 0, 120, 70, 0.25)}{[10, 64].map((x) => <g key={x}><rect x={x} y={16} width={46} height={38} rx={4} fill="none" stroke="currentColor" strokeDasharray="3 2" opacity={0.6} />{bar(x + 6, 26, 28, 4, 0.7)}{bar(x + 6, 36, 20)}</g>)}</>,
    cta: <>{box(0, 0, 120, 70, 0.3)}{bar(30, 24, 60, 6, 0.7)}{bar(38, 36, 44)}{box(46, 46, 28, 9, 0.7)}</>,
    visit: <>{bar(8, 14, 34, 5, 0.6)}{[26, 33, 40, 47].map((y) => <g key={y}>{bar(8, y, 44)}</g>)}{box(64, 10, 48, 50, 0.22)}<circle cx={88} cy={32} r={4} fill="currentColor" opacity={0.6} /></>,
    ticker: <>{box(0, 22, 120, 26, 0.3)}{[6, 40, 74, 108].map((x) => bar(x, 32, 26, 6, 0.65))}</>,
  };
  return <svg viewBox="0 0 120 70" className="h-full w-full text-fg" aria-hidden="true">{art[type]}</svg>;
}

export function AddSectionDialog({ open, onClose, onAdd }: {
  open: boolean;
  onClose: () => void;
  onAdd: (type: SectionType) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Add a section" width="max-w-3xl">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SECTION_TYPES.map((type) => {
          const spec = SECTIONS[type];
          return (
            <li key={type}>
              <button type="button" onClick={() => onAdd(type)}
                className="group flex h-full w-full flex-col gap-2 rounded-card border border-border bg-surface p-3 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-card">
                <span className="block aspect-[12/7] w-full overflow-hidden rounded-control bg-surface-2 p-2 transition-colors group-hover:bg-accent-soft">
                  <SectionSketch type={type} />
                </span>
                <span className="flex items-center gap-2 font-bold">
                  {spec.label}
                  {'live' in spec && spec.live && <span className="rounded-pill bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">Live data</span>}
                </span>
                <span className="text-[13px] leading-snug text-muted">{spec.blurb}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

/* ------------------------------ choose a photo ---------------------------- */

type Ticket = { cloudName: string; apiKey: string; timestamp: number; folder: string; signature: string; uploadUrl: string };
type Tab = 'stock' | 'menu' | 'upload';

export function ImagePicker({ open, onClose, onPick, onRemove, current, menuPhotos }: {
  open: boolean;
  onClose: () => void;
  onPick: (url: string) => void;
  onRemove?: () => void;
  current: string;
  menuPhotos: { url: string; name: string }[];
}) {
  const [tab, setTab] = useState<Tab>('stock');
  const [cat, setCat] = useState<StockCategory | 'All'>('All');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const photos = useMemo(() => (cat === 'All' ? STOCK : STOCK.filter((p) => p.cat === cat)), [cat]);

  async function upload(file: File) {
    if (!file.type.startsWith('image/')) return setError('That is not an image file.');
    if (file.size > 8 * 1024 * 1024) return setError('That image is over 8 MB. Choose a smaller one.');
    setBusy(true);
    setError('');
    try {
      const ticket = await api.post<Ticket>('upload?folder=branding');
      const form = new FormData();
      form.append('file', file);
      form.append('api_key', ticket.apiKey);
      form.append('timestamp', String(ticket.timestamp));
      form.append('folder', ticket.folder);
      form.append('signature', ticket.signature);
      const res = await fetch(ticket.uploadUrl, { method: 'POST', body: form });
      const json = (await res.json().catch(() => null)) as { secure_url?: string; error?: { message?: string } } | null;
      if (!res.ok || !json?.secure_url) throw new Error(json?.error?.message ?? 'The upload was refused.');
      onPick(json.secure_url);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 501
        ? 'Photo uploads are not set up on this server yet (Cloudinary). Pick one of the free photos instead.'
        : err instanceof Error ? err.message : 'Upload failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'stock', label: 'Free photos' },
    ...(menuPhotos.length ? [{ id: 'menu' as const, label: 'Your photos' }] : []),
    { id: 'upload', label: 'Upload' },
  ];

  const tile = (url: string, label: string, src = url) => (
    <li key={url}>
      <button type="button" onClick={() => onPick(url)} title={label}
        className={cn('group relative block aspect-[4/3] w-full overflow-hidden rounded-control bg-surface-2 ring-offset-2 transition hover:ring-2 hover:ring-accent',
          current === url && 'ring-2 ring-accent')}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={label} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-left text-[12px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">{label}</span>
      </button>
    </li>
  );

  return (
    <Modal open={open} onClose={onClose} title="Choose a photo" width="max-w-4xl"
      footer={onRemove && current ? <button type="button" className="btn-ghost px-3 py-2 text-sm text-danger" onClick={onRemove}>Remove photo</button> : undefined}>
      <div className="mb-4 flex flex-wrap gap-1 rounded-control bg-surface-2 p-1">
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-pressed={tab === t.id}
            className={cn('flex-1 rounded-control px-3 py-2 text-sm font-semibold transition', tab === t.id ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(['All', ...STOCK_CATEGORIES] as const).map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c}
                className={cn('rounded-pill border px-3 py-1.5 text-[13px] font-medium transition', cat === c ? 'border-accent bg-accent text-accent-fg' : 'border-border hover:border-accent')}>
                {c}
              </button>
            ))}
          </div>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {photos.map((p) => tile(stock(p.id), p.label, stock(p.id, 400)))}
          </ul>
          <p className="mt-3 text-[12.5px] text-muted">Free to use from Unsplash. Your own photos always look more like you - upload them when you can.</p>
        </>
      )}

      {tab === 'menu' && (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {menuPhotos.map((p) => tile(p.url, p.name))}
        </ul>
      )}

      {tab === 'upload' && (
        <div>
          <button type="button" disabled={busy} onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) void upload(f); }}
            className={cn('flex min-h-[240px] w-full flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed p-6 text-center transition',
              over ? 'border-accent bg-accent-soft' : 'border-border hover:border-accent hover:bg-surface-2')}>
            {busy ? <Spinner className="h-7 w-7 text-accent" /> : <Icon name="image" size={30} className="text-accent" />}
            <span className="font-semibold">{busy ? 'Uploading…' : 'Click to choose a photo, or drop one here'}</span>
            <span className="text-[13px] text-muted">JPG, PNG or WebP, up to 8 MB. Wide photos work best for the opening section.</span>
          </button>
          {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
          <input ref={input} type="file" accept="image/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
        </div>
      )}
    </Modal>
  );
}
