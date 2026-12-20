export interface PairBoard {
  selected?: { side: 'title' | 'formula'; index: number };
  links: number[];
  intervals: number[];
  lastMatchAt: number;
}

export function emptyBoard(size: number, now: number): PairBoard {
  return { links: Array(size).fill(-1), intervals: Array(size).fill(0), lastMatchAt: now };
}

/** Pointer and keyboard use the same order-independent matching rules. A tile
 * can have at most one link. Tapping a linked tile frees it for a correction. */
export function chooseTile(
  board: PairBoard,
  side: 'title' | 'formula',
  index: number,
  now: number,
): PairBoard {
  if (!Number.isInteger(index) || index < 0 || index >= board.links.length) return board;
  const { selected } = board;
  const links = [...board.links];
  const owner = side === 'title' ? index : links.indexOf(index);
  if (owner >= 0) links[owner] = -1;
  if (!selected || side === selected.side) {
    const next = selected?.index === index ? undefined : { side, index };
    return { ...board, links, selected: next };
  }
  const title = side === 'title' ? index : selected.index;
  links[title] = side === 'formula' ? index : selected.index;
  const intervals = [...board.intervals];
  intervals[title] += Math.max(0, now - board.lastMatchAt);
  return { links, intervals, lastMatchAt: now };
}
