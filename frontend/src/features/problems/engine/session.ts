import type { GameTask, ModeDifficulty } from '../../../types/curriculum';
import { CORE_TOPIC_IDS } from '../../../data/curatedCatalog';
import { createRng } from '../../../engine/prng';
import type { ProblemTemplate } from './model';
import { PROBLEM_TEMPLATES } from './registry';
import { specToGameTask } from './task';

/** Generates `count` procedural calculation tasks filtered by course. Unfiltered practice uses the exam deck. */
export function generateProblemTasks(params: {
  topicIds: string[];
  seed: number;
  count?: number;
  difficulty?: ModeDifficulty;
}): GameTask[] {
  const { topicIds, seed, count = 12, difficulty = 'medium' } = params;
  const rng = createRng(seed);
  const topicSet = new Set(topicIds.length ? topicIds : CORE_TOPIC_IDS);
  const matching = PROBLEM_TEMPLATES.filter((t) => topicSet.has(t.topicId));
  const pool = matching.length > 0 ? matching : PROBLEM_TEMPLATES;
  const timeLimitSec = difficulty === 'easy' ? 30 : difficulty === 'hard' ? 16 : 24;

  const tasks: GameTask[] = [];
  let deck: ProblemTemplate[] = [];
  let previous: ProblemTemplate | undefined;
  const seen = new Set<string>();
  for (let i = 0; i < count; i++) {
    if (!deck.length) {
      deck = rng.shuffle(pool);
      if (deck.length > 1 && deck[deck.length - 1] === previous)
        [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
    }
    const tpl = deck.pop()!;
    previous = tpl;
    let spec = tpl.build(rng, difficulty);
    const key = () => spec.questionText + (spec.promptLatex ?? '');
    for (let attempt = 0; attempt < 8 && seen.has(key()); attempt++)
      spec = tpl.build(rng, difficulty);
    seen.add(key());
    tasks.push(specToGameTask(spec, rng, i, timeLimitSec));
  }
  return tasks;
}
