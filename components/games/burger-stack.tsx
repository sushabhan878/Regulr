'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell, ScorePill, readBest, writeBest } from './game-shell';

/**
 * Burger Stack: a layer slides across, tap to drop it. Whatever hangs over
 * the layer below is sliced off, so the burger narrows with every miss. Land
 * one dead centre for a "perfect"; three in a row win a little width back.
 *
 * Plain DOM, no canvas: the moving layer is positioned through a ref inside a
 * requestAnimationFrame loop, so React only re-renders when a layer lands.
 */

const W = 300; // play area width, in px (scaled to fit narrower phones by CSS)
const H = 420; // play area height
const LAYER = 22; // layer height
const BASE_W = 200; // width of the bottom bun
const PERFECT_PX = 4; // within this many px of dead centre counts as perfect
const GROW_PX = 10; // width won back after a perfect streak

const INGREDIENTS = [
  { name: 'Lettuce', color: '#5fae4a' },
  { name: 'Tomato', color: '#e2483d' },
  { name: 'Cheese', color: '#f4c430' },
  { name: 'Patty', color: '#7a4a2b' },
  { name: 'Onion', color: '#c99ad6' },
  { name: 'Pickle', color: '#8bbf3f' },
];
const BUN = '#e2a34f';

type Layer = { x: number; w: number; color: string; id: number };
type Piece = Layer & { y: number };
type Phase = 'ready' | 'playing' | 'over';

const colorFor = (n: number) => INGREDIENTS[n % INGREDIENTS.length].color;

export default function BurgerStack({ onClose }: { onClose: () => void }) {
  const [layers, setLayers] = useState<Layer[]>(() => [
    { x: (W - BASE_W) / 2, w: BASE_W, color: BUN, id: 0 },
  ]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [phase, setPhase] = useState<Phase>('ready');
  const [best, setBest] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [newBest, setNewBest] = useState(false);

  const moving = useRef<HTMLDivElement | null>(null);
  const pos = useRef({ x: 0, dir: 1, speed: 2 });
  const streak = useRef(0);
  const frame = useRef<number | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);
  // When the last round ended: taps just after are ignored so a guest still
  // mid-tap does not skip straight past their score.
  const overAt = useRef(0);

  const score = layers.length - 1;
  const top = layers[layers.length - 1];

  useEffect(() => setBest(readBest('stack')), []);

  // Keep the top of the stack in view: once it climbs past the middle, the
  // whole burger slides down by however much it has grown beyond that.
  const stackHeight = layers.length * LAYER;
  const offset = Math.max(0, stackHeight - H * 0.55);

  /* ------------------------------ the loop ------------------------------ */

  const tick = useCallback(() => {
    const p = pos.current;
    const w = moving.current ? moving.current.offsetWidth : 0;
    p.x += p.dir * p.speed;
    // Bounce at the edges, letting the layer swing a little past them so a
    // late tap is a real miss rather than an automatic clamp to the wall.
    const min = -w * 0.35;
    const max = W - w * 0.65;
    if (p.x <= min) {
      p.x = min;
      p.dir = 1;
    } else if (p.x >= max) {
      p.x = max;
      p.dir = -1;
    }
    if (moving.current) moving.current.style.transform = `translateX(${p.x}px)`;
    frame.current = requestAnimationFrame(tick);
  }, []);

  const startLayer = useCallback(
    (count: number, width: number) => {
      // Alternate the side each layer comes in from, and speed up gently.
      const fromLeft = count % 2 === 1;
      pos.current = {
        x: fromLeft ? -width * 0.35 : W - width * 0.65,
        dir: fromLeft ? 1 : -1,
        speed: Math.min(2 + count * 0.12, 6.5),
      };
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(tick);
    },
    [tick],
  );

  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  const showFlash = (text: string) => {
    setFlash(text);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 700);
  };

  /* ------------------------------ actions ------------------------------- */

  const restart = useCallback(() => {
    if (frame.current) cancelAnimationFrame(frame.current);
    streak.current = 0;
    setLayers([{ x: (W - BASE_W) / 2, w: BASE_W, color: BUN, id: 0 }]);
    setPieces([]);
    setFlash(null);
    setPhase('ready');
  }, []);

  const drop = useCallback(() => {
    if (phase === 'ready') {
      setPhase('playing');
      startLayer(1, top.w);
      return;
    }
    if (phase !== 'playing') return;

    if (frame.current) cancelAnimationFrame(frame.current);
    const x = pos.current.x;
    const w = top.w;
    const left = Math.max(x, top.x);
    const right = Math.min(x + w, top.x + top.w);
    const overlap = right - left;
    const y = layers.length * LAYER;
    const color = colorFor(layers.length - 1);

    // Missed completely: the whole layer tumbles and the round is over.
    if (overlap <= 0) {
      setPieces((cur) => [...cur, { x, w, y, color, id: nextId.current++ }]);
      overAt.current = Date.now();
      setPhase('over');
      setNewBest(score > readBest('stack'));
      setBest(writeBest('stack', score));
      return;
    }

    let placed: Layer;
    if (Math.abs(x - top.x) <= PERFECT_PX) {
      // Close enough: snap it square on top, and reward a streak.
      streak.current += 1;
      const grow = streak.current >= 3 ? Math.min(GROW_PX, BASE_W - w) : 0;
      if (grow > 0) streak.current = 0;
      placed = { x: top.x - grow / 2, w: w + grow, color, id: nextId.current++ };
      showFlash(grow > 0 ? 'Perfect ×3 · wider!' : 'Perfect!');
    } else {
      streak.current = 0;
      placed = { x: left, w: overlap, color, id: nextId.current++ };
      // The overhang falls away on whichever side it stuck out.
      const cutX = x < top.x ? x : right;
      const cutW = w - overlap;
      if (cutW > 0.5) {
        setPieces((cur) => [
          ...cur.slice(-6),
          { x: cutX, w: cutW, y, color, id: nextId.current++ },
        ]);
      }
    }

    const next = [...layers, placed];
    setLayers(next);
    startLayer(next.length, placed.w);
  }, [phase, top, layers, score, startLayer]);

  // Space or Enter drops too, for anyone playing on a laptop.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (phase === 'over') {
          if (Date.now() - overAt.current > 800) restart();
        } else drop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drop, restart, phase]);

  const nextColor = colorFor(layers.length - 1);

  return (
    <GameShell
      title="Burger Stack"
      onClose={onClose}
      onRestart={restart}
      status={
        <>
          <ScorePill label="Height" value={score} />
          {best > 0 && <ScorePill label="Best" value={best} />}
        </>
      }
      footer="Tap to drop each layer. Overhangs get sliced off; dead-centre drops are perfect."
    >
      <div
        role="button"
        tabIndex={0}
        aria-label={
          phase === 'ready'
            ? 'Start the game'
            : phase === 'playing'
              ? `Drop layer. Height ${score}`
              : `Game over at height ${score}. Tap to play again`
        }
        onPointerDown={(e) => {
          e.preventDefault();
          if (phase === 'over') {
            if (Date.now() - overAt.current > 800) restart();
          } else drop();
        }}
        className="relative w-full max-w-[300px] cursor-pointer touch-none select-none overflow-hidden rounded-card border border-border bg-gradient-to-b from-surface-2 to-surface"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        {/* A fixed-size stage scaled to the box, so the physics stay in px. */}
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: W,
            height: H,
            transform: 'scale(var(--stack-scale, 1))',
          }}
          ref={(el) => {
            if (!el?.parentElement) return;
            const scale = el.parentElement.clientWidth / W;
            el.style.setProperty('--stack-scale', String(scale));
          }}
        >
          {/* Plate */}
          <div
            className="absolute rounded-pill bg-border"
            style={{
              left: (W - BASE_W - 40) / 2,
              width: BASE_W + 40,
              height: 8,
              bottom: 4 - offset,
            }}
          />

          {layers.map((l, i) => (
            <div
              key={l.id}
              className="absolute"
              style={{
                left: l.x,
                width: l.w,
                height: LAYER - 2,
                bottom: 12 + i * LAYER - offset,
                background: l.color,
                borderRadius: i === 0 ? '6px 6px 12px 12px' : 6,
                boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.12)',
              }}
            />
          ))}

          {/* The sliced-off overhangs, tumbling out of frame. */}
          {pieces.map((p) => (
            <div
              key={p.id}
              className="absolute"
              style={{
                left: p.x,
                width: p.w,
                height: LAYER - 2,
                bottom: 12 + p.y - offset,
                background: p.color,
                borderRadius: 6,
              }}
              ref={(el) => {
                if (!el || el.dataset.fell) return;
                el.dataset.fell = '1';
                el.animate(
                  [
                    { transform: 'translateY(0) rotate(0deg)', opacity: 1 },
                    { transform: 'translateY(360px) rotate(25deg)', opacity: 0 },
                  ],
                  { duration: 900, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' },
                );
              }}
            />
          ))}

          {phase === 'playing' && (
            <div
              ref={moving}
              className="absolute left-0"
              style={{
                width: top.w,
                height: LAYER - 2,
                bottom: 12 + layers.length * LAYER - offset,
                background: nextColor,
                borderRadius: 6,
                boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.12)',
                transform: `translateX(${pos.current.x}px)`,
              }}
            />
          )}

          {flash && (
            <p
              key={flash + score}
              className="absolute inset-x-0 top-[18%] animate-pop text-center text-[18px] font-extrabold text-accent"
            >
              {flash}
            </p>
          )}

          {phase === 'ready' && (
            <div className="absolute inset-x-0 top-[22%] text-center">
              <p className="text-[40px]" aria-hidden="true">
                🍔
              </p>
              <p className="mt-1 text-[17px] font-bold">Tap to start</p>
              <p className="mt-1 px-8 text-[13px] text-muted">
                Drop each layer square on the one below.
              </p>
            </div>
          )}

          {phase === 'over' && (
            <div className="absolute inset-x-6 top-[16%] animate-pop rounded-card border border-border bg-surface/95 p-4 text-center shadow-card">
              <p className="text-[13px] font-bold uppercase tracking-wide text-muted">
                Toppled!
              </p>
              <p className="mt-1 text-[34px] font-extrabold tabular-nums leading-none">
                {score}
              </p>
              <p className="mt-1 text-[13px] text-muted">
                {newBest ? 'New best!' : `Best: ${best}`}
              </p>
              <p className="mt-3 text-[13.5px] font-semibold text-accent">Tap to play again</p>
            </div>
          )}
        </div>
      </div>
    </GameShell>
  );
}
