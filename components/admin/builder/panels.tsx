'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { FONT_PAIRS, SECTIONS, TONES, str, variantOf, type FontPairId, type Palette, type Section, type SiteDoc, type Theme } from '@/lib/site/doc';
import { templateMeta } from '@/lib/site/templates';
import { cn } from '@/lib/utils';
import type { SectionCommand } from '@/components/site/edit';

/* --------------------------------- shared --------------------------------- */

function Group({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="space-y-2.5 border-b border-border px-4 py-4 last:border-b-0">
      <h3 className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-muted">{title}</h3>
      {children}
      {hint && <p className="text-[12.5px] leading-snug text-muted">{hint}</p>}
    </section>
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={cn('rounded-control border px-2.5 py-1.5 text-[13px] font-medium transition',
            value === o.id ? 'border-accent bg-accent-soft text-accent' : 'border-border bg-surface hover:border-accent/60')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const sectionTitle = (s: Section) => str(s.props.title) || str(s.props.eyebrow) || SECTIONS[s.type].blurb;

/* ---------------------------------- page ---------------------------------- */

export function PagePanel({ doc, selected, onSelect, onCommand, onReorder, onAdd, onUpdate, onPickImage }: {
  doc: SiteDoc;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onCommand: (id: string, command: SectionCommand) => void;
  onReorder: (from: number, to: number) => void;
  onAdd: (index: number) => void;
  onUpdate: (id: string, path: string, value: unknown) => void;
  onPickImage: (id: string, path: string) => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const current = doc.sections.find((s) => s.id === selected) ?? null;

  return (
    <div>
      <Group title="Sections" hint="Drag to reorder. Click a section to edit it - type straight onto the page to change any words.">
        <ol className="space-y-1">
          {doc.sections.map((s, i) => (
            <li key={s.id}
              draggable
              onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.id); }}
              onDragOver={(e) => { e.preventDefault(); setOver(i); }}
              onDragLeave={() => setOver((o) => (o === i ? null : o))}
              onDrop={(e) => { e.preventDefault(); if (drag !== null && drag !== i) onReorder(drag, i); setDrag(null); setOver(null); }}
              onDragEnd={() => { setDrag(null); setOver(null); }}
              className={cn('group flex items-center gap-2 rounded-control border px-2 py-2 transition',
                selected === s.id ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-surface-2',
                over === i && drag !== null && drag !== i && 'border-dashed border-accent',
                drag === i && 'opacity-40')}>
              <span className="cursor-grab text-muted" aria-hidden="true"><Icon name="drag" size={16} /></span>
              <button type="button" onClick={() => onSelect(s.id)} className="min-w-0 flex-1 text-left">
                <span className={cn('block text-[13.5px] font-semibold', s.hidden && 'text-muted line-through')}>{SECTIONS[s.type].label}</span>
                <span className="block truncate text-[12px] text-muted">{sectionTitle(s)}</span>
              </button>
              <button type="button" title={s.hidden ? 'Show' : 'Hide'} aria-label={s.hidden ? `Show ${SECTIONS[s.type].label}` : `Hide ${SECTIONS[s.type].label}`}
                onClick={() => onCommand(s.id, { kind: 'toggle' })}
                className="rounded p-1 text-muted opacity-60 hover:bg-surface hover:opacity-100 group-hover:opacity-100">
                {s.hidden ? <EyeOff /> : <Eye />}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => onAdd(doc.sections.length)}
          className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-control border border-dashed border-border py-2.5 text-sm font-semibold text-accent hover:border-accent hover:bg-accent-soft">
          <Icon name="plus" size={16} /> Add section
        </button>
      </Group>

      {current && <Inspector key={current.id} s={current} onCommand={onCommand} onUpdate={onUpdate} onPickImage={onPickImage} onClose={() => onSelect(null)} />}
    </div>
  );
}

function Inspector({ s, onCommand, onUpdate, onPickImage, onClose }: {
  s: Section;
  onCommand: (id: string, command: SectionCommand) => void;
  onUpdate: (id: string, path: string, value: unknown) => void;
  onPickImage: (id: string, path: string) => void;
  onClose: () => void;
}) {
  const spec = SECTIONS[s.type];
  const field = (path: string, label: string, hint?: string, placeholder?: string) => (
    <Input label={label} hint={hint} placeholder={placeholder} value={str(s.props[path])} maxLength={1200}
      onChange={(e) => onUpdate(s.id, path, e.target.value)} />
  );
  const stepper = (path: string, label: string, min: number, max: number) => {
    const value = Number(s.props[path]) || min;
    return (
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13.5px]">{label}</span>
        <span className="flex items-center rounded-control border border-border">
          <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onUpdate(s.id, path, value - 1)} className="px-2.5 py-1.5 disabled:opacity-30"><Icon name="minus" size={14} /></button>
          <span className="w-7 text-center text-sm font-semibold tabular-nums">{value}</span>
          <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onUpdate(s.id, path, value + 1)} className="px-2.5 py-1.5 disabled:opacity-30"><Icon name="plus" size={14} /></button>
        </span>
      </div>
    );
  };

  return (
    <div className="border-t-4 border-accent/20">
      <div className="flex items-center justify-between px-4 pt-4">
        <h2 className="font-bold">{spec.label}</h2>
        <button type="button" onClick={onClose} className="rounded-pill p-1.5 text-muted hover:bg-surface-2" aria-label="Close section settings"><Icon name="x" size={16} /></button>
      </div>
      {spec.variants.length > 1 && (
        <Group title="Layout">
          <Chips value={variantOf(s)} options={spec.variants} onChange={(id) => onCommand(s.id, { kind: 'variant', id })} />
        </Group>
      )}
      {!(s.type === 'hero' && variantOf(s) === 'cover') && !(s.type === 'cta' && variantOf(s) === 'image') && (
        <Group title="Background">
          <Chips value={s.tone} options={TONES} onChange={(tone) => onCommand(s.id, { kind: 'tone', tone })} />
        </Group>
      )}

      {s.type === 'menu' && (
        <Group title="What to show" hint="Dishes, prices and photos come from your live menu, so they are always up to date.">
          {stepper('categories', 'Categories', 1, 6)}
          {stepper('perCategory', 'Dishes in each', 2, 12)}
          <Link href="/admin/menu" target="_blank" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent">Edit your menu <Icon name="external-link" size={13} /></Link>
        </Group>
      )}
      {s.type === 'hero' && (
        <Group title="Second button">
          {field('link2', 'Where it goes', 'Leave empty to jump to your Visit section. A booking page or WhatsApp link works too.', 'https://…')}
        </Group>
      )}
      {s.type === 'cta' && (
        <Group title="Button">
          {field('link', 'Where it goes', 'Leave empty to open your online menu.', 'https://…')}
        </Group>
      )}
      {s.type === 'visit' && (
        <Group title="Map" hint="In Google Maps, open your restaurant, choose Share → Embed a map, and copy the address inside src=&quot;…&quot;. Without a map, the photo is shown.">
          {field('map', 'Google Maps embed address', undefined, 'https://www.google.com/maps/embed?…')}
        </Group>
      )}
      {s.type === 'gallery' && (
        <Group title="Photos" hint="Hover a photo on the page to replace, move or remove it.">
          <button type="button" onClick={() => onPickImage(s.id, `images.${(s.props.images as unknown[] | undefined)?.length ?? 0}`)}
            className="btn-secondary w-full justify-center px-3 py-2 text-sm"><Icon name="plus" size={15} /> Add a photo</button>
        </Group>
      )}
      {(s.type === 'offers' || s.type === 'visit') && (
        <Group title="Live details">
          <p className="text-[12.5px] leading-snug text-muted">
            {s.type === 'offers' ? 'Shows your public offers. ' : 'Hours, address and phone come from your profile. '}
            <Link href={s.type === 'offers' ? '/admin/offers' : '/admin/profile'} target="_blank" className="font-semibold text-accent">Edit them</Link>
          </p>
        </Group>
      )}

      <div className="flex gap-2 px-4 py-4">
        <button type="button" className="btn-secondary flex-1 justify-center px-3 py-2 text-sm" onClick={() => onCommand(s.id, { kind: 'duplicate' })}>
          <Icon name="copy" size={15} /> Duplicate
        </button>
        <button type="button" className="btn-secondary flex-1 justify-center px-3 py-2 text-sm text-danger" onClick={() => onCommand(s.id, { kind: 'delete' })}>
          <Icon name="trash" size={15} /> Delete
        </button>
      </div>
    </div>
  );
}

const Eye = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const EyeOff = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.7 3.3M6.3 7.6C3.9 9.3 2.5 12 2.5 12S6 18 12 18c1.6 0 3-.4 4.3-1" /></svg>;

/* --------------------------------- design --------------------------------- */

const EXTRA_PALETTES: { name: string; palette: Palette }[] = [
  { name: 'Midnight', palette: { bg: '#0e1220', alt: '#161b2e', ink: '#eef0f8', muted: '#9aa1b8', accent: '#8b7cf6' } },
  { name: 'Forest', palette: { bg: '#f3f5ef', alt: '#e3e9dc', ink: '#1d2a1f', muted: '#5f6d60', accent: '#2f6b40' } },
  { name: 'Rosé', palette: { bg: '#fff7f7', alt: '#fbe7e8', ink: '#3a1f24', muted: '#8a6268', accent: '#c2415d' } },
  { name: 'Ink', palette: { bg: '#ffffff', alt: '#f2f2f0', ink: '#111111', muted: '#666666', accent: '#111111' } },
  { name: 'Espresso', palette: { bg: '#1b1411', alt: '#261d18', ink: '#f6ece3', muted: '#b3a093', accent: '#e39b5b' } },
  { name: 'Lagoon', palette: { bg: '#0b1f24', alt: '#12292f', ink: '#e9f6f5', muted: '#94b3b2', accent: '#3fc1b0' } },
];

const COLOR_FIELDS: { key: keyof Palette; label: string }[] = [
  { key: 'bg', label: 'Background' },
  { key: 'alt', label: 'Soft background' },
  { key: 'ink', label: 'Text' },
  { key: 'muted', label: 'Secondary text' },
  { key: 'accent', label: 'Accent' },
];

export function DesignPanel({ theme, onTheme, presets }: {
  theme: Theme;
  onTheme: (patch: Partial<Theme>, key?: string) => void;
  presets: { name: string; palette: Palette }[];
}) {
  const palettes = [...presets, ...EXTRA_PALETTES];
  const same = (a: Palette, b: Palette) => (Object.keys(a) as (keyof Palette)[]).every((k) => a[k] === b[k]);

  return (
    <div>
      <Group title="Colour palette">
        <ul className="grid grid-cols-2 gap-2">
          {palettes.map(({ name, palette }) => (
            <li key={name}>
              <button type="button" onClick={() => onTheme({ palette: { ...palette } })} aria-pressed={same(palette, theme.palette)}
                className={cn('w-full overflow-hidden rounded-control border text-left transition hover:border-accent',
                  same(palette, theme.palette) ? 'border-accent ring-1 ring-accent' : 'border-border')}>
                <span className="flex h-9" style={{ background: palette.bg }}>
                  <span className="m-auto flex items-center gap-1.5">
                    <span className="text-[15px] font-bold" style={{ color: palette.ink }}>Aa</span>
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: palette.accent }} />
                  </span>
                </span>
                <span className="block border-t border-border bg-surface px-2 py-1 text-[12px] font-medium">{name}</span>
              </button>
            </li>
          ))}
        </ul>
      </Group>
      <Group title="Your colours" hint="Text and buttons are adjusted automatically if a colour would be hard to read.">
        <div className="space-y-2">
          {COLOR_FIELDS.map(({ key, label }) => (
            <label key={key} className="flex items-center justify-between gap-3 text-[13.5px]">
              {label}
              <span className="flex items-center gap-2">
                <span className="font-mono text-[12px] uppercase text-muted">{theme.palette[key]}</span>
                <input type="color" value={theme.palette[key]} aria-label={label}
                  onChange={(e) => onTheme({ palette: { ...theme.palette, [key]: e.target.value } }, `color:${key}`)}
                  className="h-8 w-10 cursor-pointer rounded-control border border-border bg-surface p-0.5" />
              </span>
            </label>
          ))}
        </div>
      </Group>
      <Group title="Fonts">
        <ul className="grid grid-cols-2 gap-2">
          {(Object.keys(FONT_PAIRS) as FontPairId[]).map((id) => (
            <li key={id}>
              <button type="button" onClick={() => onTheme({ fonts: id })} aria-pressed={theme.fonts === id}
                className={cn('w-full rounded-control border px-3 py-2.5 text-left transition hover:border-accent',
                  theme.fonts === id ? 'border-accent bg-accent-soft' : 'border-border bg-surface')}>
                <span className="block truncate text-[22px] leading-tight" style={{ fontFamily: FONT_PAIRS[id].heading, fontWeight: FONT_PAIRS[id].weight }}>Aa Bb</span>
                <span className="block text-[12px] text-muted" style={{ fontFamily: FONT_PAIRS[id].body }}>{FONT_PAIRS[id].label}</span>
              </button>
            </li>
          ))}
        </ul>
      </Group>
      <Group title="Headings">
        <Chips value={theme.headings} options={[{ id: 'normal', label: 'Normal' }, { id: 'upper', label: 'CAPITALS' }]} onChange={(headings) => onTheme({ headings })} />
      </Group>
      <Group title="Corners">
        <Chips value={theme.radius} options={[{ id: 'sharp', label: 'Sharp' }, { id: 'soft', label: 'Soft' }, { id: 'round', label: 'Round' }]} onChange={(radius) => onTheme({ radius })} />
      </Group>
      <Group title="Buttons">
        <Chips value={theme.buttons} options={[{ id: 'solid', label: 'Filled' }, { id: 'outline', label: 'Outline' }]} onChange={(buttons) => onTheme({ buttons })} />
      </Group>
      <Group title="Animation" hint="Lively adds unmasking photos, counting numbers and gentle parallax. Visitors who ask their device for less motion always get none.">
        <Chips value={theme.motion} options={[{ id: 'off', label: 'None' }, { id: 'subtle', label: 'Subtle' }, { id: 'lively', label: 'Lively' }]} onChange={(motion) => onTheme({ motion })} />
      </Group>
    </div>
  );
}

/* -------------------------------- settings -------------------------------- */

export function SettingsPanel({ doc, restaurantName, logoFallback, onUpdate, onPickLogo, onDiscard, canDiscard }: {
  doc: SiteDoc;
  restaurantName: string;
  logoFallback: string | null;
  onUpdate: (path: string, value: string) => void;
  onPickLogo: () => void;
  onDiscard: () => void;
  canDiscard: boolean;
}) {
  const logo = doc.brand.logo || logoFallback;
  return (
    <div>
      <Group title="Name and logo">
        <Input label="Website name" placeholder={restaurantName} value={doc.brand.name} maxLength={100}
          hint="Leave empty to use your restaurant's name." onChange={(e) => onUpdate('brand.name', e.target.value)} />
        <div className="flex items-center gap-3 pt-1">
          <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : <Icon name="image" size={18} className="text-muted" />}
          </span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={onPickLogo}>{doc.brand.logo ? 'Change logo' : 'Choose a logo'}</button>
            {doc.brand.logo && <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => onUpdate('brand.logo', '')}>Use profile logo</button>}
          </div>
        </div>
      </Group>
      <Group title="Top bar">
        <Input label="Button text" placeholder="Order now" value={doc.nav.button} maxLength={30}
          hint="Always opens your online menu." onChange={(e) => onUpdate('nav.button', e.target.value)} />
      </Group>
      <Group title="Search engines and link previews">
        <Input label="Page title" placeholder={doc.brand.name || restaurantName} value={doc.seo.title} maxLength={70}
          onChange={(e) => onUpdate('seo.title', e.target.value)} />
        <Textarea label="Description" placeholder="Uses your opening section's text" value={doc.seo.description} maxLength={160}
          onChange={(e) => onUpdate('seo.description', e.target.value)} />
        <p className="text-[12.5px] text-muted">Shown in Google results and when someone shares your link. The opening photo is used as the preview picture.</p>
      </Group>
      <Group title="Template" hint="Starting again from another template replaces this design. Your live site stays as it is until you publish.">
        <p className="text-sm">Started from <strong>{templateMeta(doc.template).name}</strong></p>
        <Link href="/admin/website/templates" className="btn-secondary inline-flex px-3 py-2 text-sm">Browse templates</Link>
      </Group>
      {canDiscard && (
        <Group title="Unpublished changes">
          <button type="button" className="btn-ghost px-0 py-1 text-sm text-danger" onClick={onDiscard}>Discard changes and go back to the live site</button>
        </Group>
      )}
    </div>
  );
}
