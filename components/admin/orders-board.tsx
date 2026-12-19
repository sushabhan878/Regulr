'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { formatMoney } from '@/lib/money';
import { formatTime, timeAgo } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import type { OrderStatus } from '@/db/schema';

type Row = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  tableNumber: number | null;
  customerName: string | null;
  customerMobile: string | null;
  itemCount: number;
};

type Detail = Row & {
  subtotal: number;
  discount: number;
  tax: number;
  note: string | null;
  offerTitle: string | null;
  tableLabel: string | null;
  items: {
    id: string;
    nameSnapshot: string;
    priceSnapshot: number;
    quantity: number;
    note: string | null;
  }[];
};

const FILTERS: { key: string; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'new', label: 'New' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'served', label: 'Served' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: '', label: 'All' },
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  new: 'bg-danger/10 text-danger',
  preparing: 'bg-warning/10 text-warning',
  ready: 'bg-accent-soft text-accent',
  served: 'bg-success/10 text-success',
  cancelled: 'bg-surface-2 text-muted',
};

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  new: { to: 'preparing', label: 'Start preparing' },
  preparing: { to: 'ready', label: 'Mark ready' },
  ready: { to: 'served', label: 'Mark served' },
};

const REFRESH_MS = 10_000;

/** Filters whose list already holds every new order, so no second fetch is needed. */
const SHOWS_NEW = new Set(['open', 'new', '']);

const SOUND_PREF = 'qr-admin:order-sound';

/**
 * A short two-note chime, synthesised so there is no audio file to ship.
 * Browsers keep an AudioContext suspended until the page gets a tap or key
 * press, so the caller resumes it from a user gesture first.
 */
function playChime(ctx: AudioContext) {
  const start = ctx.currentTime;
  [880, 1320, 880, 1320].forEach((freq, i) => {
    const t = start + i * 0.16 + (i >= 2 ? 0.35 : 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  });
}

export function OrdersBoard({ currency }: { currency: string }) {
  const { toast } = useToast();
  const [filter, setFilter] = useState('open');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [live, setLive] = useState(true);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  /* ---------------------------- new-order alert --------------------------- */

  // Ids of every `new` order already seen. Null until the first fetch, which
  // only records what is there: orders waiting when the page opened are not
  // announced, only ones that arrive while it is open.
  const seenNew = useRef<Set<string> | null>(null);
  // Arrived since the page opened and not yet touched: drawn with a ring.
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const [sound, setSound] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const soundRef = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const unseenWhileHidden = useRef(0);
  const baseTitle = useRef('');

  const ensureAudio = useCallback(() => {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    if (!audio.current) {
      audio.current = new Ctx();
      audio.current.onstatechange = () =>
        setAudioReady(audio.current?.state === 'running');
    }
    if (audio.current.state !== 'running') void audio.current.resume();
    setAudioReady(audio.current.state === 'running');
    return audio.current;
  }, []);

  // Restore the saved choice. The context can only start after a gesture, so
  // the first tap or key press anywhere on the page wakes it.
  useEffect(() => {
    if (localStorage.getItem(SOUND_PREF) !== '1') return;
    setSound(true);
    soundRef.current = true;
    const wake = () => {
      ensureAudio();
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [ensureAudio]);

  function toggleSound() {
    // On but still blocked by the browser: this tap is the permission, so
    // wake the audio rather than switching sound off.
    if (sound && !audioReady) {
      const ctx = ensureAudio();
      if (ctx) playChime(ctx);
      return;
    }
    const next = !sound;
    setSound(next);
    soundRef.current = next;
    localStorage.setItem(SOUND_PREF, next ? '1' : '0');
    if (next) {
      const ctx = ensureAudio();
      if (ctx) playChime(ctx); // so staff hear what to listen for
    }
  }

  // A tab in the background shows the count in its title until looked at.
  useEffect(() => {
    baseTitle.current = document.title;
    const onVisible = () => {
      if (document.hidden) return;
      unseenWhileHidden.current = 0;
      document.title = baseTitle.current;
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      document.title = baseTitle.current;
    };
  }, []);

  const noticeNew = useCallback(
    (newRows: Row[]) => {
      const seen = seenNew.current;
      if (!seen) {
        seenNew.current = new Set(newRows.map((r) => r.id));
        return;
      }
      const arrived = newRows.filter((r) => !seen.has(r.id));
      if (!arrived.length) return;
      arrived.forEach((r) => seen.add(r.id));

      setFresh((prev) => new Set([...prev, ...arrived.map((r) => r.id)]));

      const first = arrived[0];
      toast(
        arrived.length === 1
          ? `New order #${first.orderNumber}${
              first.tableNumber ? ` · Table ${first.tableNumber}` : ''
            }`
          : `${arrived.length} new orders`,
        'info',
      );

      if (soundRef.current && audio.current?.state === 'running') {
        playChime(audio.current);
      }

      if (document.hidden) {
        unseenWhileHidden.current += arrived.length;
        const n = unseenWhileHidden.current;
        document.title = `(${n}) New order${n === 1 ? '' : 's'} · ${baseTitle.current}`;
      }
    },
    [toast],
  );

  const touch = (id: string) =>
    setFresh((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

  /* --------------------------------- data --------------------------------- */

  const load = useCallback(async () => {
    try {
      const params = { status: filter || undefined, limit: '120' };
      const data = await api.list<Row>('orders', params, setRows);
      setRows(data);
      setLastSync(new Date());
      // Watch for new orders whatever the filter shows. The open, new and all
      // lists already contain them; the others need one small extra fetch.
      noticeNew(
        SHOWS_NEW.has(filter)
          ? data.filter((r) => r.status === 'new')
          : await api.list<Row>('orders', { status: 'new', limit: '120' }),
      );
    } catch (err) {
      if (err instanceof ApiError && err.status !== 401) {
        toast(err.message, 'error');
      }
    }
  }, [filter, toast, noticeNew]);

  useEffect(() => {
    // Clearing to null draws the skeleton. Only do that when this filter has
    // never been fetched; otherwise the cached rows stay up while they refresh.
    if (!api.hasCached('orders', { status: filter || undefined, limit: '120' })) {
      setRows(null);
    }
    void load();
  }, [load, filter]);

  useEffect(() => {
    if (!live) return;
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [live, load]);

  async function setStatus(id: string, status: OrderStatus) {
    touch(id);
    setBusyId(id);
    try {
      await api.update('orders', id, { status });
      toast(`Order moved to ${status}`);
      await load();
      if (detail?.id === id) setDetail({ ...detail, status });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not update', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function openDetail(id: string) {
    touch(id);
    try {
      const data = await api.get<{ data: Detail }>(`orders/${id}`);
      setDetail(data.data);
    } catch {
      toast('Could not load that order', 'error');
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col p-4 sm:p-6 lg:min-h-[calc(100dvh-76px)]">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="hide-scrollbar flex gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn('chip tap', filter === f.key && 'chip-active')}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2 text-[13.5px] text-muted">
          <button
            onClick={toggleSound}
            aria-pressed={sound}
            title={
              sound
                ? audioReady
                  ? 'A chime plays when a new order arrives'
                  : 'Tap anywhere on the page to let the browser play the chime'
                : 'Play a chime when a new order arrives'
            }
            className={cn(
              'flex items-center gap-1.5 rounded-control border px-2.5 py-2 font-medium',
              sound && !audioReady
                ? 'border-warning bg-warning/10 text-warning'
                : 'border-border bg-surface',
              sound && audioReady && 'text-fg',
            )}
          >
            <Icon name="bell" size={14} />
            {sound ? (audioReady ? 'Sound on' : 'Tap to enable') : 'Sound off'}
          </button>
          <button
            onClick={() => setLive((v) => !v)}
            className="flex items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 py-2 font-medium"
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                live ? 'animate-pulse bg-success' : 'bg-muted',
              )}
            />
            {live ? 'Live' : 'Paused'}
          </button>
          <button
            onClick={load}
            aria-label="Refresh now"
            className="flex h-9 w-9 items-center justify-center rounded-control border border-border bg-surface"
          >
            <Icon name="refresh" size={15} />
          </button>
          {lastSync && <span>{formatTime(lastSync)}</span>}
        </div>
      </div>

      {rows === null ? (
        <div
          aria-busy="true"
          aria-label="Loading orders"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card flex flex-col gap-4 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2">
                  <div className="h-5 w-20 animate-pulse rounded-control bg-border/60" />
                  <div className="h-3.5 w-32 animate-pulse rounded-control bg-border/40" />
                </div>
                <div className="h-6 w-20 animate-pulse rounded-pill bg-border/50" />
              </div>
              <div className="space-y-2.5 border-y border-border/60 py-3">
                <div className="flex justify-between gap-4">
                  <div className="h-4 w-3/5 animate-pulse rounded-control bg-border/45" />
                  <div className="h-4 w-12 animate-pulse rounded-control bg-border/40" />
                </div>
                <div className="flex justify-between gap-4">
                  <div className="h-4 w-2/5 animate-pulse rounded-control bg-border/45" />
                  <div className="h-4 w-10 animate-pulse rounded-control bg-border/40" />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="h-5 w-16 animate-pulse rounded-control bg-border/60" />
                <div className="h-9 w-28 animate-pulse rounded-control bg-border/50" />
              </div>
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12">
          <EmptyState
            icon="list"
            title="No orders here"
            body={
              filter === 'open'
                ? 'Nothing is cooking right now. New orders appear within 10 seconds.'
                : 'Nothing matches this filter yet.'
            }
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => {
            const next = NEXT[row.status];
            return (
              <article
                key={row.id}
                className={cn(
                  'card flex flex-col p-4',
                  // An outline, not a ring: Tailwind's ring shares box-shadow
                  // with .card's shadow-card, which is `none` in this theme,
                  // and that invalidates the combined value so nothing draws.
                  fresh.has(row.id) && 'outline outline-2 outline-danger',
                )}
              >
                <header className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[16.5px] font-bold">#{row.orderNumber}</p>
                    <p className="text-[13.5px] text-muted">
                      {row.tableNumber ? `Table ${row.tableNumber}` : 'No table'} ·{' '}
                      {timeAgo(row.createdAt)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'rounded-pill px-2 py-0.5 text-[12px] font-bold uppercase',
                      STATUS_STYLE[row.status],
                    )}
                  >
                    {row.status}
                  </span>
                </header>

                <div className="mt-3 flex items-center gap-2 text-[14.5px]">
                  <Icon name="user" size={14} className="text-muted" />
                  <span className="truncate">{row.customerName ?? 'Guest'}</span>
                  {row.customerMobile && (
                    <a
                      href={`tel:+${row.customerMobile}`}
                      className="ml-auto flex items-center gap-1 text-[13.5px] font-medium text-accent"
                    >
                      <Icon name="phone" size={12} /> Call
                    </a>
                  )}
                </div>

                <div className="mt-2 flex items-baseline justify-between text-[14.5px]">
                  <span className="text-muted">
                    {row.itemCount} item{row.itemCount === 1 ? '' : 's'}
                  </span>
                  <span className="text-[18px] font-bold tabular-nums">
                    {formatMoney(row.total, currency)}
                  </span>
                </div>

                <div className="mt-3.5 flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openDetail(row.id)}
                    className="flex-1 whitespace-nowrap"
                  >
                    Details
                  </Button>
                  {next && (
                    <Button
                      size="sm"
                      loading={busyId === row.id}
                      onClick={() => setStatus(row.id, next.to)}
                      // Without nowrap the longer labels wrap to two lines and
                      // one card in a row grows taller than the rest.
                      className="flex-1 whitespace-nowrap"
                    >
                      {next.label}
                    </Button>
                  )}
                  {row.status === 'new' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label="Cancel order"
                      onClick={() => setStatus(row.id, 'cancelled')}
                      className="px-2.5 text-danger"
                    >
                      <Icon name="x" size={15} />
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Order #${detail.orderNumber}` : ''}
        footer={
          detail && NEXT[detail.status] ? (
            <Button
              loading={busyId === detail.id}
              onClick={() => setStatus(detail.id, NEXT[detail.status]!.to)}
            >
              {NEXT[detail.status]!.label}
            </Button>
          ) : null
        }
      >
        {detail && (
          <div className="space-y-4 text-[15px]">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Table" value={detail.tableLabel ?? '—'} />
              <Field label="Placed" value={formatTime(detail.createdAt)} />
              <Field label="Guest" value={detail.customerName ?? 'Guest'} />
              <Field
                label="Mobile"
                value={detail.customerMobile ? `+${detail.customerMobile}` : '—'}
              />
            </div>

            <div>
              <p className="mb-1.5 text-[13.5px] font-bold uppercase tracking-wide text-muted">
                Items
              </p>
              <ul className="divide-y divide-border rounded-control border border-border">
                {detail.items.map((item) => (
                  <li key={item.id} className="flex gap-3 px-3 py-2">
                    <span className="font-bold tabular-nums text-muted">
                      {item.quantity}×
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{item.nameSnapshot}</span>
                      {item.note && (
                        <span className="block text-[13.5px] text-warning">
                          {item.note}
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums">
                      {formatMoney(item.priceSnapshot * item.quantity, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1 rounded-control bg-surface-2 p-3">
              <Row label="Subtotal" value={formatMoney(detail.subtotal, currency)} />
              {detail.discount > 0 && (
                <Row
                  label={detail.offerTitle ?? 'Discount'}
                  value={`− ${formatMoney(detail.discount, currency)}`}
                />
              )}
              {detail.tax > 0 && (
                <Row label="Tax" value={formatMoney(detail.tax, currency)} />
              )}
              <div className="flex justify-between border-t border-border pt-1.5 font-bold">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatMoney(detail.total, currency)}
                </span>
              </div>
            </div>

            {detail.note && (
              <p className="rounded-control bg-warning/10 p-3 text-warning">
                <strong>Guest note:</strong> {detail.note}
              </p>
            )}

            {detail.status !== 'cancelled' && detail.status !== 'served' && (
              <button
                onClick={() => setStatus(detail.id, 'cancelled')}
                className="text-[14.5px] font-semibold text-danger underline"
              >
                Cancel this order
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[12px] font-bold uppercase tracking-wide text-muted">
        {label}
      </p>
      <p className="truncate">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
