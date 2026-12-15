'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

/**
 * The hero's moving picture: one order, told from scan to regular.
 *
 * A guest adds two dishes and places the order on the phone; it lands on the
 * order board and moves to ready; the guest is saved to the customer list and
 * an offer goes out. Then it starts again. It is a drawing of the product,
 * not the product, so everything here is plain markup driven by one counter.
 */

const photo = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=160&h=160&q=70`;

const DISHES = [
  { name: 'Paneer Tikka', note: 'Char-grilled, mint chutney', price: 249, veg: true, img: photo('1567188040759-fb8a883dc6d8') },
  { name: 'Butter Chicken', note: 'Slow-cooked makhani', price: 329, veg: false, img: photo('1603894584373-5ac82b2ae398') },
  { name: 'Chicken Biryani', note: 'Dum-cooked, with raita', price: 289, veg: false, img: photo('1563379091339-03b21ab4a4f8') },
];

const ORDERS = [
  { table: 7, items: '3 items', total: '₹1,140', status: 'Preparing' },
  { table: 2, items: '2 items', total: '₹620', status: 'Ready' },
  { table: 11, items: '5 items', total: '₹1,875', status: 'Served' },
];

const CUSTOMERS = [
  { initials: 'MI', name: 'Meera Iyer', note: '9 visits · birthday 14 Jan', tone: '#ffb830' },
  { initials: 'RK', name: 'Rohan Kapoor', note: '4 visits · last seen Friday', tone: '#f7f0e6' },
  { initials: 'FS', name: 'Fatima Sheikh', note: '6 visits · loves the biryani', tone: '#ff8a4d' },
];

/** Beats in one telling, and how long each lasts. */
const LAST = 12;
const BEAT_MS = 1250;
/** What a visitor who asked for no motion sees: the story's last frame. */
const STILL = 9;

export function HeroStage() {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStep(STILL);
      return;
    }
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    // Only runs while it is on screen: no point animating for nobody.
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return stop();
      timer ??= setInterval(() => setStep((s) => (s >= LAST ? 0 : s + 1)), BEAT_MS);
    }, { threshold: 0.15 });
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, []);

  const inCart = [step >= 1, step >= 2, false];
  const count = inCart.filter(Boolean).length;
  const total = DISHES.reduce((sum, d, i) => sum + (inCart[i] ? d.price : 0), 0);
  const placed = step >= 4;
  const status = step >= 7 ? 'Ready' : step >= 6 ? 'Preparing' : step >= 5 ? 'New' : null;
  const saved = step >= 8;
  const offer = step >= 9;

  return (
    <div ref={ref} className="lp-stage" aria-hidden="true">
      <div className="lp-stage-in">
        {/* ---------------------------- order board ---------------------------- */}
        <div className="lp-panel lp-panel-l">
          <div className="lp-panel-head">
            <Icon name="list" size={16} className="text-accent" />
            Order board
            <span className="ml-auto flex items-center gap-2 text-[12px] font-medium text-muted">
              <span className="lp-live" /> Live
            </span>
          </div>
          <div className="space-y-2 p-3">
            <div className={cn('lp-grow', status && 'is-on')}>
              <div>
                <div className="lp-row lp-row-new">
                  <span className="lp-tbl lp-tbl-hot">T4</span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold">Table 4 · 2 items</p>
                    <p className="truncate text-[12px] text-muted">Paneer Tikka, Butter Chicken · ₹578</p>
                  </div>
                  <span className="lp-status" data-s={status ?? 'New'}>{status ?? 'New'}</span>
                </div>
              </div>
            </div>
            {ORDERS.map((o) => (
              <div key={o.table} className="lp-row">
                <span className="lp-tbl">T{o.table}</span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold">Table {o.table} · {o.items}</p>
                  <p className="text-[12px] text-muted">{o.total}</p>
                </div>
                <span className="lp-status" data-s={o.status}>{o.status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* -------------------------------- phone ------------------------------- */}
        <div className="lp-phone">
          <div className="lp-notch" />
          <div className="lp-screen">
            <div className="px-3.5 pt-11">
              <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#d9480f]">
                <Icon name="qr" size={11} strokeWidth={2.6} /> Table 4
              </p>
              <p className="mt-0.5 font-heading text-[19px] font-bold leading-tight tracking-tight">Spice Route Kitchen</p>
              <div className="mt-3 flex gap-1.5 text-[11.5px] font-semibold">
                <span className="rounded-full bg-[#2a211a] px-3 py-1.5 text-[#fbf6ee]">Popular</span>
                <span className="rounded-full border border-[#eadfce] bg-white px-3 py-1.5 text-[#8a7c6f]">Starters</span>
                <span className="rounded-full border border-[#eadfce] bg-white px-3 py-1.5 text-[#8a7c6f]">Mains</span>
              </div>
              <div className="mt-3 space-y-2">
                {DISHES.map((d, i) => (
                  <div key={d.name} className="lp-dish">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.img} alt="" width={58} height={58} loading="lazy" decoding="async" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-[13px] font-bold">
                        <span className={cn('lp-veg', d.veg ? 'text-[#17834a]' : 'text-[#c0392b]')} />
                        <span className="truncate">{d.name}</span>
                      </p>
                      <p className="truncate text-[11px] text-[#8a7c6f]">{d.note}</p>
                      <p className="mt-0.5 text-[12.5px] font-bold">₹{d.price}</p>
                    </div>
                    <span className={cn('lp-add', inCart[i] && 'is-on', step === i + 1 && 'lp-tap')}>
                      {inCart[i] ? '1 ✓' : 'ADD'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className={cn('lp-cartbar', count > 0 && 'is-on', step === 3 && 'lp-tap')}>
              <span>{count || 1} {count === 1 ? 'item' : 'items'} · ₹{total || DISHES[0].price}</span>
              <span>Place order →</span>
            </div>

            <div className={cn('lp-placed', placed && 'is-on')}>
              <span className="lp-check"><Icon name="check" size={32} strokeWidth={3} /></span>
              <p className="mt-6 font-heading text-[21px] font-bold tracking-tight">Order placed</p>
              <p className="mt-1 text-[12.5px] text-[#8a7c6f]">Table 4 · 2 items · ₹578</p>
              <div className="mt-6 flex w-full items-center gap-1.5">
                <span className={cn('lp-track', status && 'is-on')}><i /></span>
                <span className={cn('lp-track', step >= 6 && 'is-on')}><i /></span>
                <span className={cn('lp-track', step >= 7 && 'is-on')}><i /></span>
              </div>
              <p className="mt-2.5 text-[12.5px] font-bold text-[#17834a]">
                {step >= 7 ? 'Ready. On its way to you' : step >= 6 ? 'The kitchen is on it' : 'Sent to the kitchen'}
              </p>
              <span className="mt-6 flex items-center gap-1.5 rounded-full border border-[#eadfce] bg-white px-3.5 py-2 text-[11.5px] font-semibold">
                <Icon name="gamepad" size={13} className="text-[#d9480f]" /> Spin to win while you wait
              </span>
            </div>
          </div>
        </div>

        {/* ------------------------------ customers ----------------------------- */}
        <div className="lp-panel lp-panel-r">
          <div className="lp-panel-head">
            <Icon name="users" size={16} className="text-accent" />
            Customers
            <span className="ml-auto flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[11.5px] font-medium text-muted">
              <Icon name="download" size={12} /> Export
            </span>
          </div>
          <div className="space-y-2 p-3">
            <div className={cn('lp-grow', saved && 'is-on')}>
              <div>
                <div className="lp-row lp-row-new">
                  <span className="lp-avatar" style={{ background: '#7ee081' }}>AS</span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                      Aarav Shah <Icon name="check-circle" size={13} className="text-success" />
                    </p>
                    <p className="text-[12px] text-muted">First visit · email verified</p>
                  </div>
                  <span className="lp-status" data-s="New">New</span>
                </div>
              </div>
            </div>
            {CUSTOMERS.map((c) => (
              <div key={c.name} className="lp-row">
                <span className="lp-avatar" style={{ background: c.tone }}>{c.initials}</span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold">{c.name}</p>
                  <p className="truncate text-[12px] text-muted">{c.note}</p>
                </div>
              </div>
            ))}
            <div className={cn('lp-grow', offer && 'is-on')}>
              <div>
                <div className="flex items-center gap-2.5 rounded-[14px] bg-accent px-3 py-2.5 text-[12.5px] font-semibold text-accent-fg">
                  <Icon name="gift" size={16} /> Offer sent: 15% off Aarav’s next visit
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* On smaller screens the panels shrink to two notifications. */}
        <div className={cn('lp-chip lp-chip-a', status && 'is-on')}>
          <span className="lp-tbl lp-tbl-hot">T4</span>
          <span>
            <b className="block">New order · ₹578</b>
            <span className="text-muted">{status ?? 'New'} on the order board</span>
          </span>
        </div>
        <div className={cn('lp-chip lp-chip-b', saved && 'is-on')}>
          <span className="lp-avatar" style={{ background: '#7ee081' }}>AS</span>
          <span>
            <b className="block">Aarav saved</b>
            <span className="text-muted">{offer ? 'Offer sent for next visit' : 'Added to your customers'}</span>
          </span>
        </div>
      </div>
      <div className="lp-floor" />
    </div>
  );
}
