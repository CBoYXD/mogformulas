import { useMemo, useState } from 'react';
import type { FormulaOption } from '../../../types/competition';
import { FORMULA_MAP } from '../../../data/formulas';
import { TOPICS } from '../../../data/topics';
import { filterCatalog } from '../engine/rooms';

const PAGE_SIZE = 12;

export function useFormulaPicker(
  options: FormulaOption[],
  ids: string[],
  onChange: (ids: string[]) => void,
  maximum: number,
) {
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState('');
  const [onlySelected, showSelection] = useState(false);
  const [page, go] = useState(0);
  const topics = useMemo(() => {
    const included = new Set(options.map((item) => FORMULA_MAP[item.formulaId]?.topicId));
    return TOPICS.filter((item) => included.has(item.id));
  }, [options]);
  const selection = useMemo(() => new Set(ids), [ids]);
  const matches = useMemo(() => {
    const pool = onlySelected ? options.filter((item) => selection.has(item.formulaId)) : options;
    return filterCatalog(pool, topic, search);
  }, [options, selection, onlySelected, search, topic]);
  const count = Math.ceil(matches.length / PAGE_SIZE);
  const current = Math.min(page, Math.max(count - 1, 0));
  const visible = matches.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  function toggle(id: string) {
    if (selection.has(id)) onChange(ids.filter((key) => key !== id));
    else if (selection.size < maximum) onChange([...ids, id]);
  }
  function addVisible() {
    const next = new Set(ids);
    for (const item of visible) {
      if (next.size >= maximum) break;
      next.add(item.formulaId);
    }
    onChange(Array.from(next));
  }
  return {
    search,
    topic,
    topics,
    onlySelected,
    visible,
    current,
    count,
    selection,
    matches: matches.length,
    query: (value: string) => {
      setSearch(value);
      go(0);
    },
    filter: (value: string) => {
      setTopic(value);
      go(0);
    },
    toggleView: () => {
      showSelection(!onlySelected);
      go(0);
    },
    go,
    toggle,
    addVisible,
  };
}
