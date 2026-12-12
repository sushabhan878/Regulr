'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { MenuItem } from '@/db/schema';
import type { MenuCategory } from '@/lib/data/menu';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { EmptyState } from '@/components/ui/empty';
import { ItemCard } from './item-card';
import { ItemSheet } from './item-sheet';

type Diet = 'all' | 'veg' | 'nonveg';

export function MenuBrowser({
  categories,
  currency,
}: {
  categories: MenuCategory[];
  currency: string;
}) {
  const [query, setQuery] = useState('');
  const [diet, setDiet] = useState<Diet>('all');
  const [activeCat, setActiveCat] = useState(categories[0]?.id ?? '');
  const [open, setOpen] = useState<MenuItem | null>(null);

  const chipsRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const searching = query.trim().length > 0;

  /* --------------------------- filtered data ---------------------------- */

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .map((c) => ({
        ...c,
        items: c.items.filter((i) => {
          if (diet === 'veg' && !i.isVeg) return false;
          if (diet === 'nonveg' && i.isVeg) return false;
          if (!q) return true;
          return (
            i.name.toLowerCase().includes(q) ||
            (i.description ?? '').toLowerCase().includes(q) ||
            i.tags.some((t) => t.toLowerCase().includes(q))
          );
        }),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, query, diet]);

  const totalShown = visible.reduce((s, c) => s + c.items.length, 0);

  /* ------------------------- chip <-> section sync ----------------------- */

  useEffect(() => {
    if (searching) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top?.target instanceof HTMLElement && top.target.dataset.cat) {
          setActiveCat(top.target.dataset.cat);
        }
      },
      { rootMargin: '-140px 0px -65% 0px', threshold: 0 },
    );
    Object.values(sectionRefs.current).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [visible, searching]);

  // Keep the active chip in view.
  useEffect(() => {
    const chip = chipsRef.current?.querySelector<HTMLElement>(
      `[data-chip="${activeCat}"]`,
    );
    chip?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeCat]);

  const jumpTo = (id: string) => {
    setActiveCat(id);
    const el = sectionRefs.current[id];
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 118;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };

  /* -------------------------------- render ------------------------------- */

  return (
    <>
      {/* Search + diet filter */}
      <div className="sticky top-0 z-20 border-b border-border bg-bg/95 backdrop-blur">
        <div className="flex items-center gap-2 px-4 pt-3">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Icon name="search" size={17} />
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the menu"
              aria-label="Search the menu"
              className="field py-2.5 pl-10 pr-9"
            />
            {searching && (
              <button
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-pill text-muted"
              >
                <Icon name="x" size={16} />
              </button>
            )}
          </div>
          <DietToggle value={diet} onChange={setDiet} />
        </div>

        {!searching && (
          <div
            ref={chipsRef}
            role="tablist"
            aria-label="Menu categories"
            className="hide-scrollbar flex items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-3"
          >
            {categories.map((c) => (
              <button
                key={c.id}
                data-chip={c.id}
                role="tab"
                aria-selected={activeCat === c.id}
                onClick={() => jumpTo(c.id)}
                className={cn('chip tap', activeCat === c.id && 'chip-active')}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Sections */}
      {totalShown === 0 ? (
        <EmptyState
          icon="search"
          title="Nothing matches that"
          body={
            searching
              ? `No dish matches "${query.trim()}". Try a shorter word.`
              : 'No items in this filter yet.'
          }
        />
      ) : (
        <div className="pb-6">
          {searching && (
            <p className="px-4 pt-3 text-[13px] text-muted">
              {totalShown} result{totalShown === 1 ? '' : 's'}
            </p>
          )}
          {visible.map((c) => (
            <section
              key={c.id}
              data-cat={c.id}
              ref={(el) => {
                sectionRefs.current[c.id] = el;
              }}
              aria-labelledby={`cat-${c.id}`}
              className="scroll-mt-32"
            >
              <h2
                id={`cat-${c.id}`}
                className="bg-surface-2 px-4 py-2 text-[12px] font-bold uppercase tracking-[0.08em] text-muted"
              >
                {c.name}
                <span className="ml-1.5 font-medium normal-case tracking-normal opacity-70">
                  ({c.items.length})
                </span>
              </h2>
              {c.items.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  currency={currency}
                  onOpen={() => setOpen(item)}
                />
              ))}
            </section>
          ))}
        </div>
      )}

      <ItemSheet item={open} currency={currency} onClose={() => setOpen(null)} />
    </>
  );
}

function DietToggle({
  value,
  onChange,
}: {
  value: Diet;
  onChange: (v: Diet) => void;
}) {
  const next: Record<Diet, Diet> = { all: 'veg', veg: 'nonveg', nonveg: 'all' };
  const label: Record<Diet, string> = {
    all: 'All',
    veg: 'Veg',
    nonveg: 'Non-veg',
  };
  const colour: Record<Diet, string> = {
    all: 'border-border text-muted',
    veg: 'border-success text-success',
    nonveg: 'border-danger text-danger',
  };
  return (
    <button
      onClick={() => onChange(next[value])}
      aria-label={`Diet filter: ${label[value]}. Tap to change.`}
      className={cn(
        'tap flex h-[46px] shrink-0 items-center gap-1.5 rounded-control border bg-surface px-3 text-[13px] font-semibold',
        colour[value],
      )}
    >
      <Icon name="leaf" size={15} />
      {label[value]}
    </button>
  );
}
