'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

const SPIN_DURATION_MS = 4600;

/** Quintic ease-out: snappy launch, dramatic slow crawl near the pointer. */
const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

const SLICE_STYLES = [
  { fill: 'url(#sw-slice-accent)', text: 'rgb(var(--c-accent-fg))' },
  { fill: 'url(#sw-slice-dark)', text: 'rgb(var(--c-fg))' },
  { fill: 'url(#sw-slice-warm)', text: 'rgb(var(--c-accent-fg))' },
  { fill: 'url(#sw-slice-surface)', text: 'rgb(var(--c-fg))' },
];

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

/* --------------------- Web Audio synthesized effects --------------------- */

function createSoundEngine() {
  let ctx: AudioContext | null = null;
  const ensure = () => {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  };

  return {
    unlock() {
      ensure();
    },
    tick(speedFactor: number) {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      const baseFreq = 520 + Math.min(1, Math.max(0, speedFactor)) * 340;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.032);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    },
    win() {
      const ac = ensure();
      if (!ac) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const base = ac.currentTime;
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        const t = base + i * 0.095;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    },
    lose() {
      const ac = ensure();
      if (!ac) return;
      const notes = [330, 261.63];
      const base = ac.currentTime;
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        const t = base + i * 0.14;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    },
    close() {
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

function haptic(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* ignore unsupported devices */
    }
  }
}

export default function SpinWheel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();

  const [status, setStatus] = useState<Status | null>(null);
  const [angle, setAngle] = useState(0);
  const [pointerKick, setPointerKick] = useState(0);
  const [bulbPhase, setBulbPhase] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const angleRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const kickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundOnRef = useRef(true);
  const soundRef = useRef<ReturnType<typeof createSoundEngine> | null>(null);
  const lastHapticRef = useRef(0);

  soundOnRef.current = soundOn;

  useEffect(() => {
    setMounted(true);
    soundRef.current = createSoundEngine();
    fetch('/api/games/spin')
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setError('Could not load the wheel.'));

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (kickTimerRef.current) clearTimeout(kickTimerRef.current);
      soundRef.current?.close();
    };
  }, []);

  // Gentle marquee bulb chase while idle or spinning.
  useEffect(() => {
    const id = setInterval(
      () => setBulbPhase((p) => (p + 1) % 2),
      spinning ? 140 : 650,
    );
    return () => clearInterval(id);
  }, [spinning]);

  // Lock body scroll while the full-screen reward popup is open.
  useEffect(() => {
    if (!result) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [result]);

  const prizes = status?.prizes ?? [];
  const segments = prizes.length;
  const wedge = segments ? 360 / segments : 0;

  async function spin() {
    if (spinning || !segments) return;
    if (soundOnRef.current) soundRef.current?.unlock();
    haptic(18);
    setSpinning(true);
    setError(null);

    try {
      const res = await fetch('/api/games/spin', { method: 'POST' });
      const data = (await res.json()) as Result & { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'The wheel is resting.');
        setSpinning(false);
        return;
      }

      const startAngle = angleRef.current;
      // Add 6 full revolutions plus a tiny realistic offset within the winning wedge.
      const baseNormalized = ((startAngle % 360) + 360) % 360;
      const desiredNormalized =
        ((360 - (data.index * wedge + wedge / 2)) % 360 + 360) % 360;
      const deltaRemainder = (desiredNormalized - baseNormalized + 360) % 360;
      const totalDelta = 6 * 360 + deltaRemainder;

      let prevPeg = Math.floor(startAngle / wedge);
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / SPIN_DURATION_MS);
        const eased = easeOutQuint(progress);
        const nextAngle = startAngle + totalDelta * eased;
        angleRef.current = nextAngle;
        setAngle(nextAngle);

        // Fire pointer kick + tick audio + micro haptic each time a peg crosses top.
        const peg = Math.floor(nextAngle / wedge);
        if (peg !== prevPeg) {
          prevPeg = peg;
          const speedFactor = 1 - progress;
          setPointerKick(14 + speedFactor * 14);
          if (kickTimerRef.current) clearTimeout(kickTimerRef.current);
          kickTimerRef.current = setTimeout(() => setPointerKick(0), 65);

          if (soundOnRef.current) soundRef.current?.tick(speedFactor);
          if (now - lastHapticRef.current > 45) {
            lastHapticRef.current = now;
            haptic(7);
          }
        }

        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
          return;
        }

        rafRef.current = null;
        setPointerKick(0);
        setSpinning(false);
        setResult(data);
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
          if (soundOnRef.current) soundRef.current?.win();
          haptic([35, 45, 75, 45, 95]);
          toast('Gift unlocked! Check your Offers tab.');
        } else {
          if (soundOnRef.current) soundRef.current?.lose();
          haptic([25, 30, 25]);
        }
      };

      rafRef.current = requestAnimationFrame(step);
    } catch {
      setError('Network problem. Try again.');
      setSpinning(false);
    }
  }

  function viewOffers() {
    setResult(null);
    router.push('/offers');
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      haptic(12);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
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

  const bulbCount = 16;

  return (
    <GameShell
      title="Spin to Win"
      onClose={onClose}
      status={
        <button
          type="button"
          onClick={() => setSoundOn((v) => !v)}
          aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
          title={soundOn ? 'Sound on' : 'Sound off'}
          className={`tap flex h-9 w-9 items-center justify-center rounded-pill border transition ${
            soundOn
              ? 'border-accent/40 bg-accent-soft text-accent'
              : 'border-border bg-surface-2 text-muted'
          }`}
        >
          <Icon name={soundOn ? 'bell' : 'x'} size={15} />
        </button>
      }
      footer={
        status?.cooldownHours
          ? `One spin every ${status.cooldownHours} hours, per guest.`
          : 'One spin per day, per guest.'
      }
    >
      {/* 3D Wheel Stage */}
      <div className="relative mt-2 flex w-full max-w-[320px] flex-col items-center">
        {/* Ambient glow underneath the wheel */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-4 rounded-full blur-2xl transition-opacity duration-500 ${
            spinning ? 'bg-accent/35 opacity-100' : 'bg-accent/20 opacity-75'
          }`}
        />

        {/* Metallic 3D Pointer Flipper at top */}
        <div
          className="pointer-events-none relative z-20 -mb-5 origin-top"
          style={{
            transform: `rotate(${-pointerKick}deg)`,
            transition: pointerKick ? 'transform 35ms ease-out' : 'transform 140ms ease-out',
            filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.45))',
          }}
        >
          <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
            <defs>
              <linearGradient id="sw-ptr" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff3c4" />
                <stop offset="45%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>
            <path
              d="M18 34 L5 10 A13 13 0 1 1 31 10 Z"
              fill="url(#sw-ptr)"
              stroke="#451a03"
              strokeWidth="1.5"
            />
            <circle cx="18" cy="11" r="4.2" fill="#fff7ed" opacity="0.9" />
            <circle cx="18" cy="11" r="2" fill="#92400e" />
          </svg>
        </div>

        {/* Wheel 3D Pedestal + Rim (tap anywhere on the wheel to spin) */}
        <button
          type="button"
          onClick={spin}
          disabled={!status || !status.canSpin || spinning}
          aria-label={
            spinning
              ? 'Spinning the wheel'
              : status?.canSpin
                ? 'Tap the wheel to spin'
                : 'Already spun today'
          }
          className={`relative w-full rounded-full p-2 transition-transform duration-150 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/40 ${
            status?.canSpin && !spinning
              ? 'cursor-pointer active:scale-[0.98]'
              : 'cursor-default'
          }`}
          style={{
            background:
              'linear-gradient(145deg, #fde68a 0%, #d97706 32%, #78350f 65%, #f59e0b 100%)',
            boxShadow:
              '0 22px 42px -12px rgba(0,0,0,0.55), 0 8px 18px -6px rgba(0,0,0,0.4), inset 0 2px 3px rgba(255,255,255,0.45), inset 0 -4px 8px rgba(0,0,0,0.5)',
          }}
        >
          <div className="relative rounded-full bg-[#1f130a] p-1.5 shadow-inner">
            <svg
              viewBox="-116 -116 232 232"
              className="block w-full select-none"
              style={{
                transform: `rotate(${angle}deg)`,
                willChange: 'transform',
              }}
              role="img"
              aria-label="Prize wheel"
            >
              <defs>
                <radialGradient id="sw-slice-accent" cx="50%" cy="45%" r="65%">
                  <stop offset="0%" stopColor="rgb(var(--c-accent))" />
                  <stop offset="100%" stopColor="rgb(var(--c-accent) / 0.78)" />
                </radialGradient>
                <radialGradient id="sw-slice-warm" cx="50%" cy="45%" r="65%">
                  <stop offset="0%" stopColor="rgb(var(--c-accent) / 0.85)" />
                  <stop offset="100%" stopColor="rgb(var(--c-accent) / 0.58)" />
                </radialGradient>
                <radialGradient id="sw-slice-dark" cx="50%" cy="45%" r="65%">
                  <stop offset="0%" stopColor="rgb(var(--c-surface-2))" />
                  <stop offset="100%" stopColor="rgb(var(--c-border))" />
                </radialGradient>
                <radialGradient id="sw-slice-surface" cx="50%" cy="45%" r="65%">
                  <stop offset="0%" stopColor="rgb(var(--c-surface))" />
                  <stop offset="100%" stopColor="rgb(var(--c-surface-2))" />
                </radialGradient>
                <linearGradient id="sw-gloss" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
                  <stop offset="50%" stopColor="#ffffff" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
                </linearGradient>
                <radialGradient id="sw-hub" cx="38%" cy="32%" r="68%">
                  <stop offset="0%" stopColor="#fff7ed" />
                  <stop offset="45%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#78350f" />
                </radialGradient>
              </defs>

              {/* Outer dark track */}
              <circle r="112" fill="#2a1a0e" />

              {/* Marquee bulbs */}
              {Array.from({ length: bulbCount }, (_, i) => {
                const a = (i * (360 / bulbCount) - 90) * (Math.PI / 180);
                const bx = 107.5 * Math.cos(a);
                const by = 107.5 * Math.sin(a);
                const lit = i % 2 === bulbPhase;
                return (
                  <circle
                    key={i}
                    cx={bx}
                    cy={by}
                    r={lit ? 2.7 : 2.1}
                    fill={lit ? '#fef08a' : '#78350f'}
                    opacity={lit ? 1 : 0.75}
                  />
                );
              })}

              {/* Slices */}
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
                const labelDeg = i * wedge + wedge / 2;
                const upright =
                  labelDeg > 90 && labelDeg < 270 ? labelDeg + 180 : labelDeg;
                const style = SLICE_STYLES[i % SLICE_STYLES.length];
                return (
                  <g key={`${p.label}-${i}`}>
                    <path
                      d={`M0 0 L${x0} ${y0} A${r} ${r} 0 ${wedge > 180 ? 1 : 0} 1 ${x1} ${y1} Z`}
                      fill={style.fill}
                      stroke="#451a03"
                      strokeWidth="1.2"
                    />
                    <text
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${upright} ${tx} ${ty})`}
                      fontSize={segments <= 4 ? '10.5' : '9'}
                      fontWeight="800"
                      fill={style.text}
                    >
                      {p.label.length > 16 ? `${p.label.slice(0, 15)}…` : p.label}
                    </text>
                  </g>
                );
              })}

              {/* Brass separator pegs */}
              {prizes.map((_, i) => {
                const a = (i * wedge - 90) * (Math.PI / 180);
                return (
                  <circle
                    key={`peg-${i}`}
                    cx={99 * Math.cos(a)}
                    cy={99 * Math.sin(a)}
                    r="2.6"
                    fill="#fde68a"
                    stroke="#78350f"
                    strokeWidth="0.8"
                  />
                );
              })}

              {/* Glossy 3D dome overlay */}
              <circle r="100" fill="url(#sw-gloss)" pointerEvents="none" />

              {/* Center 3D cap */}
              <circle r="21" fill="#451a03" opacity="0.45" />
              <circle
                r="18"
                fill="url(#sw-hub)"
                stroke="#451a03"
                strokeWidth="1.5"
              />
              <circle r="9" fill="rgb(var(--c-surface))" stroke="#b45309" strokeWidth="1" />
              <circle r="4.5" fill="rgb(var(--c-accent))" />
            </svg>
          </div>
        </button>

        {/* Subtle 3D floor shadow */}
        <div
          aria-hidden="true"
          className="mt-2 h-3 w-48 rounded-full bg-black/35 blur-md"
        />
      </div>

      {/* Controls */}
      <div className="mt-4 w-full max-w-[320px]">
        {status && !status.canSpin && status.lastPrize && (
          <div className="mb-3 rounded-card border border-accent/35 bg-accent-soft/60 p-3.5 text-center shadow-sm">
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
            <Button size="sm" className="mt-3 w-full" onClick={viewOffers}>
              <Icon name="tag" size={14} /> View in Offers
            </Button>
          </div>
        )}

        <p className="text-center text-[13.5px] font-semibold tracking-wide text-muted">
          {spinning ? (
            <span className="animate-pulse text-accent">Spinning…</span>
          ) : status?.canSpin ? (
            <span className="text-accent">Tap the wheel to spin</span>
          ) : status ? (
            'Already spun today'
          ) : (
            'Loading wheel…'
          )}
        </p>

        {status && !status.canSpin && status.nextSpinAt && (
          <p className="mt-2.5 text-center text-[12.5px] text-muted">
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
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </div>

      {/* Compact centered result modal rendered in document.body so it stays
          strictly inside the mobile viewport with generous side margins. */}
      {mounted &&
        result &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={result.offer ? 'Surprise gift unlocked' : 'Spin result'}
            className="fixed inset-0 z-[100] box-border flex w-full items-center justify-center overflow-hidden bg-black/65 px-6 py-6 backdrop-blur-sm"
            onClick={() => setResult(null)}
          >
            <div
              className="relative box-border max-h-[calc(100dvh-3rem)] w-full max-w-[280px] overflow-x-hidden overflow-y-auto rounded-2xl border border-border bg-surface p-5 text-center shadow-2xl animate-pop"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Soft top accent wash */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-24 ${
                  result.offer
                    ? 'bg-gradient-to-b from-accent/25 via-accent/10 to-transparent'
                    : 'bg-gradient-to-b from-surface-2 to-transparent'
                }`}
              />

              <div className="relative">
                <div
                  className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-md ${
                    result.offer
                      ? 'bg-accent/15 ring-4 ring-accent/20'
                      : 'bg-surface-2'
                  }`}
                  aria-hidden="true"
                >
                  {result.offer ? '🎁' : '😔'}
                </div>

                <p
                  className={`mt-3.5 text-[10.5px] font-bold uppercase tracking-[0.14em] ${
                    result.offer ? 'text-accent' : 'text-muted'
                  }`}
                >
                  {result.offer ? 'Surprise Gift Unlocked!' : 'Not this time'}
                </p>

                <h2 className="mt-1 break-words text-[19px] font-extrabold leading-snug text-fg">
                  {result.label}
                </h2>

                {result.offer ? (
                  <>
                    {result.offer.code && (
                      <button
                        type="button"
                        onClick={() => copyCode(result.offer!.code!)}
                        className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-pill border border-accent/35 bg-accent-soft px-3.5 py-1 font-mono text-[12px] font-bold tracking-wider text-accent transition active:scale-95"
                        title="Copy coupon code"
                      >
                        <Icon name="tag" size={12} className="shrink-0" />
                        <span className="truncate">{result.offer.code}</span>
                        <Icon name={copied ? 'check' : 'copy'} size={12} className="shrink-0" />
                      </button>
                    )}

                    {formatTerms(result.offer).length > 0 && (
                      <p className="mt-2.5 break-words rounded-control bg-surface-2 px-2.5 py-1.5 text-[11.5px] leading-relaxed text-muted">
                        {formatTerms(result.offer).join(' · ')}
                      </p>
                    )}

                    <p className="mt-2 text-[12px] leading-relaxed text-muted">
                      Saved in your <strong className="font-semibold text-fg">Offers</strong> tab.
                    </p>

                    <div className="mt-4 flex flex-col gap-1.5">
                      <Button size="md" className="w-full rounded-pill" onClick={viewOffers}>
                        <Icon name="gift" size={15} /> View in Offers
                      </Button>
                      <button
                        type="button"
                        onClick={() => setResult(null)}
                        className="rounded-pill py-1.5 text-[13px] font-medium text-muted transition hover:text-fg"
                      >
                        Close
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                      No offer this round. Come back in {result.nextSpinHours} hours for another spin!
                    </p>
                    <Button
                      size="md"
                      variant="secondary"
                      className="mt-4 w-full rounded-pill"
                      onClick={() => setResult(null)}
                    >
                      Close
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </GameShell>
  );
}
