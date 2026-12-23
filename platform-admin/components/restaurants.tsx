'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { RestaurantRow } from '@/lib/data';
import { AddRestaurant } from './add-restaurant';
import { LinkDialog, type OwnerLink } from './link-dialog';
import { Badge, Button, Modal, RequestError, call, formatDate, timeAgo, useToast } from './ui';

type Filter = 'all' | 'active' | 'suspended' | 'pending';

export function Restaurants({ rows, domain }: { rows: RestaurantRow[]; domain: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [link, setLink] = useState<OwnerLink | null>(null);
  const [confirm, setConfirm] = useState<RestaurantRow | null>(null);

  const counts = useMemo(
    () => ({
      all: rows.length,
      active: rows.filter((r) => r.isActive).length,
      suspended: rows.filter((r) => !r.isActive).length,
      pending: rows.filter((r) => r.ownerNeverSignedIn).length,
    }),
    [rows],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === 'active' && !r.isActive) return false;
      if (filter === 'suspended' && r.isActive) return false;
      if (filter === 'pending' && !r.ownerNeverSignedIn) return false;
      return !q || [r.name, r.slug, r.ownerEmail, r.ownerName, r.city, r.phone].some((v) => v?.toLowerCase().includes(q));
    });
  }, [rows, query, filter]);

  async function run(id: string, fn: () => Promise<void>) {
    setBusyId(id);
    try {
      await fn();
    } catch (err) {
      toast(err instanceof RequestError ? err.message : 'That did not work. Try again.', 'bad');
    } finally {
      setBusyId(null);
    }
  }

  const open = (r: RestaurantRow) =>
    run(r.id, async () => {
      const res = await call<{ data: { url: string } }>(`/api/restaurants/${r.id}/open`, 'POST');
      // A new tab on the restaurant's own admin address; the ticket inside
      // signs this operator in there once.
      window.open(res.data.url, '_blank', 'noopener');
    });

  const setActive = (r: RestaurantRow, isActive: boolean) =>
    run(r.id, async () => {
      await call(`/api/restaurants/${r.id}/status`, 'POST', { isActive });
      toast(isActive ? `${r.name} is live again.` : `${r.name} is suspended.`);
      setConfirm(null);
      router.refresh();
    });

  const newLink = (r: RestaurantRow) =>
    run(r.id, async () => {
      const res = await call<{ data: { link: string } }>(`/api/restaurants/${r.id}/owner-link`, 'POST');
      setLink({ name: r.name, email: r.ownerEmail, url: res.data.link });
      router.refresh();
    });

  return (
    <>
      <section className="card overflow-hidden">
        <div className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-line p-4 md:flex">
          <h2 className="mr-auto text-base font-bold">Directory</h2>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, address, owner"
            aria-label="Search restaurants"
            className="field col-span-2 row-start-2 w-full py-2 md:w-72"
          />
          <Button size="sm" className="min-h-10" onClick={() => setAdding(true)}>
            + Add restaurant
          </Button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-2.5" role="tablist">
          {(
            [
              ['all', 'All'],
              ['active', 'Active'],
              ['suspended', 'Suspended'],
              ['pending', 'Awaiting owner'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={clsx(
                'rounded-full px-3 py-1 text-[13px] font-semibold',
                filter === key ? 'bg-accent text-accent-ink' : 'bg-white/[0.07] text-muted hover:text-ink',
              )}
            >
              {label} <span className="tabular-nums opacity-70">{counts[key]}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="p-8 text-center text-[14.5px] text-muted">
            {rows.length === 0 ? 'No restaurants yet. Add the first one.' : 'Nothing matches.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="directory-table w-full text-left text-sm">
              <thead className="bg-canvas text-[12px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Restaurant</th>
                  <th className="px-4 py-2.5 font-semibold">Owner</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Orders 30d</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Guests</th>
                  <th className="px-4 py-2.5 font-semibold">Last active</th>
                  <th className="px-4 py-2.5">
                    <span className="block text-center font-semibold">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r) => (
                  <tr key={r.id} className={clsx(!r.isActive && 'bg-canvas/60')}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{r.name}</p>
                      <p className="mt-0.5 text-[13px] text-muted">
                        {domain ? (
                          <a href={`https://menu-${r.slug}.${domain}`} target="_blank" rel="noreferrer" className="hover:text-accent">
                            {r.slug} ↗
                          </a>
                        ) : (
                          r.slug
                        )}
                        {r.city ? ` · ${r.city}` : ''}<span className="block">Added {formatDate(r.createdAt)}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {r.ownerEmail ? (
                        <>
                          <p>{r.ownerName || r.ownerEmail}</p>
                          {r.ownerName && <p className="text-[13px] text-muted">{r.ownerEmail}</p>}
                        </>
                      ) : (
                        <span className="text-muted">No owner</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r.isActive ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Suspended</Badge>}
                        {r.ownerNeverSignedIn && <Badge tone="warn">Awaiting owner</Badge>}
                      </div>
                    </td>
                    <td data-label="Orders · 30d" className="px-4 py-3 text-right tabular-nums">{r.orders30.toLocaleString('en-IN')}</td>
                    <td data-label="Guests" className="px-4 py-3 text-right tabular-nums">{r.guests.toLocaleString('en-IN')}</td>
                    <td data-label="Last active" className="px-4 py-3 text-muted">{r.lastActiveAt ? timeAgo(r.lastActiveAt) : 'Never'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!r.isActive || busyId === r.id}
                          title={r.isActive ? 'Open this dashboard in a new tab' : 'Reactivate it first'}
                          onClick={() => void open(r)}
                        >
                          Open
                        </Button>
                        {r.ownerId && (
                          <Button size="sm" variant="ghost" disabled={busyId === r.id} title="New set-password link for the owner" onClick={() => void newLink(r)}>
                            Link
                          </Button>
                        )}
                        {r.isActive ? (
                          <Button size="sm" variant="ghost" className="!text-bad hover:!bg-bad/10" disabled={busyId === r.id} onClick={() => setConfirm(r)}>
                            Suspend
                          </Button>
                        ) : (
                          <Button size="sm" variant="ghost" loading={busyId === r.id} onClick={() => void setActive(r, true)}>
                            Reactivate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AddRestaurant
        open={adding}
        domain={domain}
        onClose={() => setAdding(false)}
        onCreated={(created) => {
          setAdding(false);
          router.refresh();
          if (created.setupLink) setLink({ name: created.name, email: created.ownerEmail, url: created.setupLink });
          else toast(`${created.name} is set up. The owner signs in with their existing password.`);
        }}
      />

      <LinkDialog link={link} onClose={() => setLink(null)} />

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={`Suspend ${confirm?.name ?? ''}?`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busyId === confirm?.id} onClick={() => confirm && void setActive(confirm, false)}>
              Suspend
            </Button>
          </div>
        }
      >
        <p className="text-[14.5px]">
          Its menu, website and ordering go offline straight away, and nobody on its team can sign in. Nothing is
          deleted: reactivating brings everything back as it was.
        </p>
      </Modal>
    </>
  );
}
