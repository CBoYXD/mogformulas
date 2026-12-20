import { useEffect, useRef, useState } from 'react';
import { chooseTile, emptyBoard, type PairBoard } from '../engine/pairs';
import { usePracticeKeys } from './usePracticeKeys';

export function usePairBoard(
  size: number,
  startedAt: number,
  locked: boolean,
  submit: (board: PairBoard) => void,
) {
  const [board, setBoard] = useState(() => emptyBoard(size, startedAt));
  const { links, selected } = board;
  const linked = links.filter((i) => i >= 0).length;
  const preview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bring a large expression into view without covering any selectable tile.
    if (selected?.side === 'formula') preview.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  function choose(side: 'title' | 'formula', index: number) {
    if (locked) return;
    const time = Date.now();
    setBoard((current) => chooseTile(current, side, index, time));
  }
  usePracticeKeys((key) => {
    if (locked) return false;
    if (key === 'Enter' && linked === size) submit(board);
    else if (/^[1-8]$/.test(key) && Number(key) <= size * 2) {
      const n = Number(key) - 1;
      choose(n < size ? 'title' : 'formula', n % size);
    } else return false;
    return true;
  });
  return {
    board,
    links,
    selected,
    linked,
    choose,
    preview,
    reset: () => setBoard(emptyBoard(size, startedAt)),
  };
}
