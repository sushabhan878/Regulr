'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PhonePreview } from '@/components/admin/phone-preview';
import { api, ApiError } from '@/lib/admin/client';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input, Select, Toggle } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import type { GamesConfig } from '@/db/schema';

const CATALOGUE = [
  { key: 'memory', name: 'Memory Match', emoji: '🃏', size: '~4 KB' },
  { key: '2048', name: '2048', emoji: '🔢', size: '~5 KB' },
  { key: 'tictactoe', name: 'Tic-Tac-Toe', emoji: '⭕', size: '~4 KB' },
  { key: 'snake', name: 'Snake', emoji: '🐍', size: '~5 KB' },
  { key: 'stack', name: 'Burger Stack', emoji: '🍔', size: '~4 KB' },
  { key: 'scramble', name: 'Word Scramble', emoji: '🔤', size: '~5 KB' },
];

type Prize = { label: string; weight: number; offerId: string | null };

export function GamesForm({
  initial,
  prizeOffers,
  previewUrl,
}: {
  initial: GamesConfig;
  prizeOffers: { id: string; title: string; code: string | null }[];
  /** The guest app's Games tab, shown live in the phone beside the form. */
  previewUrl: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [enabled, setEnabled] = useState<string[]>(initial.enabled ?? []);
  const [spinOn, setSpinOn] = useState(initial.spin?.enabled ?? false);
  const [cooldown, setCooldown] = useState(
    String(initial.spin?.cooldownHours ?? 24),
  );
  const [prizes, setPrizes] = useState<Prize[]>(
    initial.spin?.prizes?.length
      ? initial.spin.prizes
      : [
          { label: '10% off', weight: 30, offerId: null },
          { label: 'Better luck next time', weight: 70, offerId: null },
        ],
  );
  const [busy, setBusy] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  // What the guest app is showing is the saved config, so say when the form
  // has moved on from it.
  const snapshot = JSON.stringify({
    enabled: [...enabled].sort(),
    spinOn,
    cooldown: Number(cooldown),
    prizes,
  });
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = snapshot !== savedSnapshot;

  const totalWeight = prizes.reduce((s, p) => s + (Number(p.weight) || 0), 0);
  const prizeWeight = prizes.reduce(
    (s, p) => s + (p.offerId ? Number(p.weight) || 0 : 0),
    0,
  );
  const winChance = totalWeight ? Math.round((prizeWeight / totalWeight) * 100) : 0;

  const update = (i: number, patch: Partial<Prize>) =>
    setPrizes((cur) => cur.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));

  async function save() {
    setBusy(true);
    try {
      await api.put('games', {
        enabled,
        spin: {
          enabled: spinOn,
          cooldownHours: Number(cooldown),
          prizes: prizes.map((p) => ({
            label: p.label.trim(),
            weight: Number(p.weight) || 0,
            offerId: p.offerId || '',
          })),
        },
      });
      toast('Games saved');
      setSavedSnapshot(snapshot);
      setPreviewKey((k) => k + 1); // reload the phone with what was just saved
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overscroll-contain xl:overflow-hidden">
      <div className="p-4 sm:p-6 xl:grid xl:h-full xl:grid-cols-[minmax(0,48rem)_minmax(300px,1fr)] xl:items-stretch xl:gap-8 xl:overflow-hidden xl:p-0">
        <div className="max-w-3xl space-y-6 xl:scrollbar-slim xl:h-full xl:max-w-none xl:overflow-y-auto xl:p-6 xl:pr-2">
      <section className="card p-4">
        <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
          Games in the Play tab
        </h2>
        <p className="mb-3 text-[14px] text-muted">
          Each game is a separate bundle, downloaded only when a guest opens it.
          The Menu tab stays fast whichever you enable.
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          {CATALOGUE.map((game) => {
            const on = enabled.includes(game.key);
            return (
              <button
                key={game.key}
                onClick={() =>
                  setEnabled((cur) =>
                    on ? cur.filter((k) => k !== game.key) : [...cur, game.key],
                  )
                }
                aria-pressed={on}
                className={cn(
                  'flex items-center gap-3 rounded-control border-2 p-3 text-left',
                  on ? 'border-accent bg-accent-soft' : 'border-border',
                )}
              >
                <span className="text-2xl" aria-hidden="true">
                  {game.emoji}
                </span>
                <span className="flex-1">
                  <span className="block text-[15px] font-bold">{game.name}</span>
                  <span className="block text-[12.5px] text-muted">{game.size}</span>
                </span>
                <span
                  className={cn(
                    'flex h-5 w-5 items-center justify-center rounded-pill',
                    on ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-muted',
                  )}
                >
                  <Icon name={on ? 'check' : 'plus'} size={12} strokeWidth={3} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
              Spin to Win
            </h2>
            <p className="text-[14px] text-muted">
              The retention hook: one spin per guest per cooldown, and a real
              offer when they win.
            </p>
          </div>
          <Toggle label="Enabled" checked={spinOn} onChange={setSpinOn} />
        </div>

        <div className={cn('mt-4 space-y-4', !spinOn && 'pointer-events-none opacity-50')}>
          <Input
            label="Cooldown between spins (hours)"
            type="number"
            min="1"
            max="720"
            value={cooldown}
            onChange={(e) => setCooldown(e.target.value)}
            className="max-w-[180px]"
            hint="Counted per verified guest, and per device before they verify."
          />

          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="label mb-0">Wheel segments</span>
              <span className="text-[13.5px] text-muted">
                {prizes.length} segments · total weight {totalWeight} ·{' '}
                <span className="font-semibold text-fg">{winChance}%</span> chance of a
                prize
              </span>
            </div>

            {/* Column headings, once, above the rows - not inside the first
                row, which made that row taller than the rest and pushed its
                inputs out of line with the ones below. */}
            <div
              className="mb-1.5 hidden grid-cols-[minmax(0,1fr)_76px_80px_minmax(0,1.2fr)_40px] gap-3 px-3 text-[12px] font-bold uppercase tracking-wide text-muted sm:grid"
              aria-hidden="true"
            >
              <span>Wheel label</span>
              <span>Weight</span>
              <span>Chance</span>
              <span>Offer granted</span>
              <span />
            </div>

            <ul className="space-y-2">
              {prizes.map((prize, i) => {
                const weight = Number(prize.weight) || 0;
                const share = totalWeight ? (weight / totalWeight) * 100 : 0;
                const chance = share > 0 && share < 1 ? '<1' : String(Math.round(share));
                return (
                  <li
                    key={i}
                    className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] items-center gap-x-3 gap-y-2 rounded-control border border-border bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_76px_80px_minmax(0,1.2fr)_40px]"
                  >
                    <div className="order-1 col-span-3 sm:order-none sm:col-span-1">
                      <Input
                        aria-label={`Segment ${i + 1} label`}
                        value={prize.label}
                        onChange={(e) => update(i, { label: e.target.value })}
                        placeholder="10% off"
                        maxLength={40}
                      />
                    </div>

                    <div className="order-2 sm:order-none">
                      <Input
                        aria-label={`Segment ${i + 1} weight`}
                        type="number"
                        min="0"
                        max="1000"
                        inputMode="numeric"
                        value={String(prize.weight)}
                        onChange={(e) => update(i, { weight: Number(e.target.value) })}
                        className="text-center tabular-nums"
                      />
                    </div>

                    <div
                      className="order-3 sm:order-none"
                      aria-label={`Comes up ${chance}% of the time`}
                    >
                      {weight === 0 ? (
                        <span className="text-[13px] font-medium text-muted">Retired</span>
                      ) : (
                        <>
                          <span className="block text-[15px] font-bold tabular-nums">
                            {chance}%
                          </span>
                          <span className="mt-1 block h-1.5 overflow-hidden rounded-pill bg-surface-2">
                            <span
                              className="block h-full rounded-pill bg-accent"
                              style={{ width: `${Math.min(100, share)}%` }}
                            />
                          </span>
                        </>
                      )}
                    </div>

                    <div className="order-5 col-span-3 sm:order-none sm:col-span-1">
                      <Select
                        aria-label={`Segment ${i + 1} offer`}
                        value={prize.offerId ?? ''}
                        onChange={(e) => update(i, { offerId: e.target.value || null })}
                      >
                        <option value="">Nothing (a blank)</option>
                        {prizeOffers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title}
                            {o.code ? ` (${o.code})` : ''}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <button
                      onClick={() =>
                        setPrizes((cur) => cur.filter((_, idx) => idx !== i))
                      }
                      disabled={prizes.length <= 2}
                      aria-label={`Remove segment ${i + 1}`}
                      title={prizes.length <= 2 ? 'A wheel needs at least two segments' : 'Remove segment'}
                      className="order-4 flex h-10 w-10 items-center justify-center justify-self-end rounded-control text-muted hover:bg-danger/10 hover:text-danger disabled:pointer-events-none disabled:opacity-30 sm:order-none"
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>

            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              disabled={prizes.length >= 8}
              onClick={() =>
                setPrizes((cur) => [
                  ...cur,
                  { label: 'New segment', weight: 10, offerId: null },
                ])
              }
            >
              <Icon name="plus" size={14} /> Add segment
            </Button>

            <p className="mt-2 text-[13.5px] text-muted">
              Weights are relative: a segment with weight 30 out of 100 total comes
              up 30% of the time. Set a weight to 0 to retire a segment. Offers
              marked “spin prize” in the Offers page appear in the dropdown, and
              only the guest who wins one can redeem it.
            </p>
          </div>
        </div>
      </section>

      <Button loading={busy} onClick={save}>
        Save games
      </Button>
    </div>

      {/* Beside the form on wide screens, and kept in view while it scrolls;
          under it on narrower ones. */}
      <aside className="mx-auto mt-10 max-w-[440px] xl:mx-0 xl:mt-0 xl:flex xl:h-full xl:max-w-none xl:flex-col xl:justify-center xl:overflow-hidden xl:p-6 xl:pl-0">
        {dirty && (
          <p className="mb-3 flex shrink-0 items-center gap-2 rounded-control bg-warning/10 px-3 py-2 text-[13px] font-medium text-warning">
            <Icon name="info" size={14} />
            Unsaved changes. Save to see them in the preview.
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
