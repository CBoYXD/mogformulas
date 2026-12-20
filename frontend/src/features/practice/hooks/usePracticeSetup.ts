import { useState } from 'react';
import type { SrsMap } from '../../../types/curriculum';
import { getStudyCard } from '../../../data/curatedCatalog';
import { createPlan, initialSettings, pairCards, poolFor } from '../engine/tasks';
import type { PracticeMode } from '../types';

const seed = () => Math.floor(Math.random() * 0x1_0000_0000);

export function usePracticeSetup(
  mode: PracticeMode,
  mine: string[],
  srs: SrsMap,
  topic?: string,
  formula?: string,
) {
  const [settings, setSettings] = useState(() => initialSettings(mode, topic, formula));
  const [focus, setFocus] = useState(() => getStudyCard(formula)?.id);
  const [active, setActive] = useState(() =>
    focus ? createPlan(mode, settings, seed(), srs, mine, focus) : undefined,
  );
  const [generation, setGeneration] = useState(0);
  const pool = poolFor(settings.topicId, mine, srs);
  const size = pool.length;
  const attemptSize =
    mode === 'pairs' ? pairCards(pool, settings.count).length : Math.min(size, settings.count);
  const min = mode === 'pairs' ? 2 : 1;
  function start() {
    const plan = createPlan(mode, settings, seed(), srs, mine, focus);
    if (!plan) return;
    window.scrollTo(0, 0);
    setActive(plan);
    setGeneration((step) => step + 1);
  }
  function configure() {
    window.scrollTo(0, 0);
    setFocus(undefined);
    setActive(undefined);
  }
  return { settings, setSettings, active, start, configure, generation, size, attemptSize, min };
}
