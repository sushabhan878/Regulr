'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { THEMES, accentOverride, themeMeta } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import type { ThemeName } from '@/db/schema';
import { ImageField } from './image-field';

export function AppearanceForm({
  initial,
  restaurantName,
}: {
  initial: {
    theme: ThemeName;
    accentColor: string | null;
    logoUrl: string | null;
    coverUrl: string | null;
  };
  restaurantName: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [theme, setTheme] = useState<ThemeName>(initial.theme);
  const [accent, setAccent] = useState(initial.accentColor ?? '');
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl ?? '');
  const [coverUrl, setCoverUrl] = useState(initial.coverUrl ?? '');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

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
    <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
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

      {/* Live preview */}
      <aside className="lg:sticky lg:top-6 lg:h-fit">
        <h2 className="mb-2 text-[14.5px] font-bold uppercase tracking-wide text-muted">
          Live preview
        </h2>
        <ThemePreview
          theme={theme}
          accent={accent}
          restaurantName={restaurantName}
          logoUrl={logoUrl}
          coverUrl={coverUrl}
        />
        <p className="mt-2 text-[13.5px] text-muted">
          A rough idea of the Menu tab at 360px. Save to apply it for guests.
        </p>
      </aside>
    </div>
  );
}

function ThemePreview({
  theme,
  accent,
  restaurantName,
  logoUrl,
  coverUrl,
}: {
  theme: ThemeName;
  accent: string;
  restaurantName: string;
  logoUrl: string;
  coverUrl: string;
}) {
  return (
    <div
      data-theme={theme}
      style={accentOverride(accent || null)}
      className="overflow-hidden rounded-[28px] border-[6px] border-border bg-bg text-fg shadow-card"
    >
      {coverUrl ? (
        <img src={coverUrl} alt="" className="h-20 w-full object-cover" />
      ) : (
        <div className="h-20 w-full bg-surface-2" />
      )}

      <div className="-mt-6 px-3">
        <div className="flex items-center gap-2">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt=""
              className="h-10 w-10 rounded-control border border-border object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-control bg-accent text-accent-fg">
              <Icon name="utensils" size={17} />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-heading text-[15.5px] font-bold">
              {restaurantName}
            </p>
            <p className="text-[11px] text-muted">Table 4 · order from your seat</p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex gap-1.5 px-3">
        <span className="chip chip-active text-[11px]">Starters</span>
        <span className="chip text-[11px]">Main Course</span>
        <span className="chip text-[11px]">Breads</span>
      </div>

      <div className="mt-3 border-y border-border bg-surface-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
        Starters
      </div>

      <div className="flex gap-2 border-b border-border p-3">
        <div className="flex-1">
          <div className="flex items-center gap-1">
            <span className="inline-flex h-2.5 w-2.5 items-center justify-center rounded-[2px] border border-[rgb(22_128_74)]">
              <span className="h-1 w-1 rounded-full bg-[rgb(22_128_74)]" />
            </span>
            <span className="rounded-pill bg-accent-soft px-1.5 text-[9px] font-bold text-accent">
              BESTSELLER
            </span>
          </div>
          <p className="mt-0.5 text-[13.5px] font-semibold">Paneer Tikka</p>
          <p className="text-[13.5px] font-bold">₹289</p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted">
            Char-grilled cottage cheese, mint chutney
          </p>
        </div>
        <div className="w-16 shrink-0">
          <div className="h-12 w-full rounded-control bg-surface-2" />
          <div className="mt-1 rounded-control border border-accent py-0.5 text-center text-[10px] font-bold text-accent">
            ADD
          </div>
        </div>
      </div>

      <div className="p-3">
        <div className="flex items-center justify-between rounded-control bg-accent px-3 py-2 text-accent-fg">
          <span className="text-[11px] font-bold">2 items · ₹578</span>
          <span className="text-[11px] font-bold">View cart →</span>
        </div>
      </div>

      <div className="flex border-t border-border bg-surface">
        {['Menu', 'Offers', 'Play Games'].map((label, i) => (
          <span
            key={label}
            className={`flex-1 py-2 text-center text-[10px] font-semibold ${
              i === 0 ? 'text-accent' : 'text-muted'
            }`}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
