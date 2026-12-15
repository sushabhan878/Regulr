'use client';

import { useEffect, useRef, useState } from 'react';
import type { TemplateId, TemplateMeta } from '@/lib/site/templates';
import { cn } from '@/lib/utils';
import { UseTemplateButton } from './template-bar';

const PAGE_WIDTH = 1280;

/**
 * A whole website, drawn at desktop width and scaled down to fit its card.
 * Hovering scrolls slowly through the page, the way a visitor would.
 */
export function ScaledPreview({ children, height = 360 }: { children: React.ReactNode; height?: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  const [shift, setShift] = useState(0);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / PAGE_WIDTH));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const travel = () => {
    const full = (page.current?.scrollHeight ?? 0) * scale;
    setShift(Math.max(0, full - height));
  };

  return (
    <div ref={frame} className="relative overflow-hidden bg-white" style={{ height }}
      onMouseEnter={travel} onMouseLeave={() => setShift(0)} onFocus={travel} onBlur={() => setShift(0)}>
      <div
        ref={page}
        aria-hidden="true"
        inert
        className="pointer-events-none absolute left-0 top-0 origin-top-left"
        style={{
          width: PAGE_WIDTH,
          transform: `translateY(${-shift}px) scale(${scale})`,
          transition: shift ? `transform ${Math.min(14, 2 + shift / 160)}s cubic-bezier(.45,.05,.55,.95)` : 'transform 1.1s cubic-bezier(.2,.75,.2,1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function TemplateGallery({ templates, current, hasDesign }: {
  templates: { meta: TemplateMeta; preview: React.ReactNode }[];
  current: TemplateId | null;
  hasDesign: boolean;
}) {
  const [filter, setFilter] = useState<'all' | 'light' | 'dark'>('all');
  const shown = templates.filter((t) => filter === 'all' || t.meta.tone === filter);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-2">
        {(['all', 'light', 'dark'] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={cn('rounded-pill border px-4 py-1.5 text-sm font-medium capitalize transition',
              filter === f ? 'border-[#ff6224] bg-[#ff6224] text-[#1a0b02]' : 'border-white/15 bg-white/5 hover:border-white/40')}>
            {f === 'all' ? 'All templates' : f}
          </button>
        ))}
      </div>
      <ul className="grid gap-x-7 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
        {shown.map(({ meta, preview }, i) => (
          <li key={meta.id} className="tpl-card group" style={{ animationDelay: `${i * 70}ms` }}>
            <div className="overflow-hidden rounded-[18px] bg-white shadow-[0_1px_0_rgba(0,0,0,.04),0_24px_50px_-28px_rgba(0,0,0,.45)] ring-1 ring-white/10 transition duration-500 group-hover:-translate-y-1.5 group-hover:shadow-[0_40px_70px_-30px_rgba(0,0,0,.5)]">
              <div className="flex h-8 items-center gap-1.5 border-b border-black/5 bg-[#f4f4f6] px-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                {current === meta.id && <span className="ml-auto rounded-pill bg-[#ff6224] px-2 py-0.5 text-[11px] font-semibold text-[#1a0b02]">Your current design</span>}
              </div>
              <ScaledPreview>{preview}</ScaledPreview>
            </div>
            <div className="mt-4 flex items-start justify-between gap-4 px-1">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  {meta.name}
                  <span className="flex gap-1" aria-hidden="true">
                    {[meta.swatch.bg, meta.swatch.accent].map((c) => <span key={c} className="h-3.5 w-3.5 rounded-full ring-1 ring-white/25" style={{ background: c }} />)}
                  </span>
                </h2>
                <p className="mt-0.5 text-[13.5px] text-white/60">{meta.bestFor}</p>
              </div>
            </div>
            <p className="mt-2 px-1 text-[14px] leading-relaxed text-white/75">{meta.blurb}</p>
            <div className="mt-4 flex gap-2 px-1">
              <UseTemplateButton id={meta.id} name={meta.name} hasDesign={hasDesign} className="flex-1" />
              <a href={`/admin/website/preview/${meta.id}`} target="_blank" rel="noreferrer"
                className="inline-flex items-center rounded-control border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold hover:border-white/40">
                Preview
              </a>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
