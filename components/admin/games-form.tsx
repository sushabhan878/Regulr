'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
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
];

type Prize = { label: string; weight: number; offerId: string | null };

export function GamesForm({
  initial,
  prizeOffers,
}: {
  initial: GamesConfig;
  prizeOffers: { id: string; title: string; code: string | null }[];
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

  const totalWeight = prizes.reduce((s, p) => s + (Number(p.weight) || 0), 0);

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
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6 p-4 sm:p-6">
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
            <div className="mb-2 flex items-center justify-between">
              <span className="label mb-0">Wheel segments</span>
              <span className="text-[13.5px] text-muted">
                {prizes.length} segments · total weight {totalWeight}
              </span>
            </div>

            <ul className="space-y-2">
              {prizes.map((prize, i) => {
                const chance = totalWeight
                  ? Math.round((Number(prize.weight) / totalWeight) * 100)
                  : 0;
                return (
                  <li
                    key={i}
                    className="grid grid-cols-[1fr_84px_1fr_auto] items-end gap-2 rounded-control border border-border p-2.5"
                  >
                    <Input
                      label={i === 0 ? 'Label on the wheel' : undefined}
                      value={prize.label}
                      onChange={(e) => update(i, { label: e.target.value })}
                      placeholder="10% off"
                      maxLength={40}
                    />
                    <Input
                      label={i === 0 ? 'Weight' : undefined}
                      type="number"
                      min="0"
                      value={String(prize.weight)}
                      onChange={(e) => update(i, { weight: Number(e.target.value) })}
                      hint={i === 0 ? undefined : `${chance}%`}
                    />
                    <Select
                      label={i === 0 ? 'Offer granted' : undefined}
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
                    <button
                      onClick={() =>
                        setPrizes((cur) => cur.filter((_, idx) => idx !== i))
                      }
                      disabled={prizes.length <= 2}
                      aria-label="Remove segment"
                      className="mb-1 rounded p-2 text-muted disabled:opacity-30 hover:text-danger"
                    >
                      <Icon name="trash" size={15} />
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
  );
}
