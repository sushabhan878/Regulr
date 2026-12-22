'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell, ScorePill, readBest } from './game-shell';

const FACES = ['🍛', '🍜', '🥗', '🍢', '🍮', '🍹', '🫓', '🧀'];

type Card = { id: number; face: string; flipped: boolean; done: boolean };

/**
 * Fisher-Yates. This was `.sort(() => Math.random() - 0.5)`, which is not a
 * shuffle: the comparator is inconsistent, so the order it lands on depends on
 * the sort's internals and some arrangements come up far more often than
 * others. Cards near where they started tend to stay there, which is the one
 * thing a memory game must not do.
 */
const shuffle = (): Card[] => {
  const faces = [...FACES, ...FACES];
  for (let i = faces.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [faces[i], faces[j]] = [faces[j], faces[i]];
  }
  return faces.map((face, i) => ({ id: i, face, flipped: false, done: false }));
};

export default function MemoryMatch({ onClose }: { onClose: () => void }) {
  const [cards, setCards] = useState<Card[]>(shuffle);
  const [picked, setPicked] = useState<number[]>([]);
  const [streak, setStreak] = useState(0);
  const [moves, setMoves] = useState(0);
  const [best, setBest] = useState(0);
  const [locked, setLocked] = useState(false);
  // The pending "do these two match?" reveal, so it can be called off.
  const resolving = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setBest(readBest('memory')), []);

  useEffect(
    () => () => {
      if (resolving.current) clearTimeout(resolving.current);
    },
    [],
  );

  const done = cards.every((c) => c.done);

  // Best = fewest moves, so this one is a minimum rather than a maximum.
  useEffect(() => {
    if (!done || moves === 0) return;
    const prev = readBest('memory');
    if (prev === 0 || moves < prev) {
      try {
        localStorage.setItem('rm.best.memory', String(moves));
      } catch {
        /* private mode */
      }
      setBest(moves);
    }
  }, [done, moves]);

  const restart = useCallback(() => {
    // Without this the reveal still fires on the new board a moment later and
    // marks whichever two cards now sit at those positions as a found pair.
    if (resolving.current) clearTimeout(resolving.current);
    resolving.current = null;
    setCards(shuffle());
    setPicked([]);
    setMoves(0);
    setStreak(0);
    setLocked(false);
  }, []);

  const flip = (index: number) => {
    if (locked) return;
    const card = cards[index];
    if (card.flipped || card.done) return;

    const next = cards.map((c, i) => (i === index ? { ...c, flipped: true } : c));
    const nowPicked = [...picked, index];
    setCards(next);
    setPicked(nowPicked);

    if (nowPicked.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nowPicked;
      setLocked(true);
      const match = next[a].face === next[b].face;
      setStreak(n => match ? n + 1 : 0);
      resolving.current = setTimeout(
        () => {
          resolving.current = null;
          setCards((cur) =>
            cur.map((c, i) =>
              i === a || i === b
                ? match
                  ? { ...c, done: true, flipped: true }
                  : { ...c, flipped: false }
                : c,
            ),
          );
          setPicked([]);
          setLocked(false);
        },
        match ? 320 : 700,
      );
    }
  };

  return (
    <GameShell
      title="Memory Match"
      onClose={onClose}
      onRestart={restart}
      status={
        <>
          <ScorePill label="Moves" value={moves} />
          {best > 0 && <ScorePill label="Best" value={best} />}
        </>
      }
      footer="Find all eight pairs in as few moves as you can."
    >
      <div aria-live="polite" className="mb-3 flex w-full max-w-[340px] justify-between text-sm font-semibold">
        <span>{cards.filter(c => c.done).length / 2} / 8 pairs</span>
        <span className="text-accent">{streak > 1 ? `${streak} in a row!` : 'Match two dishes'}</span>
      </div>
      <div className="grid w-full max-w-[340px] grid-cols-4 gap-2">
        {cards.map((card, i) => {
          const shown = card.flipped || card.done;
          return (
            <button
              key={card.id}
              onClick={() => flip(i)}
              aria-label={shown ? `Card ${card.face}` : 'Hidden card'}
              className={`flex aspect-square items-center justify-center rounded-control text-3xl transition-all duration-200 ${
                shown
                  ? card.done
                    ? 'bg-success/15 opacity-70'
                    : 'bg-accent-soft'
                  : 'bg-accent-soft text-accent active:scale-95'
              }`}
            >
              {shown ? <span className="guest-flip">{card.face}</span> : <span className="text-xl font-bold">?</span>}
            </button>
          );
        })}
      </div>

      {done && (
        <p className="mt-5 animate-pop text-center text-[15px] font-bold text-success">
          All pairs in {moves} moves!
          <button onClick={restart} className="mx-auto mt-3 block rounded-pill bg-accent px-6 py-3 text-accent-fg">Play again</button>
        </p>
      )}
    </GameShell>
  );
}
