'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { PREVIEW_APPLIED } from '@/lib/appearance-preview';
import { cn } from '@/lib/utils';

/**
 * A live, tappable guest app inside a modern phone frame.
 *
 * The page inside is the real guest app in an iframe, laid out at a real
 * phone's viewport (402 × 874 CSS px, a current 6.3" phone) and then scaled
 * down as a whole to fit the space it is given. Scaling the frame rather than
 * shrinking the iframe keeps the guest layout exactly what a guest sees, and
 * a CSS transform keeps taps landing where they look like they land.
 */

const SCREEN_W = 402;
const SCREEN_H = 874;
const BEZEL = 12;
const STATUS_H = 54; // status bar, with the camera island inside it
const DEVICE_W = SCREEN_W + BEZEL * 2;
const DEVICE_H = SCREEN_H + BEZEL * 2;

export function PhonePreview({
  src,
  title,
  reloadKey = 0,
  className,
}: {
  src: string;
  title: string;
  /** Change it to reload the page inside, e.g. after a save. */
  reloadKey?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [scale, setScale] = useState(0.7);
  const [loading, setLoading] = useState(true);
  const [manualKey, setManualKey] = useState(0);
  const [clock, setClock] = useState('9:41');
  // The status bar takes the page's own background, as it does on a phone.
  const [bar, setBar] = useState({ bg: '#ffffff', fg: '#000000' });

  // Fit the whole device into the box, never enlarging past life size.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const s = Math.min(1, el.clientWidth / DEVICE_W, el.clientHeight / DEVICE_H);
      if (s > 0) setScale(s);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A real clock in the status bar, to the minute.
  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/, ''),
      );
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);

  const markLoaded = useCallback(() => {
    setLoading(false);
    setBar(readPageColours(frame.current) ?? { bg: '#ffffff', fg: '#000000' });
  }, []);

  // The page inside reports its new background after the Appearance screen
  // restyles it, which works across origins where reading it cannot.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== PREVIEW_APPLIED) return;
      const next = typeof e.data.background === 'string' ? barFor(e.data.background) : null;
      if (next) setBar(next);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    setLoading(true);
    // The server-rendered iframe can finish loading before React hydrates and
    // attaches onLoad, which left the spinner up over a page that was ready.
    // Same origin, that is visible here; across origins the document is
    // hidden, so a time limit makes sure the spinner never outstays its use.
    const f = frame.current;
    try {
      if (
        f?.contentDocument?.readyState === 'complete' &&
        f.contentWindow?.location.href !== 'about:blank'
      ) {
        markLoaded();
        return;
      }
    } catch {
      /* cross-origin: onLoad or the time limit below covers it */
    }
    const id = setTimeout(() => setLoading(false), 8000);
    return () => clearTimeout(id);
  }, [reloadKey, manualKey, markLoaded]);

  return (
    <div className={cn('flex h-full flex-col', className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-bold uppercase tracking-wide text-muted">
            Live preview
          </p>
          <p className="truncate text-[13px] text-muted">
            The real guest app. Tap around: it works.
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            onClick={() => setManualKey((k) => k + 1)}
            aria-label="Reload preview"
            title="Reload preview"
            className="flex h-9 w-9 items-center justify-center rounded-control border border-border bg-surface text-muted hover:text-fg"
          >
            <Icon name="refresh" size={15} />
          </button>
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            aria-label="Open the guest app in a new tab"
            title="Open in a new tab"
            className="flex h-9 w-9 items-center justify-center rounded-control border border-border bg-surface text-muted hover:text-fg"
          >
            <Icon name="external-link" size={15} />
          </a>
        </div>
      </div>

      {/* The box the device is fitted into. */}
      <div ref={box} className="relative min-h-0 flex-1">
        <div
          className="absolute left-1/2 top-0 origin-top"
          style={{
            width: DEVICE_W,
            height: DEVICE_H,
            transform: `translateX(-50%) scale(${scale})`,
          }}
        >
          {/* Side buttons */}
          <span aria-hidden="true" className="absolute -left-[3px] top-[150px] h-8 w-[3px] rounded-l bg-[#3a3a3e]" />
          <span aria-hidden="true" className="absolute -left-[3px] top-[205px] h-14 w-[3px] rounded-l bg-[#3a3a3e]" />
          <span aria-hidden="true" className="absolute -left-[3px] top-[275px] h-14 w-[3px] rounded-l bg-[#3a3a3e]" />
          <span aria-hidden="true" className="absolute -right-[3px] top-[230px] h-20 w-[3px] rounded-r bg-[#3a3a3e]" />

          {/* Body: a thin metal band around a black bezel */}
          <div
            className="absolute inset-0 rounded-[64px] p-[3px] shadow-[0_30px_60px_-20px_rgba(15,23,42,0.45)]"
            style={{
              background: 'linear-gradient(145deg,#d4d4d8 0%,#71717a 30%,#3f3f46 55%,#a1a1aa 100%)',
            }}
          >
            <div
              className="h-full w-full rounded-[61px] bg-black"
              style={{ padding: BEZEL - 3 }}
            >
              {/* Screen */}
              <div
                className="relative overflow-hidden rounded-[52px] bg-white"
                style={{ width: SCREEN_W, height: SCREEN_H }}
              >
                {/* Status bar */}
                <div
                  className="relative z-10 flex items-center justify-between px-9 text-[17px] font-semibold transition-colors"
                  style={{ height: STATUS_H, background: bar.bg, color: bar.fg }}
                >
                  <span className="w-[54px] text-center tabular-nums">{clock}</span>
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    <SignalIcon />
                    <WifiIcon />
                    <BatteryIcon />
                  </span>
                  {/* Camera island */}
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-[11px] h-[35px] w-[124px] -translate-x-1/2 rounded-full bg-black"
                  />
                </div>

                <iframe
                  key={`${reloadKey}-${manualKey}`}
                  ref={frame}
                  src={src}
                  title={title}
                  onLoad={markLoaded}
                  className="block border-0 bg-white"
                  style={{ width: SCREEN_W, height: SCREEN_H - STATUS_H }}
                />

                {loading && (
                  <div
                    className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-white/70"
                    style={{ top: STATUS_H }}
                  >
                    <span className="h-7 w-7 animate-spin rounded-full border-[3px] border-black/15 border-t-black/60" />
                  </div>
                )}

                {/* Home indicator, over the page like the real thing */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2 left-1/2 z-10 h-[5px] w-[140px] -translate-x-1/2 rounded-full bg-black/80"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The background of the page inside, and a status-bar text colour that reads
 * on it. Only possible when the guest app is on the same origin as the
 * dashboard; across origins the browser hides the document and this returns
 * null, which leaves the bar white.
 */
function readPageColours(
  el: HTMLIFrameElement | null,
): { bg: string; fg: string } | null {
  try {
    const doc = el?.contentDocument;
    if (!doc?.body) return null;
    return barFor(getComputedStyle(doc.body).backgroundColor);
  } catch {
    return null;
  }
}

/** A computed background colour, and a status-bar text colour that reads on it. */
function barFor(bg: string): { bg: string; fg: string } | null {
  const m = bg.match(/\d+(\.\d+)?/g);
  if (!m || m.length < 3 || (m.length > 3 && Number(m[3]) === 0)) return null;
  const [r, g, b] = m.slice(0, 3).map(Number);
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
  return { bg, fg: light ? '#000000' : '#ffffff' };
}

function SignalIcon() {
  return (
    <svg width="19" height="12" viewBox="0 0 19 12" fill="currentColor">
      <rect x="0" y="8" width="3.2" height="4" rx="1" />
      <rect x="5" y="5.5" width="3.2" height="6.5" rx="1" />
      <rect x="10" y="3" width="3.2" height="9" rx="1" />
      <rect x="15" y="0" width="3.2" height="12" rx="1" />
    </svg>
  );
}

function WifiIcon() {
  return (
    <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
      <path d="M8.5 2.4c2.4 0 4.6.9 6.3 2.5l1.2-1.3A10.6 10.6 0 0 0 8.5.6 10.6 10.6 0 0 0 1 3.6l1.2 1.3a8.8 8.8 0 0 1 6.3-2.5Z" />
      <path d="M8.5 6c1.4 0 2.6.5 3.6 1.4l1.2-1.3A7 7 0 0 0 8.5 4.2a7 7 0 0 0-4.8 1.9l1.2 1.3c1-.9 2.2-1.4 3.6-1.4Z" />
      <path d="M8.5 9.6 10.6 7.4a3 3 0 0 0-4.2 0Z" transform="translate(0 1.6)" />
    </svg>
  );
}

function BatteryIcon() {
  return (
    <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
      <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" stroke="currentColor" opacity="0.4" />
      <rect x="2" y="2" width="18" height="9" rx="2" fill="currentColor" />
      <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="currentColor" opacity="0.45" />
    </svg>
  );
}
