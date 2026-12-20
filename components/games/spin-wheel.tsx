'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useToast } from '@/components/ui/toast';
import { formatMoney } from '@/lib/money';
import { GameShell } from './game-shell';

type PrizeOffer = {
  id: string;
  title: string;
  code: string | null;
  type?: 'percent' | 'flat' | 'free_item';
  value?: number;
  minOrder?: number;
  endsAt?: string | null;
  perCustomerLimit?: number;
  currency?: string;
};

type Status = {
  enabled: boolean;
  canSpin: boolean;
  cooldownHours?: number;
  nextSpinAt?: string | null;
  lastPrize?: PrizeOffer | null;
  prizes: { label: string }[];
};

type Result = {
  index: number;
  label: string;
  offer: PrizeOffer | null;
  nextSpinHours: number;
};

function formatTerms(offer: PrizeOffer): string[] {
  const terms: string[] = [];
  const cur = offer.currency ?? 'INR';
  if (offer.minOrder && offer.minOrder > 0) {
    terms.push(`Min. order ${formatMoney(offer.minOrder, cur)}`);
  }
  if (offer.endsAt) {
    const dt = new Date(offer.endsAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    terms.push(`Valid until ${dt}`);
  }
  if (offer.perCustomerLimit && offer.perCustomerLimit > 0) {
    terms.push(
      offer.perCustomerLimit === 1
        ? 'Once per guest'
        : `Up to ${offer.perCustomerLimit}× per guest`,
    );
  }
  return terms;
}

const WEDGE_FILL = [
  'rgb(var(--c-accent) / 0.92)',
  'rgb(var(--c-surface-2))',
  'rgb(var(--c-accent) / 0.65)',
  'rgb(var(--c-surface))',
  'rgb(var(--c-accent) / 0.8)',
  'rgb(var(--c-surface-2))',
  'rgb(var(--c-accent) / 0.5)',
  'rgb(var(--c-surface))',
];

export default function SpinWheel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();

  const [status, setStatus] = useState<Status | null>(null);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turns = useRef(0);

  /**
   * The timer that reveals the prize once the wheel has stopped turning.
   *
   * Held in a ref so it can be cancelled. It runs for over four seconds, which
   * is long enough for a guest to close the wheel or walk to another tab
   * first - and when they did, it still fired: a "You won ..." toast appeared
   * over whatever page they had moved on to, announcing a prize for a spin
   * they had left behind. The toast provider sits above this component, so
   * unmounting did not stop it.
   */
  const landing = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch('/api/games/spin')
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setError('Could not load the wheel.'));
  }, []);

  useEffect(
    () => () => {
      if (landing.current) clearTimeout(landing.current);
    },
    [],
  );

  const prizes = status?.prizes ?? [];
  const segments = prizes.length;
  const wedge = segments ? 360 / segments : 0;

  async function spin() {
    if (spinning) return;
    setSpinning(true);
    setError(null);
    try {
      const res = await fetch('/api/games/spin', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? 'The wheel is resting.');
        setSpinning(false);
        return;
      }

      // Land the pointer (at the top) in the middle of the winning wedge.
      turns.current += 5;
      const target =
        turns.current * 360 - (data.index * wedge + wedge / 2);
      setAngle(target);

      landing.current = setTimeout(() => {
        landing.current = null;
        setResult(data as Result);
        setSpinning(false);
        setStatus((s) =>
          s
            ? {
                ...s,
                canSpin: false,
                lastPrize: data.offer ?? null,
              }
            : s,
        );
        if (data.offer) {
          toast('Gift unlocked! Check your Offers tab.');
        }
      }, 4200);
    } catch {
      setError('Network problem. Try again.');
      setSpinning(false);
    }
  }

  function viewOffers() {
    setResult(null);
    router.push('/offers');
  }

  if (status && !status.enabled) {
    return (
      <GameShell title="Spin to Win" onClose={onClose}>
        <p className="py-10 text-center text-[14px] text-muted">
          The wheel is switched off right now. Check back another day.
        </p>
      </GameShell>
    );
  }

  return (
    <GameShell
      title="Spin to Win"
      onClose={onClose}
      footer={
        status?.cooldownHours
          ? `One spin every ${status.cooldownHours} hours, per guest.`
          : 'One spin per day, per guest.'
      }
    >
      <div className="relative mt-2 w-full max-w-[300px]">
        {/* Pointer */}
        <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1">
          <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true">
            <path d="M13 20 2 0h22z" fill="rgb(var(--c-fg))" />
          </svg>
        </div>

        <svg
          viewBox="-110 -110 220 220"
          className="w-full drop-shadow"
          style={{
            transform: `rotate(${angle}deg)`,
            transition: spinning
              ? 'transform 4s cubic-bezier(0.17, 0.67, 0.12, 0.99)'
              : undefined,
          }}
          role="img"
          aria-label="Prize wheel"
        >
          <circle r="104" fill="rgb(var(--c-border))" />
          {prizes.map((p, i) => {
            const a0 = (i * wedge - 90) * (Math.PI / 180);
            const a1 = ((i + 1) * wedge - 90) * (Math.PI / 180);
            const r = 100;
            const x0 = r * Math.cos(a0);
            const y0 = r * Math.sin(a0);
            const x1 = r * Math.cos(a1);
            const y1 = r * Math.sin(a1);
            const mid = (i * wedge + wedge / 2 - 90) * (Math.PI / 180);
            const tx = 62 * Math.cos(mid);
            const ty = 62 * Math.sin(mid);
            // The label runs along the wedge. Past the half turn that reading
            // direction points back at the viewer, so flip it to stay upright.
            const labelDeg = i * wedge + wedge / 2;
            const upright = labelDeg > 90 && labelDeg < 270 ? labelDeg + 180 : labelDeg;
            return (
              <g key={`${p.label}-${i}`}>
                <path
                  d={`M0 0 L${x0} ${y0} A${r} ${r} 0 ${wedge > 180 ? 1 : 0} 1 ${x1} ${y1} Z`}
                  fill={WEDGE_FILL[i % WEDGE_FILL.length]}
                  stroke="rgb(var(--c-border))"
                  strokeWidth="1"
                />
                <text
                  x={tx}
                  y={ty}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${upright} ${tx} ${ty})`}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="rgb(var(--c-fg))"
                >
                  {p.label.length > 16 ? `${p.label.slice(0, 15)}…` : p.label}
                </text>
              </g>
            );
          })}
          <circle r="16" fill="rgb(var(--c-surface))" stroke="rgb(var(--c-border))" />
          <circle r="5" fill="rgb(var(--c-accent))" />
        </svg>
      </div>

      <div className="mt-5 w-full max-w-[300px]">
        {status && !status.canSpin && status.lastPrize && (
          <div className="mb-3 rounded-card border border-accent/30 bg-accent-soft/60 p-3.5 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent">
              🎁 Saved in Offers
            </p>
            <p className="mt-1 text-[15px] font-bold text-fg">
              {status.lastPrize.title}
            </p>
            {formatTerms(status.lastPrize).length > 0 && (
              <p className="mt-0.5 text-[11.5px] text-muted">
                {formatTerms(status.lastPrize).join(' · ')}
              </p>
            )}
            <Button
              size="sm"
              className="mt-3 w-full"
              onClick={viewOffers}
            >
              <Icon name="tag" size={14} /> View in Offers
            </Button>
          </div>
        )}
        <Button
          size="lg"
          loading={spinning}
          disabled={!status || !status.canSpin || spinning}
          onClick={spin}
        >
          {spinning
            ? 'Spinning…'
            : status?.canSpin
              ? 'Spin the wheel'
              : 'Already spun today'}
        </Button>
        {status && !status.canSpin && status.nextSpinAt && (
          <p className="mt-2 text-center text-[12.5px] text-muted">
            Next spin after{' '}
            {new Date(status.nextSpinAt).toLocaleString('en-IN', {
              hour: 'numeric',
              minute: '2-digit',
              day: 'numeric',
              month: 'short',
            })}
          </p>
        )}

        {error && (
          <p className="mt-3 flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[13px] text-danger">
            <Icon name="alert" size={15} className="mt-0.5" />
            {error}
          </p>
        )}
      </div>

      {/* Surprise mystery gift popup centered on the mobile screen */}
      {result && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={result.offer ? 'Surprise gift unlocked' : 'Spin result'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm animate-fade-in"
          onClick={() => setResult(null)}
        >
          <div
            className="relative w-full max-w-[330px] overflow-hidden rounded-3xl border border-border bg-surface p-6 text-center shadow-2xl animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top celebratory glow */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-28 ${
                result.offer
                  ? 'bg-gradient-to-b from-accent/25 via-accent/10 to-transparent'
                  : 'bg-gradient-to-b from-surface-2 to-transparent'
              }`}
            />

            <div className="relative">
              <div
                className={`mx-auto flex h-20 w-20 items-center justify-center rounded-3xl text-5xl shadow-lg ${
                  result.offer
                    ? 'bg-accent/15 ring-4 ring-accent/20 animate-bounce'
                    : 'bg-surface-2'
                }`}
                aria-hidden="true"
              >
                {result.offer ? '🎁' : '✨'}
              </div>

              <p
                className={`mt-4 text-[11.5px] font-bold uppercase tracking-[0.16em] ${
                  result.offer ? 'text-accent' : 'text-muted'
                }`}
              >
                {result.offer ? 'Surprise Gift Unlocked!' : 'Not this time'}
              </p>

              <h2 className="mt-1.5 text-[24px] font-extrabold leading-tight text-fg">
                {result.label}
              </h2>

              {result.offer ? (
                <>
                  {result.offer.code && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-pill border border-accent/30 bg-accent-soft px-3.5 py-1 font-mono text-[13px] font-bold tracking-wider text-accent">
                      <Icon name="tag" size={13} />
                      {result.offer.code}
                    </div>
                  )}

                  {formatTerms(result.offer).length > 0 && (
                    <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
                      {formatTerms(result.offer).join(' · ')}
                    </p>
                  )}

                  <p className="mt-2 text-[12.5px] text-muted">
                    Saved to your <strong className="font-semibold text-fg">Offers</strong> tab. Apply it anytime on your order.
                  </p>

                  <div className="mt-5 flex flex-col gap-2">
                    <Button size="lg" className="w-full" onClick={viewOffers}>
                      <Icon name="gift" size={17} /> View in Offers
                    </Button>
                    <button
                      type="button"
                      onClick={() => setResult(null)}
                      className="rounded-control py-2 text-[13.5px] font-medium text-muted transition hover:text-fg"
                    >
                      Close
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                    No offer this round. Come back in {result.nextSpinHours} hours for another spin!
                  </p>
                  <Button
                    size="lg"
                    variant="secondary"
                    className="mt-5 w-full"
                    onClick={() => setResult(null)}
                  >
                    Close
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </GameShell>
  );
}
