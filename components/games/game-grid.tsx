'use client';

import dynamic from 'next/dynamic';
import { readBest } from './game-shell';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

/**
 * Every game is a separate chunk, loaded only when its tile is tapped. The
 * Games tab itself ships almost no JavaScript, which keeps the menu fast.
 */
const loading = () => (
  <div className="flex min-h-[50dvh] items-center justify-center text-muted">
    <Spinner />
  </div>
);

const GAMES: Record<
  string,
  {
    title: string;
    blurb: string;
    emoji: string;
    load: React.ComponentType<{ onClose: () => void }>;
  }
> = {
  spin: {
    title: 'Spin to Win',
    blurb: 'One free spin a day for a real discount',
    emoji: '🎯',
    load: dynamic(() => import('./spin-wheel'), { loading, ssr: false }),
  },
  memory: {
    title: 'Memory Match',
    blurb: 'Find all eight pairs',
    emoji: '🃏',
    load: dynamic(() => import('./memory-match'), { loading, ssr: false }),
  },
  '2048': {
    title: '2048',
    blurb: 'Merge the tiles',
    emoji: '🔢',
    load: dynamic(() => import('./game-2048'), { loading, ssr: false }),
  },
  tictactoe: {
    title: 'Tic-Tac-Toe',
    blurb: 'Beat the house, or draw',
    emoji: '⭕',
    load: dynamic(() => import('./tic-tac-toe'), { loading, ssr: false }),
  },
  snake: {
    title: 'Snake',
    blurb: 'Eat, grow, survive',
    emoji: '🐍',
    load: dynamic(() => import('./snake'), { loading, ssr: false }),
  },
  stack: {
    title: 'Burger Stack',
    blurb: 'Build the tallest burger',
    emoji: '🍔',
    load: dynamic(() => import('./burger-stack'), { loading, ssr: false }),
  },
  scramble: {
    title: 'Word Scramble',
    blurb: 'Unscramble the dishes',
    emoji: '🔤',
    load: dynamic(() => import('./word-scramble'), { loading, ssr: false }),
  },
};

export function GameGrid({
  enabled,
  spinEnabled,
}: {
  enabled: string[];
  spinEnabled: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);

  const [records, setRecords] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!open) setRecords(Object.fromEntries(Object.keys(GAMES).map(k => [k, readBest(k)])));
  }, [open]);

  const keys = [
    ...(spinEnabled ? ['spin'] : []),
    ...enabled.filter((k) => k !== 'spin' && k in GAMES),
  ];

  if (open && GAMES[open]) {
    const Game = GAMES[open].load;
    return <Game onClose={() => setOpen(null)} />;
  }

  if (keys.length === 0) {
    return (
      <p className="px-6 py-14 text-center text-[14px] text-muted">
        Games are switched off right now.
      </p>
    );
  }

  return (
    <div className="guest-enter px-4 py-6">
      <h1 className="text-2xl font-bold tracking-tight">Play while you wait</h1>
      <p className="mt-1 text-[13px] text-muted">
        Pick a game for a quick round. No sign-up needed.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {keys.map((key) => {
          const game = GAMES[key];
          const featured = key === 'spin';
          return (
            <button
              key={key}
              onClick={() => setOpen(key)}
              // cn() merges through tailwind-merge, so the featured card's
              // flex-row actually replaces flex-col instead of racing it.
              className={cn(
                'guest-game card tap relative flex flex-col items-start gap-3 p-4 text-left',
                featured && 'guest-feature col-span-2 flex-row items-center gap-3',
              )}
            >
              <span
                className={cn(
                  'flex shrink-0 items-center justify-center rounded-control bg-surface-2',
                  featured ? 'h-14 w-14 text-3xl' : 'h-11 w-11 text-2xl',
                )}
                aria-hidden="true"
              >
                {game.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-bold">{game.title}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted">
                  {game.blurb}
                </span>
                {!!records[key] && (
                  <span className="mt-2 block text-xs font-bold text-accent">
                    Best · {records[key]}{key === 'memory' ? ' moves' : ''}
                  </span>
                )}
                <span aria-hidden="true" className={featured ? 'hidden' : 'absolute right-4 top-5 text-muted'}>
                  <Icon name="chevron-right" size={16} />
                </span>
              </span>
              {featured && (
                <span className="flex items-center gap-1 rounded-pill bg-accent px-2.5 py-1.5 text-[12px] font-bold text-accent-fg">
                  <Icon name="gift" size={13} /> Play
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-5 text-center text-[12px] text-muted">
        Personal bests are saved on this device.
      </p>
    </div>
  );
}
