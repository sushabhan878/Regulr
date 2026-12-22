'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { GameShell, ScorePill, readBest, writeBest } from './game-shell';

/**
 * Word Scramble: 60 seconds to unscramble as many food words as possible.
 * Tap letters (or type them) to spell the word; tap a placed letter to take it
 * back. A hint shows the dish's emoji and the next letter, at a cost.
 */

const ROUND_SECONDS = 60;
const HINT_COST = 3;
const MAX_SKIPS = 3;

const WORDS: { word: string; emoji: string }[] = [
  { word: 'BIRYANI', emoji: '🍛' },
  { word: 'SAMOSA', emoji: '🥟' },
  { word: 'PANEER', emoji: '🧀' },
  { word: 'MANGO', emoji: '🥭' },
  { word: 'NOODLES', emoji: '🍜' },
  { word: 'PIZZA', emoji: '🍕' },
  { word: 'BURGER', emoji: '🍔' },
  { word: 'PASTA', emoji: '🍝' },
  { word: 'LASSI', emoji: '🥛' },
  { word: 'KULFI', emoji: '🍨' },
  { word: 'NAAN', emoji: '🫓' },
  { word: 'CURRY', emoji: '🍛' },
  { word: 'SUSHI', emoji: '🍣' },
  { word: 'TACO', emoji: '🌮' },
  { word: 'WAFFLE', emoji: '🧇' },
  { word: 'PANCAKE', emoji: '🥞' },
  { word: 'COFFEE', emoji: '☕' },
  { word: 'CHAI', emoji: '🍵' },
  { word: 'LEMON', emoji: '🍋' },
  { word: 'GARLIC', emoji: '🧄' },
  { word: 'ONION', emoji: '🧅' },
  { word: 'CARROT', emoji: '🥕' },
  { word: 'TOMATO', emoji: '🍅' },
  { word: 'POTATO', emoji: '🥔' },
  { word: 'BUTTER', emoji: '🧈' },
  { word: 'HONEY', emoji: '🍯' },
  { word: 'CHEESE', emoji: '🧀' },
  { word: 'BREAD', emoji: '🍞' },
  { word: 'COOKIE', emoji: '🍪' },
  { word: 'DONUT', emoji: '🍩' },
  { word: 'PRETZEL', emoji: '🥨' },
  { word: 'POPCORN', emoji: '🍿' },
  { word: 'AVOCADO', emoji: '🥑' },
  { word: 'CUPCAKE', emoji: '🧁' },
  { word: 'PEPPER', emoji: '🌶️' },
  { word: 'COCONUT', emoji: '🥥' },
  { word: 'CHERRY', emoji: '🍒' },
  { word: 'BANANA', emoji: '🍌' },
  { word: 'GRAPES', emoji: '🍇' },
  { word: 'SALAD', emoji: '🥗' },
  { word: 'KEBAB', emoji: '🍢' },
  { word: 'DUMPLING', emoji: '🥟' },
  { word: 'WATERMELON', emoji: '🍉' },
  { word: 'CHOCOLATE', emoji: '🍫' },
];

type Tile = { id: number; ch: string };
type Phase = 'ready' | 'playing' | 'over';

function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Letter tiles in a random order that is never the answer itself. */
function scramble(word: string): Tile[] {
  const tiles = word.split('').map((ch, id) => ({ id, ch }));
  for (let tries = 0; tries < 20; tries++) {
    const s = shuffled(tiles);
    if (s.map((t) => t.ch).join('') !== word) return s;
  }
  return [...tiles].reverse();
}

export default function WordScramble({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>('ready');
  const [deck, setDeck] = useState(() => shuffled(WORDS));
  const [index, setIndex] = useState(0);
  const [pool, setPool] = useState<Tile[]>([]);
  const [answer, setAnswer] = useState<Tile[]>([]);
  const streak = useRef(0);
  const [score, setScore] = useState(0);
  const [solved, setSolved] = useState(0);
  const [skips, setSkips] = useState(MAX_SKIPS);
  const [hinted, setHinted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState<'right' | 'wrong' | null>(null);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);

  const deadline = useRef(0);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = deck[index % deck.length];

  useEffect(() => setBest(readBest('scramble')), []);

  const loadWord = useCallback((i: number, d = deck) => {
    const w = d[i % d.length];
    setPool(scramble(w.word));
    setAnswer([]);
    setHinted(false);
  }, [deck]);

  const start = useCallback(() => {
    // A pending "right!" would otherwise advance the fresh round by a word.
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    const d = shuffled(WORDS);
    setDeck(d);
    setIndex(0);
    loadWord(0, d);
    streak.current = 0;
    setScore(0);
    setSolved(0);
    setSkips(MAX_SKIPS);
    setFeedback(null);
    setNewBest(false);
    setTimeLeft(ROUND_SECONDS);
    deadline.current = Date.now() + ROUND_SECONDS * 1000;
    setPhase('playing');
  }, [loadWord]);

  /* ------------------------------- timer -------------------------------- */

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0) setPhase('over');
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'over') return;
    setNewBest(score > readBest('scramble'));
    setBest(writeBest('scramble', score));
  }, [phase, score]);

  useEffect(
    () => () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    },
    [],
  );

  /* ------------------------------ letters ------------------------------- */

  const next = useCallback(() => {
    const i = index + 1;
    setIndex(i);
    loadWord(i);
  }, [index, loadWord]);

  // Check once every letter is placed.
  useEffect(() => {
    if (phase !== 'playing' || !current) return;
    if (answer.length !== current.word.length) return;
    const guess = answer.map((t) => t.ch).join('');
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    if (guess === current.word) {
      setFeedback('right');
      streak.current += 1;
      const bonus = streak.current > 1 ? 5 : 0;
      setScore((s) => s + 10 + current.word.length + bonus);
      setSolved((n) => n + 1);
      feedbackTimer.current = setTimeout(() => {
        setFeedback(null);
        next();
      }, 450);
    } else {
      streak.current = 0;
      setFeedback('wrong');
      feedbackTimer.current = setTimeout(() => {
        setFeedback(null);
        // Hand the letters back, keeping any the hint locked in place.
        setPool((p) => [...p, ...answer.slice(hinted ? 1 : 0)]);
        setAnswer((a) => (hinted ? a.slice(0, 1) : []));
      }, 550);
    }
  }, [answer, current, phase, next, hinted]);

  const place = (tile: Tile) => {
    if (phase !== 'playing' || feedback) return;
    setPool((p) => p.filter((t) => t.id !== tile.id));
    setAnswer((a) => [...a, tile]);
  };

  const unplace = (tile: Tile, position: number) => {
    if (phase !== 'playing' || feedback) return;
    if (hinted && position === 0) return; // the hint letter stays put
    setAnswer((a) => a.filter((t) => t.id !== tile.id));
    setPool((p) => [...p, tile]);
  };

  const hint = () => {
    if (phase !== 'playing' || hinted || feedback || !current) return;
    // Put the right first letter in the first slot, returning anything else.
    const all = [...answer, ...pool];
    const first = all.find((t) => t.ch === current.word[0])!;
    setAnswer([first]);
    setPool(all.filter((t) => t.id !== first.id));
    setHinted(true);
    setScore((s) => Math.max(0, s - HINT_COST));
  };

  const skip = () => {
    if (phase !== 'playing' || skips === 0 || feedback) return;
    streak.current = 0;
    setSkips((n) => n - 1);
    next();
  };

  // Typing works too: letters pick a matching tile, Backspace takes one back.
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace') {
        const last = answer[answer.length - 1];
        if (last) unplace(last, answer.length - 1);
        return;
      }
      const ch = e.key.toUpperCase();
      if (/^[A-Z]$/.test(ch)) {
        const tile = pool.find((t) => t.ch === ch);
        if (tile) place(tile);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pct = (timeLeft / ROUND_SECONDS) * 100;

  return (
    <GameShell
      title="Word Scramble"
      onClose={onClose}
      onRestart={phase === 'ready' ? undefined : start}
      status={
        <>
          <ScorePill label="Score" value={score} />
          {best > 0 && <ScorePill label="Best" value={best} />}
        </>
      }
      footer="Unscramble the food words. Tap or type the letters in order."
    >
      <div className="w-full max-w-[360px]">
        {phase === 'ready' && (
          <div className="py-10 text-center">
            <p className="text-[44px]" aria-hidden="true">
              🔤
            </p>
            <p className="mt-2 text-[18px] font-bold">60 seconds. How many dishes?</p>
            <p className="mx-auto mt-1.5 max-w-[280px] text-[13.5px] text-muted">
              Each word solved scores 10 plus its length. Consecutive solves earn 5 extra points each after the first. A hint costs {HINT_COST}{' '}
              points, and you get {MAX_SKIPS} skips.
            </p>
            <button
              onClick={start}
              className="tap mt-5 rounded-pill bg-accent px-6 py-3 text-[15px] font-bold text-accent-fg"
            >
              Start
            </button>
          </div>
        )}

        {phase === 'playing' && current && (
          <>
            {/* Time left */}
            <div className="flex items-center gap-2.5">
              <div className="h-2 flex-1 overflow-hidden rounded-pill bg-surface-2">
                <div
                  className={cn(
                    'h-full rounded-pill transition-[width] duration-200 ease-linear',
                    timeLeft <= 10 ? 'bg-danger' : 'bg-accent',
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span
                className={cn(
                  'w-9 text-right text-[14px] font-bold tabular-nums',
                  timeLeft <= 10 && 'text-danger',
                )}
                aria-live="off"
              >
                {timeLeft}s
              </span>
            </div>

            <div className="mt-6 text-center">
              <p className="text-[12px] font-bold uppercase tracking-wide text-muted">
                Word {feedback === 'right' ? solved : solved + 1} · {current.word.length} letters
              </p>
              <p className="mt-1 h-10 text-[34px] leading-10" aria-live="polite">
                {feedback === 'right' && streak.current > 1
                  ? <span className="text-base font-bold text-success">{streak.current} in a row · +5 bonus</span>
                  : hinted ? current.emoji : ''}
              </p>
            </div>

            {/* Answer slots */}
            <div
              className={cn(
                'mt-3 flex flex-wrap justify-center',
                current.word.length > 8 ? 'gap-1' : 'gap-1.5',
                feedback === 'wrong' && 'animate-shake',
              )}
              aria-label="Your answer"
            >
              {current.word.split('').map((_, i) => {
                const tile = answer[i];
                return (
                  <button
                    // Keyed by word too, so a new word gets fresh slots rather
                    // than fading out of the last word's green.
                    key={`${index}-${i}`}
                    onClick={() => tile && unplace(tile, i)}
                    disabled={!tile}
                    aria-label={tile ? `Remove ${tile.ch}` : `Empty slot ${i + 1}`}
                    className={cn(
                      'flex items-center justify-center rounded-control border-2 font-extrabold transition-colors',
                      // Ten-letter words still fit one line on a 360px phone.
                      current.word.length > 8
                        ? 'h-10 w-[30px] text-[16px]'
                        : 'h-11 w-9 text-[19px]',
                      !tile && 'border-dashed border-border',
                      tile && !feedback && 'border-accent bg-accent-soft text-fg',
                      tile && hinted && i === 0 && !feedback && 'border-warning bg-warning/10',
                      feedback === 'right' && 'border-success bg-success/15 text-success',
                      feedback === 'wrong' && tile && 'border-danger bg-danger/10 text-danger',
                    )}
                  >
                    {tile?.ch}
                  </button>
                );
              })}
            </div>

            {/* Letter pool */}
            <div
              className={cn(
                'mt-6 flex min-h-[52px] flex-wrap justify-center',
                current.word.length > 8 ? 'gap-1' : current.word.length > 6 ? 'gap-1.5' : 'gap-2',
              )}
            >
              {pool.map((tile) => (
                <button
                  key={tile.id}
                  onClick={() => place(tile)}
                  aria-label={`Letter ${tile.ch}`}
                  // Sized by word length so up to ten letters fit one row on
                  // a 360px phone; still 44px tall for a comfortable tap.
                  className={cn(
                    'flex h-12 items-center justify-center rounded-control bg-surface-2 font-extrabold shadow-card transition-transform active:scale-95',
                    current.word.length > 8
                      ? 'w-[30px] text-[17px]'
                      : current.word.length > 6
                        ? 'w-9 text-[19px]'
                        : 'w-11 text-[20px]',
                  )}
                >
                  {tile.ch}
                </button>
              ))}
            </div>

            <div className="mt-6 flex justify-center gap-2">
              <button
                onClick={hint}
                disabled={hinted || !!feedback}
                className="tap rounded-pill border border-border px-4 py-2 text-[13.5px] font-semibold disabled:opacity-40"
              >
                💡 Hint (−{HINT_COST})
              </button>
              <button
                onClick={skip}
                disabled={skips === 0 || !!feedback}
                className="tap rounded-pill border border-border px-4 py-2 text-[13.5px] font-semibold disabled:opacity-40"
              >
                Skip ({skips} left)
              </button>
            </div>
          </>
        )}

        {phase === 'over' && (
          <div className="animate-pop py-8 text-center">
            <p className="text-[13px] font-bold uppercase tracking-wide text-muted">
              Time&apos;s up
            </p>
            <p className="mt-1 text-[44px] font-extrabold leading-none tabular-nums">
              {score}
            </p>
            <p className="mt-2 text-[14px] text-muted">
              {solved} word{solved === 1 ? '' : 's'} solved
              {newBest ? ' · New best!' : best > 0 ? ` · Best ${best}` : ''}
            </p>
            {current && answer.length < current.word.length && (
              <p className="mt-3 text-[13px] text-muted">
                The last one was{' '}
                <span className="font-bold text-fg">
                  {current.emoji} {current.word}
                </span>
              </p>
            )}
            <button
              onClick={start}
              className="tap mt-5 rounded-pill bg-accent px-6 py-3 text-[15px] font-bold text-accent-fg"
            >
              Play again
            </button>
          </div>
        )}
      </div>
    </GameShell>
  );
}
