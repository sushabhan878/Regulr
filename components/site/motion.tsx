'use client';

import { useEffect, useRef } from 'react';

/**
 * The website's small amount of behaviour, in one place.
 *
 * - Anything marked `data-r` fades (and, on Lively, slides or unmasks) in as
 *   it scrolls into view. Content is only hidden once this script has run
 *   (`.rs-js` on the root), so the page is complete without JavaScript.
 * - The top bar turns solid once the page has scrolled.
 * - The phone menu opens and closes.
 * - On Lively, numbers count up the first time they are seen.
 *
 * It finds its page through the DOM rather than taking props, so the builder
 * (which adds and removes sections while it runs) needs nothing special: a
 * MutationObserver picks new sections up.
 */
export function SiteMotion({ editing = false }: { editing?: boolean }) {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = marker.current?.closest<HTMLElement>('.rs');
    if (!root) return;
    root.classList.add('rs-js');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lively = root.dataset.motion === 'lively';

    /* ------------------------------ reveal ------------------------------ */
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('rs-in');
        io.unobserve(entry.target);
        if (lively && !editing && !reduced) countUp(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

    const scan = () => root.querySelectorAll('[data-r]').forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      io.observe(el);
    });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });

    /* ------------------------------- nav ------------------------------- */
    const nav = root.querySelector<HTMLElement>('.rs-nav');
    const scroller: HTMLElement | Window = root.closest<HTMLElement>('[data-rs-scroll]') ?? window;
    const onScroll = () => {
      const y = scroller instanceof Window ? scroller.scrollY : scroller.scrollTop - root.offsetTop;
      nav?.classList.toggle('is-scrolled', y > 24);
    };
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });

    /* ---------------------------- phone menu ---------------------------- */
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element;
      if (target.closest('[data-rs-toggle]')) {
        const open = !nav?.classList.contains('is-open');
        nav?.classList.toggle('is-open', open);
        target.closest('[data-rs-toggle]')?.setAttribute('aria-expanded', String(open));
      } else if (target.closest('.rs-drawer a')) {
        nav?.classList.remove('is-open');
      }
    };
    root.addEventListener('click', onClick);

    return () => {
      io.disconnect();
      mo.disconnect();
      scroller.removeEventListener('scroll', onScroll);
      root.removeEventListener('click', onClick);
    };
  }, [editing]);

  return <span ref={marker} hidden />;
}

/** "4.8" -> counts 0.0 to 4.8; "120+" -> 0 to 120 then "+". Text is restored exactly. */
function countUp(scope: Element) {
  scope.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    // Change only the text node: replacing textContent would throw away the
    // styled element inside (and the node React rendered).
    const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
    if (!text) return;
    const original = text.nodeValue ?? '';
    const match = /^(\D*)(\d+(?:\.\d+)?)(.*)$/.exec(original);
    if (!match) return;
    const [, before, number, after] = match;
    const target = Number(number);
    const decimals = number.includes('.') ? number.split('.')[1].length : 0;
    const start = performance.now();
    const duration = 1400;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      text.nodeValue = t < 1 ? `${before}${(target * eased).toFixed(decimals)}${after}` : original;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
