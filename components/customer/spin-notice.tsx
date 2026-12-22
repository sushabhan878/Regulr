'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';

type Spin = {
  canSpin: boolean;
  nextSpinAt: string;
  lastOfferId: string | null;
  lastPrize: { title: string } | null;
};

/** The spin cooldown is separate from eligibility to redeem a won prize. */
export function SpinNotice({ appliedId, locked }: {
  appliedId?: string | null;
  locked?: boolean;
}) {
  const [spin, setSpin] = useState<Spin | null>(null);

  useEffect(() => {
    let pending: AbortController | undefined;
    let expiry: ReturnType<typeof setTimeout>;
    async function refresh() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const res = await fetch('/api/games/spin', {
          cache: 'no-store', signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        if (controller.signal.aborted) return;
        clearTimeout(expiry);
        const remaining = Date.parse(data.nextSpinAt) - Date.now();
        if (!data.enabled || (!data.canSpin && !(remaining > 0))) {
          setSpin(null);
          return;
        }
        setSpin(data);
        if (data.canSpin) return;
        // A restaurant can set a 30-day cooldown, longer than a browser timer.
        expiry = setTimeout(() => {
          setSpin(null);
          void refresh();
        }, Math.min(remaining, 2_147_483_647));
      } catch {
        // A missing game status must never block checkout.
      }
    }
    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      pending?.abort();
      clearTimeout(expiry);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  if (!spin) return null;
  if (spin.canSpin) {
    if (locked) return null;
    return (
      <Link href="/games" className="mt-3 flex items-center gap-2 rounded-control bg-accent-soft p-3 text-sm font-bold text-accent">
        <Icon name="gift" size={18} /> Spin to Win a discount
        <Icon name="chevron-right" size={16} className="ml-auto" />
      </Link>
    );
  }
  const message = !spin.lastOfferId
    ? 'No discount was won on this spin.'
    : spin.lastOfferId === appliedId
      ? 'Your spin discount is included in this bill. It can’t be added twice.'
      : !spin.lastPrize
        ? 'This spin discount has been used or is no longer available.'
        : locked
          ? 'Your prize can’t be combined with the offer on this bill.'
          : spin.lastPrize.title + ' is saved in Offers.';

  const applied = !!spin.lastOfferId && spin.lastOfferId === appliedId;
  return (
    <aside className={`mt-3 flex items-start gap-3 rounded-control border p-3 ${applied
      ? 'border-success/30 bg-success/10 text-success'
      : 'border-dashed border-border bg-surface-2/60 text-muted opacity-75 grayscale'}`} role="status">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface opacity-60">
        <Icon name="gift" size={19} />
      </span>
      <div className="space-y-1 text-xs leading-relaxed">
        <p className="text-sm font-semibold">Spin to Win · {applied ? 'Applied' : 'Already spun'}</p>
        <p>{message}</p>
        <p className="flex items-center gap-1.5 font-medium">
          <Icon name="clock" size={13} />
          <time dateTime={spin.nextSpinAt}>
            Next spin {new Date(spin.nextSpinAt).toLocaleString('en-IN', {
              day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
            })}
          </time>
        </p>
      </div>
    </aside>
  );
}
