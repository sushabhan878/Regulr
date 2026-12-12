'use client';

import { useCallback, useEffect, useState } from 'react';
import { GameShell, ScorePill } from './game-shell';

type Cell = 'X' | 'O' | null;
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function winner(board: Cell[]): { mark: Cell; line: number[] } | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { mark: board[a], line };
    }
  }
  return null;
}

/** Full minimax: the house never loses. A draw is the best a guest can do. */
function minimax(board: Cell[], turn: 'X' | 'O'): { score: number; move: number } {
  const win = winner(board);
  if (win) return { score: win.mark === 'O' ? 1 : -1, move: -1 };
  if (board.every(Boolean)) return { score: 0, move: -1 };

  const moves = board
    .map((cell, i) => (cell ? null : i))
    .filter((i): i is number => i !== null);

  let bestScore = turn === 'O' ? -2 : 2;
  let bestMove = moves[0];

  for (const move of moves) {
    const next = [...board];
    next[move] = turn;
    const { score } = minimax(next, turn === 'O' ? 'X' : 'O');
    if (turn === 'O' ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return { score: bestScore, move: bestMove };
}

export default function TicTacToe({ onClose }: { onClose: () => void }) {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [tally, setTally] = useState({ you: 0, house: 0, draws: 0 });
  const [counted, setCounted] = useState(false);

  const result = winner(board);
  const full = board.every(Boolean);
  const over = !!result || full;

  // The house replies after a short beat so the move reads as deliberate.
  useEffect(() => {
    if (turn !== 'O' || over) return;
    const t = setTimeout(() => {
      const { move } = minimax(board, 'O');
      if (move >= 0) {
        setBoard((cur) => {
          const next = [...cur];
          next[move] = 'O';
          return next;
        });
        setTurn('X');
      }
    }, 380);
    return () => clearTimeout(t);
  }, [turn, board, over]);

  useEffect(() => {
    if (!over || counted) return;
    setCounted(true);
    setTally((t) =>
      result?.mark === 'X'
        ? { ...t, you: t.you + 1 }
        : result?.mark === 'O'
          ? { ...t, house: t.house + 1 }
          : { ...t, draws: t.draws + 1 },
    );
  }, [over, counted, result]);

  const restart = useCallback(() => {
    setBoard(Array(9).fill(null));
    setTurn('X');
    setCounted(false);
  }, []);

  const play = (i: number) => {
    if (board[i] || over || turn !== 'X') return;
    setBoard((cur) => {
      const next = [...cur];
      next[i] = 'X';
      return next;
    });
    setTurn('O');
  };

  return (
    <GameShell
      title="Tic-Tac-Toe"
      onClose={onClose}
      onRestart={restart}
      status={
        <>
          <ScorePill label="You" value={tally.you} />
          <ScorePill label="Draw" value={tally.draws} />
          <ScorePill label="House" value={tally.house} />
        </>
      }
      footer="You are X. The house plays a perfect game — a draw is a win."
    >
      <div className="grid w-full max-w-[300px] grid-cols-3 gap-2">
        {board.map((cell, i) => {
          const inLine = result?.line.includes(i);
          return (
            <button
              key={i}
              onClick={() => play(i)}
              disabled={!!cell || over || turn !== 'X'}
              aria-label={cell ? `${cell} at ${i + 1}` : `Play square ${i + 1}`}
              className={`flex aspect-square items-center justify-center rounded-control text-4xl font-bold transition-colors ${
                inLine ? 'bg-success/20 text-success' : 'bg-surface-2'
              } ${cell === 'X' ? 'text-accent' : ''}`}
            >
              {cell}
            </button>
          );
        })}
      </div>

      <p className="mt-4 h-6 text-center text-[15px] font-bold">
        {over ? (
          result?.mark === 'X' ? (
            <span className="text-success">You win!</span>
          ) : result?.mark === 'O' ? (
            <span className="text-danger">The house takes it</span>
          ) : (
            <span className="text-accent">A draw — well played</span>
          )
        ) : turn === 'O' ? (
          <span className="text-muted">Thinking…</span>
        ) : (
          <span className="text-muted">Your turn</span>
        )}
      </p>

      {over && (
        <button onClick={restart} className="btn-secondary mt-2">
          Play again
        </button>
      )}
    </GameShell>
  );
}
