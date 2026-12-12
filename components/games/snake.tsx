'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { GameShell, ScorePill, readBest, writeBest } from './game-shell';

const COLS = 15;
const ROWS = 19;
const TICK_START = 190;

type Point = { x: number; y: number };
type Dir = 'up' | 'down' | 'left' | 'right';

const DELTA: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITE: Record<Dir, Dir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

/**
 * The free cell `roll` (0..1) of the way through the board.
 *
 * The roll is drawn by the caller and travels in the action, so the reducer
 * stays pure - see the note on the reducer below. It also replaces rejection
 * sampling: the old version re-rolled until it missed the snake, which has no
 * upper bound on iterations and never returns at all once the snake fills the
 * board.
 */
const foodAt = (snake: Point[], roll: number): Point => {
  const taken = new Set(snake.map((s) => `${s.x},${s.y}`));
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return snake[0];
  return free[Math.min(free.length - 1, Math.floor(roll * free.length))];
};

/*
 * One reducer holds the whole game.
 *
 * This was six useStates, and the tick advanced them by calling setDead,
 * setScore, setFood and setBest from inside the setSnake updater. React calls
 * an updater twice in development under StrictMode to surface exactly that:
 * each pass re-ran those nested setState calls, so `setScore((s) => s + 1)`
 * was enqueued twice and one cookie scored two points. The board was right and
 * the number above it was not.
 *
 * A reducer fixes it by construction: a tick is one pure transition over one
 * object, so running it twice lands on the same state. Anything random
 * (the next cookie) is rolled by the caller and passed in, and the only side
 * effect left - saving the best score - lives in an effect where effects go.
 */
type State = {
  snake: Point[];
  food: Point;
  dir: Dir;
  /** The turn taken since the last tick; at most one, applied next tick. */
  queued: Dir | null;
  score: number;
  running: boolean;
  dead: boolean;
};

const initial = (): State => ({
  snake: [
    { x: 7, y: 12 },
    { x: 7, y: 13 },
  ],
  food: { x: 7, y: 5 },
  dir: 'up',
  queued: null,
  score: 0,
  running: false,
  dead: false,
});

type Action =
  | { type: 'tick'; roll: number }
  | { type: 'turn'; dir: Dir }
  | { type: 'start' }
  | { type: 'restart' };

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'restart':
      return initial();

    case 'start':
      return state.dead || state.running ? state : { ...state, running: true };

    case 'turn': {
      // Measured against the direction last travelled, not the queued one:
      // a queued turn is replaced rather than followed, so turning left then
      // right while heading up is two legal 90 degree turns, not a reversal.
      if (OPPOSITE[action.dir] === state.dir) return state;
      return { ...state, queued: action.dir, running: !state.dead };
    }

    case 'tick': {
      if (!state.running || state.dead) return state;

      const heading = state.queued ?? state.dir;
      const d = DELTA[heading];
      const head = { x: state.snake[0].x + d.x, y: state.snake[0].y + d.y };
      const settled = { ...state, dir: heading, queued: null };

      const hitWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
      const hitSelf = state.snake.some(
        (s, i) => i > 0 && s.x === head.x && s.y === head.y,
      );
      if (hitWall || hitSelf) return { ...settled, dead: true };

      const ate = head.x === state.food.x && head.y === state.food.y;
      const grown = [head, ...state.snake];
      const snake = ate ? grown : grown.slice(0, -1);

      return {
        ...settled,
        snake,
        score: ate ? state.score + 1 : state.score,
        food: ate ? foodAt(snake, action.roll) : state.food,
      };
    }
  }
}

export default function Snake({ onClose }: { onClose: () => void }) {
  const [game, dispatch] = useReducer(reduce, undefined, initial);
  const [best, setBest] = useState(0);
  const touch = useRef<Point | null>(null);

  const { snake, food, dir, score, running, dead } = game;

  useEffect(() => setBest(readBest('snake')), []);

  // writeBest takes the larger of the two, so a second pass changes nothing.
  useEffect(() => {
    if (dead) setBest(writeBest('snake', score));
  }, [dead, score]);

  const turn = useCallback((next: Dir) => dispatch({ type: 'turn', dir: next }), []);
  const restart = useCallback(() => dispatch({ type: 'restart' }), []);

  /* game loop */
  useEffect(() => {
    if (!running || dead) return;
    const speed = Math.max(80, TICK_START - score * 4);
    const id = setInterval(() => dispatch({ type: 'tick', roll: Math.random() }), speed);
    return () => clearInterval(id);
  }, [running, dead, score]);

  /* keyboard */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Dir> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      const next = map[e.key];
      if (next) {
        e.preventDefault();
        turn(next);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn]);

  return (
    <GameShell
      title="Snake"
      onClose={onClose}
      onRestart={restart}
      status={
        <>
          <ScorePill label="Score" value={score} />
          <ScorePill label="Best" value={best} />
        </>
      }
      footer="Swipe or use the arrows. Do not bite yourself."
    >
      <div
        className="relative w-full max-w-[315px] touch-none select-none overflow-hidden rounded-card border border-border bg-surface-2"
        style={{ aspectRatio: `${COLS} / ${ROWS}` }}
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
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) {
            dispatch({ type: 'start' });
            return;
          }
          turn(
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
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            gridTemplateRows: `repeat(${ROWS}, 1fr)`,
          }}
        >
          {snake.map((s, i) => (
            <span
              key={`${s.x}-${s.y}-${i}`}
              className={`rounded-[3px] ${i === 0 ? 'bg-accent' : 'bg-accent/60'}`}
              style={{ gridColumn: s.x + 1, gridRow: s.y + 1 }}
            />
          ))}
          <span
            className="flex items-center justify-center text-[11px]"
            style={{ gridColumn: food.x + 1, gridRow: food.y + 1 }}
          >
            🍪
          </span>
        </div>

        {(!running || dead) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-bg/80 backdrop-blur-sm">
            <p className="text-[15px] font-bold">
              {dead ? `Game over — ${score}` : 'Tap to start'}
            </p>
            <button
              onClick={() => (dead ? restart() : dispatch({ type: 'start' }))}
              className="btn-primary px-5 py-2.5 text-sm"
            >
              {dead ? 'Play again' : 'Start'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 grid w-[200px] grid-cols-3 gap-1.5">
        <span />
        <Pad dir="up" onPress={turn} active={dir === 'up'} />
        <span />
        <Pad dir="left" onPress={turn} active={dir === 'left'} />
        <Pad dir="down" onPress={turn} active={dir === 'down'} />
        <Pad dir="right" onPress={turn} active={dir === 'right'} />
      </div>
    </GameShell>
  );
}

function Pad({
  dir,
  onPress,
  active,
}: {
  dir: Dir;
  onPress: (d: Dir) => void;
  active: boolean;
}) {
  const rotate = { right: 0, down: 90, left: 180, up: -90 }[dir];
  return (
    <button
      onClick={() => onPress(dir)}
      aria-label={dir}
      className={`tap flex h-11 items-center justify-center rounded-control ${
        active ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-fg'
      }`}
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
