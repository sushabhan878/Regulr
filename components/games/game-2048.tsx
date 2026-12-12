'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell, ScorePill, readBest, writeBest } from './game-shell';

type Grid = number[][];
const SIZE = 4;

const empty = (): Grid =>
  Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 0));

/**
 * Drop a tile on the free cell `roll` (0..1) of the way through the board,
 * a 4 if `four` is past 0.9 and a 2 otherwise.
 *
 * Both rolls are drawn by the caller rather than here so that this stays a
 * pure function of its arguments - see the note on `push` below.
 */
function addTile(grid: Grid, roll: number, four: number): Grid {
  const free: [number, number][] = [];
  grid.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v === 0) free.push([r, c]);
    }),
  );
  if (!free.length) return grid;
  const [r, c] = free[Math.min(free.length - 1, Math.floor(roll * free.length))];
  const next = grid.map((row) => [...row]);
  next[r][c] = four < 0.9 ? 2 : 4;
  return next;
}

const sprinkle = (grid: Grid): Grid => addTile(grid, Math.random(), Math.random());
const start = (): Grid => sprinkle(sprinkle(empty()));

/** Collapse one row to the left, returning the row and the points scored. */
function collapse(row: number[]): { row: number[]; gained: number } {
  const tiles = row.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) {
      out.push(tiles[i] * 2);
      gained += tiles[i] * 2;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < SIZE) out.push(0);
  return { row: out, gained };
}

const rotate = (grid: Grid): Grid =>
  grid[0].map((_, c) => grid.map((row) => row[c]).reverse());

const rotateTimes = (grid: Grid, n: number): Grid => {
  let g = grid;
  for (let i = 0; i < n; i++) g = rotate(g);
  return g;
};

type Dir = 'left' | 'up' | 'right' | 'down';
const TURNS: Record<Dir, number> = { left: 0, up: 3, right: 2, down: 1 };

function move(grid: Grid, dir: Dir): { grid: Grid; gained: number; moved: boolean } {
  const turns = TURNS[dir];
  let g = rotateTimes(grid, turns);
  let gained = 0;
  g = g.map((row) => {
    const res = collapse(row);
    gained += res.gained;
    return res.row;
  });
  g = rotateTimes(g, (4 - turns) % 4);
  const moved = JSON.stringify(g) !== JSON.stringify(grid);
  return { grid: g, gained, moved };
}

const canMove = (grid: Grid) =>
  (['left', 'right', 'up', 'down'] as Dir[]).some((d) => move(grid, d).moved);

const TILE_STYLE: Record<number, string> = {
  0: 'bg-surface-2',
  2: 'bg-accent/10 text-fg',
  4: 'bg-accent/20 text-fg',
  8: 'bg-accent/35 text-fg',
  16: 'bg-accent/50 text-accent-fg',
  32: 'bg-accent/65 text-accent-fg',
  64: 'bg-accent/80 text-accent-fg',
};

/** The board and the score move together, so they are one piece of state. */
type Board = { grid: Grid; score: number };

export default function Game2048({ onClose }: { onClose: () => void }) {
  const [board, setBoard] = useState<Board>(() => ({ grid: start(), score: 0 }));
  const [best, setBest] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const { grid, score } = board;

  useEffect(() => setBest(readBest('2048')), []);

  // writeBest takes the larger of the two, so a second pass changes nothing.
  useEffect(() => {
    if (score > 0) setBest(writeBest('2048', score));
  }, [score]);

  /*
   * One move is one pure transition.
   *
   * The grid and the score used to be separate state, and this updater called
   * setScore - which called setBest, which wrote localStorage - from inside
   * setGrid. React calls an updater twice in development under StrictMode to
   * surface exactly that: the nested setScore was enqueued on both passes, so
   * merging two 2s scored 8 instead of 4. Keeping them in one object makes the
   * score arithmetic part of the same pure step, and the two rolls the new
   * tile needs are drawn out here so the updater does not reach for randomness
   * of its own.
   */
  const push = useCallback((dir: Dir) => {
    const roll = Math.random();
    const four = Math.random();
    setBoard((cur) => {
      const res = move(cur.grid, dir);
      if (!res.moved) return cur;
      return { grid: addTile(res.grid, roll, four), score: cur.score + res.gained };
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Dir> = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        push(dir);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [push]);

  const restart = () => setBoard({ grid: start(), score: 0 });

  const over = !canMove(grid);
  const won = grid.some((row) => row.some((v) => v >= 2048));

  return (
    <GameShell
      title="2048"
      onClose={onClose}
      onRestart={restart}
      status={
        <>
          <ScorePill label="Score" value={score} />
          <ScorePill label="Best" value={best} />
        </>
      }
      footer="Swipe to merge tiles. Reach 2048."
    >
      <div
        className="grid w-full max-w-[340px] touch-none select-none grid-cols-4 gap-2 rounded-card bg-border/40 p-2"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touch.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touch.current.x;
          const dy = t.clientY - touch.current.y;
          touch.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          push(
            Math.abs(dx) > Math.abs(dy)
              ? dx > 0
                ? 'right'
                : 'left'
              : dy > 0
                ? 'down'
                : 'up',
          );
        }}
      >
        {grid.flat().map((v, i) => (
          <div
            key={i}
            className={`flex aspect-square items-center justify-center rounded-control font-bold tabular-nums ${
              TILE_STYLE[v] ?? 'bg-accent text-accent-fg'
            } ${v > 999 ? 'text-base' : v > 99 ? 'text-lg' : 'text-xl'}`}
          >
            {v || ''}
          </div>
        ))}
      </div>

      <div className="mt-4 grid w-[200px] grid-cols-3 gap-1.5">
        <span />
        <ArrowBtn onClick={() => push('up')} label="Up" rotate={-90} />
        <span />
        <ArrowBtn onClick={() => push('left')} label="Left" rotate={180} />
        <ArrowBtn onClick={() => push('down')} label="Down" rotate={90} />
        <ArrowBtn onClick={() => push('right')} label="Right" rotate={0} />
      </div>

      {(over || won) && (
        <p
          className={`mt-4 animate-pop text-center text-[15px] font-bold ${
            won ? 'text-success' : 'text-danger'
          }`}
        >
          {won ? 'You reached 2048!' : 'No moves left'} — score {score}
        </p>
      )}
    </GameShell>
  );
}

function ArrowBtn({
  onClick,
  label,
  rotate,
}: {
  onClick: () => void;
  label: string;
  rotate: number;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="tap flex h-11 items-center justify-center rounded-control bg-surface-2 text-fg"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ transform: `rotate(${rotate}deg)` }}
        aria-hidden="true"
      >
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
      </svg>
    </button>
  );
}
