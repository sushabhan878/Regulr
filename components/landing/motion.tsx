'use client';

import { useEffect, useRef } from 'react';

/**
 * The landing page's behaviour, in one place.
 *
 * - Anything marked `data-r` rises in as it scrolls into view. It is hidden
 *   only once this has run (`.lp-js` on the root), so the page is complete
 *   without JavaScript.
 * - The top bar gets its glass background once the page has scrolled.
 * - Cards get a light that follows the pointer (`--mx` / `--my`).
 * - The hero stage tilts a little towards the pointer (`--px` / `--py`).
 * - Numbers marked `data-count` count up the first time they are seen.
 * - Looping animations pause while their block is off screen.
 */
export function LandingMotion() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = marker.current?.closest<HTMLElement>('.lp');
    if (!root) return;
    root.classList.add('lp-js');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ------------------------------ reveal ------------------------------ */
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
          if (!reduced) entry.target.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    root.querySelectorAll('[data-r]').forEach((el) => io.observe(el));

    /* ---------------------- rest what is off screen --------------------- */
    // Looping animations (the marquee, the wheel, the pricing card's edge)
    // only run while their block is near the viewport.
    const resting = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) entry.target.classList.toggle('is-off', !entry.isIntersecting);
      },
      { rootMargin: '120px 0px' },
    );
    root.querySelectorAll('.lp-hero, .lp-band, .lp-card, .lp-ring').forEach((el) => resting.observe(el));

    /* -------------------------------- nav ------------------------------- */
    const nav = root.querySelector<HTMLElement>('.lp-nav');
    const onScroll = () => nav?.classList.toggle('is-scrolled', window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ------------------------- pointer-led light ------------------------ */
    const stage = root.querySelector<HTMLElement>('.lp-stage-in');
    const hero = root.querySelector<HTMLElement>('.lp-hero');
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const card = (e.target as Element).closest<HTMLElement>('.lp-card');
        if (card) {
          const box = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${e.clientX - box.left}px`);
          card.style.setProperty('--my', `${e.clientY - box.top}px`);
        }
        if (stage && hero && !reduced) {
          const box = hero.getBoundingClientRect();
          if (box.bottom > 0) {
            stage.style.setProperty('--px', ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
            stage.style.setProperty('--py', ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
          }
        }
      });
    };
    root.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      io.disconnect();
      resting.disconnect();
      window.removeEventListener('scroll', onScroll);
      root.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <span ref={marker} hidden />;
}

/** Counts an element's number up from zero, easing out. */
function countUp(el: HTMLElement) {
  const target = Number(el.dataset.count);
  if (!Number.isFinite(target) || target <= 0) return;
  const started = performance.now();
  const duration = 1100;
  const tick = (now: number) => {
    const t = Math.min(1, (now - started) / duration);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(tick);
  };
  el.textContent = '0';
  requestAnimationFrame(tick);
}
