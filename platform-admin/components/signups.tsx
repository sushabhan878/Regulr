'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { SignupRow, SignupStatus } from '@/lib/data';
import { AddRestaurant, type Prefill } from './add-restaurant';
import { LinkDialog, type OwnerLink } from './link-dialog';
import { Badge, Button, RequestError, call, timeAgo, useToast } from './ui';

const TONE: Record<SignupStatus, 'accent' | 'warn' | 'good' | 'neutral'> = {
  new: 'accent',
  contacted: 'warn',
  converted: 'good',
  rejected: 'neutral',
};

type Filter = 'open' | SignupStatus | 'all';

export function Signups({ rows, domain }: { rows: SignupRow[]; domain: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('open');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [link, setLink] = useState<OwnerLink | null>(null);

  const shown = useMemo(
    () =>
      rows.filter((r) =>
        filter === 'all' ? true : filter === 'open' ? r.status === 'new' || r.status === 'contacted' : r.status === filter,
      ),
    [rows, filter],
  );

  async function setStatus(r: SignupRow, status: 'new' | 'contacted' | 'rejected') {
    setBusyId(r.id);
    try {
      await call(`/api/signups/${r.id}`, 'PATCH', { status });
      router.refresh();
    } catch (err) {
      toast(err instanceof RequestError ? err.message : 'That did not work.', 'bad');
    } finally {
      setBusyId(null);
    }
  }

  const count = (f: Filter) =>
    rows.filter((r) => (f === 'all' ? true : f === 'open' ? r.status === 'new' || r.status === 'contacted' : r.status === f)).length;

  return (
    <>
      <section className="card overflow-hidden">
        <div className="border-b border-line p-4">
          <h2 className="text-lg font-bold">Signup requests</h2>
          <p className="text-[14px] text-muted">From the Get started form on the landing page. Nothing is created until you create it.</p>
        </div>
        <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-2.5" role="tablist">
          {(
            [
              ['open', 'To do'],
              ['converted', 'Created'],
              ['rejected', 'Rejected'],
              ['all', 'All'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={clsx('rounded-full px-3 py-1 text-[13px] font-semibold', filter === key ? 'bg-accent text-accent-ink' : 'bg-white/[0.07] text-muted hover:text-ink')}
            >
              {label} <span className="tabular-nums opacity-70">{count(key)}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="p-8 text-center text-[14.5px] text-muted">Nothing here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-4 p-4">
                <div className="min-w-[240px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{r.restaurantName}</p>
                    <Badge tone={TONE[r.status]}>{r.status}</Badge>
                    <span className="text-[13px] text-muted">{timeAgo(r.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-[13.5px] text-muted">
                    address <b className="font-mono text-ink">{r.slug}</b>
                    {r.city ? ` · ${r.city}` : ''}
                  </p>
                  <p className="mt-1.5 text-[14px]">
                    {r.ownerName} ·{' '}
                    <a className="text-accent" href={`mailto:${r.email}`}>
                      {r.email}
                    </a>{' '}
                    ·{' '}
                    <a className="text-accent" href={`tel:${r.phone}`}>
                      {r.phone}
                    </a>
                  </p>
                  {r.message && <p className="mt-2 whitespace-pre-line rounded-control bg-canvas p-2.5 text-[14px]">{r.message}</p>}
                </div>
                {(r.status === 'new' || r.status === 'contacted') && (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      onClick={() =>
                        setPrefill({
                          name: r.restaurantName,
                          slug: r.slug,
                          ownerName: r.ownerName,
                          ownerEmail: r.email,
                          phone: r.phone,
                          city: r.city ?? undefined,
                          signupId: r.id,
                        })
                      }
                    >
                      Create restaurant
                    </Button>
                    {r.status === 'new' && (
                      <Button size="sm" variant="secondary" disabled={busyId === r.id} onClick={() => void setStatus(r, 'contacted')}>
                        Mark contacted
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="!text-muted" disabled={busyId === r.id} onClick={() => void setStatus(r, 'rejected')}>
                      Reject
                    </Button>
                  </div>
                )}
                {r.status === 'rejected' && (
                  <Button size="sm" variant="ghost" disabled={busyId === r.id} onClick={() => void setStatus(r, 'new')}>
                    Reopen
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <AddRestaurant
        open={prefill !== null}
        prefill={prefill}
        domain={domain}
        onClose={() => setPrefill(null)}
        onCreated={(created) => {
          setPrefill(null);
          router.refresh();
          if (created.setupLink) setLink({ name: created.name, email: created.ownerEmail, url: created.setupLink });
          else toast(`${created.name} is set up. The owner signs in with their existing password.`);
        }}
      />
      <LinkDialog link={link} onClose={() => setLink(null)} />
    </>
  );
}
