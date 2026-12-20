import { useMemo, useState } from 'react';
import { CORE_TOPICS, getCoreFormulasByTopics } from '../../data/curatedCatalog';
import type { ModeDifficulty } from '../../types/curriculum';
import { dailyDeck, dayKey, levelPool, type GameMode } from '../../engine/games/engine';
import { soundEngine } from '../../services/sound';
import type { TreasureReplay } from '../../engine/games/treasure';
import type { Run } from './PlayFrame';
import type { Wallet } from './useWallet';
import type { GamesViewProps } from './GamesView';

export type Library = 'all' | 'mine' | 'math' | 'physics';

export function useGameSetup(topicIds: string[]) {
  const [level, setLevel] = useState<ModeDifficulty>('medium');
  const mine = CORE_TOPICS.filter((t) => topicIds.includes(t.id));
  const [library, setLibrary] = useState<Library>(
    mine.length && mine.length < CORE_TOPICS.length ? 'mine' : 'all',
  );
  const [topic, setTopic] = useState('');
  const topics =
    library === 'mine'
      ? mine
      : CORE_TOPICS.filter((t) => library === 'all' || library === t.subject);
  const selected = topic ? [topic] : topics.map((t) => t.id);
  const base = getCoreFormulasByTopics(selected);
  const libraries = useMemo(
    () =>
      (
        [
          ['mine', 'Обрані в довіднику'],
          ['all', 'Увесь курс'],
          ['math', 'Математика'],
          ['physics', 'Фізика'],
        ] as const
      ).filter(([id]) => id !== 'mine' || (mine.length && mine.length < CORE_TOPICS.length)),
    [mine.length],
  );

  return {
    level,
    setLevel,
    library,
    setLibrary,
    topic,
    setTopic,
    topics,
    selected,
    base,
    libraries,
  };
}
export type GameSetup = ReturnType<typeof useGameSetup>;

export function useArcadeRun(
  mode: GameMode,
  setup: GameSetup,
  { progress }: Wallet,
  { srs, onClassic }: GamesViewProps,
) {
  const [runId, setRunId] = useState(0);
  const [run, setRun] = useState<(Run & { replay?: TreasureReplay }) | null>(null);

  const { level, selected, base } = setup;
  const cards = mode === 'classic' ? base : levelPool(base, level);
  function start(replay?: TreasureReplay) {
    window.scrollTo(0, 0);
    soundEngine.playClick();
    if (mode === 'classic') {
      onClassic(selected);
      return;
    }
    const date = dayKey(new Date());
    const isDaily = mode === 'daily';
    setRunId((n) => n + 1);
    setRun({
      date,
      seed: isDaily ? Number(date.replaceAll('-', '')) : Math.floor(Math.random() * 1e9),
      level,
      cards: isDaily ? dailyDeck(date) : cards,
      previous: progress,
      history: srs,
      replay,
    });
  }

  return { run, runId, start, cards };
}
