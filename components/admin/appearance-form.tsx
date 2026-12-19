'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { PREVIEW_APPLY, PREVIEW_READY, isSendableAccent } from '@/lib/appearance-preview';
import { THEMES, themeMeta } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import type { ThemeName } from '@/db/schema';
import { ImageField } from './image-field';
import { PhonePreview } from './phone-preview';

export function AppearanceForm({
  initial,
  previewUrl,
}: {
  initial: {
    theme: ThemeName;
    accentColor: string | null;
    logoUrl: string | null;
    coverUrl: string | null;
  };
  /** The guest app's address, shown live in the phone beside the form. */
  previewUrl: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [theme, setTheme] = useState<ThemeName>(initial.theme);
  const [accent, setAccent] = useState(initial.accentColor ?? '');
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl ?? '');
  const [coverUrl, setCoverUrl] = useState(initial.coverUrl ?? '');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewKey, setPreviewKey] = useState(0);

  // Show the unsaved choices in the phone. The guest page inside says when it
  // is listening (on every load, including after a save reloads it), and is
  // sent the current choices then and on every change. See
  // lib/appearance-preview.ts.
  const previewOrigin = useMemo(() => {
    try {
      return new URL(previewUrl).origin;
    } catch {
      return null;
    }
  }, [previewUrl]);
  const frame = useRef<MessageEventSource | null>(null);
  const choices = useRef({ theme, accent, logoUrl, coverUrl });
  choices.current = { theme, accent, logoUrl, coverUrl };

  const sendPreview = useCallback(() => {
    const target = frame.current;
    const c = choices.current;
    // Half-typed hex: keep showing the last colour that parsed.
    if (!target || !previewOrigin || !isSendableAccent(c.accent)) return;
    (target as Window).postMessage(
      {
        type: PREVIEW_APPLY,
        theme: c.theme,
        accentColor: c.accent.trim() || null,
        logoUrl: c.logoUrl || null,
        coverUrl: c.coverUrl || null,
      },
      previewOrigin,
    );
  }, [previewOrigin]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== previewOrigin || e.data?.type !== PREVIEW_READY || !e.source) return;
      frame.current = e.source;
      sendPreview();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [previewOrigin, sendPreview]);

  useEffect(() => {
    sendPreview();
  }, [theme, accent, logoUrl, coverUrl, sendPreview]);

  const dirty =
    theme !== initial.theme ||
    accent !== (initial.accentColor ?? '') ||
    logoUrl !== (initial.logoUrl ?? '') ||
    coverUrl !== (initial.coverUrl ?? '');

  async function save() {
    setBusy(true);
    setErrors({});
    try {
      await api.put('appearance', {
        theme,
        accentColor: accent || null,
        logoUrl: logoUrl || null,
        coverUrl: coverUrl || null,
      });
      toast('Appearance saved — guests see it on their next refresh');
      setPreviewKey((k) => k + 1); // reload the phone with what was just saved
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        toast(err.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overscroll-contain xl:overflow-hidden">
      <div className="p-4 sm:p-6 xl:grid xl:h-full xl:grid-cols-[minmax(0,48rem)_minmax(300px,1fr)] xl:items-stretch xl:gap-8 xl:overflow-hidden xl:p-0">
        <div className="max-w-3xl space-y-6 xl:scrollbar-slim xl:h-full xl:max-w-none xl:overflow-y-auto xl:p-6 xl:pr-2">
        {/* Themes */}
        <section className="card p-4">
          <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
            Theme
          </h2>
          <p className="mb-3 text-[14px] text-muted">
            Changes colours, corner radius, fonts and card style across the whole
            guest app.
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                aria-pressed={theme === t.id}
                className={cn(
                  'rounded-card border-2 p-3 text-left transition-colors',
                  theme === t.id
                    ? 'border-accent bg-accent-soft'
                    : 'border-border hover:border-muted',
                )}
              >
                <span className="flex gap-1">
                  {/* Keyed by position: a theme may repeat a colour (Minimal
                      Fresh is white on white), and the list never reorders. */}
                  {t.swatches.map((c, i) => (
                    <span
                      key={i}
                      className="h-6 w-6 rounded border border-black/10"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </span>
                <span className="mt-2 flex items-center gap-1.5 text-[15px] font-bold">
                  {t.name}
                  {theme === t.id && (
                    <Icon name="check" size={14} className="text-accent" />
                  )}
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">
                  {t.description}
                </span>
                <span className="mt-1.5 block text-[12px] font-medium text-accent">
                  {t.suits}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Accent */}
        <section className="card p-4">
          <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
            Accent colour
          </h2>
          <p className="mb-3 text-[14px] text-muted">
            Optional. Overrides the theme&apos;s own accent — used for buttons,
            chips and the cart bar. Text colour on top is picked automatically for
            contrast.
          </p>

          <div className="flex flex-wrap items-end gap-3">
            <input
              type="color"
              aria-label="Pick an accent colour"
              value={accent || themeMeta(theme).swatches[2]}
              onChange={(e) => setAccent(e.target.value)}
              className="h-12 w-16 cursor-pointer rounded-control border border-border bg-surface p-1"
            />
            <Input
              label="Hex"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              placeholder={themeMeta(theme).swatches[2]}
              error={errors.accentColor}
              className="w-36 font-mono"
            />
            {accent && (
              <Button variant="ghost" onClick={() => setAccent('')}>
                Use theme default
              </Button>
            )}
          </div>
        </section>

        {/* Images */}
        <section className="card space-y-5 p-4">
          <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
            Logo and cover
          </h2>
          <ImageField
            label="Logo"
            folder="branding"
            value={logoUrl}
            onChange={setLogoUrl}
            aspect="aspect-square"
            hint="Square. Shown at 44px in the guest header."
          />
          <ImageField
            label="Cover image"
            folder="branding"
            value={coverUrl}
            onChange={setCoverUrl}
            aspect="aspect-[16/9]"
            hint="Wide. Sits behind the restaurant name on the Menu tab."
          />
        </section>

        <div className="flex items-center gap-3">
          <Button loading={busy} disabled={!dirty} onClick={save}>
            Save appearance
          </Button>
          {dirty && (
            <span className="text-[14px] text-muted">Unsaved changes</span>
          )}
        </div>
      </div>

      {/* The real guest app in a phone, as on the Games page: beside the form
          on wide screens and kept in view while it scrolls; under it on
          narrower ones. */}
      <aside className="mx-auto mt-10 max-w-[440px] xl:mx-0 xl:mt-0 xl:flex xl:h-full xl:max-w-none xl:flex-col xl:justify-center xl:overflow-hidden xl:p-6 xl:pl-0">
        {dirty && (
          <p className="mb-3 flex shrink-0 items-center gap-2 rounded-control bg-warning/10 px-3 py-2 text-[13px] font-medium text-warning">
            <Icon name="info" size={14} />
            Previewing unsaved changes. Save to show them to guests.
          </p>
        )}
        <div className="h-[680px] xl:min-h-0 xl:flex-1">
          <PhonePreview src={previewUrl} title="Guest app preview" reloadKey={previewKey} />
        </div>
      </aside>
      </div>
    </div>
  );
}
