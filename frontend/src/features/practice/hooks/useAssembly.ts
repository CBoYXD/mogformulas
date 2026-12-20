import { useState } from 'react';
import type { BuildTask } from '../engine/tasks';
import { usePracticeKeys } from './usePracticeKeys';

export function useAssembly(task: BuildTask, locked: boolean, submit: (values: number[]) => void) {
  const empty = () => task.gaps.map(() => -1);
  const [selected, setSelected] = useState(empty);
  const [cursor, setCursor] = useState(0);
  const ready = !selected.includes(-1);
  function select(i: number) {
    if (locked || ready || !task.tiles[i] || selected.includes(i)) return;
    const next = [...selected];
    next[cursor] = i;
    setSelected(next);
    const after = next.findIndex((value, n) => n > cursor && value === -1);
    setCursor(after >= 0 ? after : next.indexOf(-1));
  }
  function edit(i: number) {
    if (locked) return;
    setSelected(selected.map((value, n) => (i === n ? -1 : value)));
    setCursor(i);
  }
  function reset() {
    setSelected(empty());
    setCursor(0);
  }
  function check() {
    if (ready && !locked) submit(selected);
  }
  usePracticeKeys((key) => {
    if (locked) return false;
    if (/^\d$/.test(key)) select((Number(key) || 10) - 1);
    else if (key === 'Backspace') {
      const last = selected.findLastIndex((value) => value >= 0);
      if (last >= 0) edit(last);
    } else if (key === 'Enter') check();
    else return false;
    return true;
  });
  return { selected, cursor, ready, select, edit, reset, check };
}
