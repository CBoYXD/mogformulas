import type {
  FormulaItem,
  GameTask,
  ModeDifficulty,
  SessionType,
  SrsMap,
  SrsRecord,
  WorldMode,
} from '../../../types/curriculum';
import { ALL_FORMULAS, getFormulasByTopics } from '../../../data/formulas';
import { getCoreFormulasByTopics, STUDY_CARD_MAP } from '../../../data/curatedCatalog';
import { createRng, type Rng } from '../../../engine/prng';
import { getFormulaPriority } from '../../../engine/srs';
import { generateProblemTasks } from '../../problems/engine/session';
import { PROBLEM_TEMPLATES } from '../../problems/engine/registry';
import { specToGameTask } from '../../problems/engine/task';
import { buildAssembleTask, buildFindErrorTask, buildNeutralFormulaQuizTask } from './exercises';

interface Request {
  now: number;
  /** A focused review is restricted to exactly these cards, in this order. */
  reviewIds?: string[];
  assembleOnly?: boolean;
  world: WorldMode;
  sessionType: SessionType;
  topicIds: string[];
  srs: SrsMap;
  seed: number;
  count?: number;
  difficulty?: ModeDifficulty;
}

function coursePool(topics: string[]) {
  const core = getCoreFormulasByTopics(topics);
  if (core.length) return core;
  const fallback = getFormulasByTopics(topics);
  return fallback.length ? fallback : ALL_FORMULAS;
}

function order(pool: FormulaItem[], { reviewIds, sessionType, srs, now }: Request, rng: Rng) {
  if (reviewIds) {
    return [...new Set(reviewIds)].flatMap((id) =>
      Object.hasOwn(STUDY_CARD_MAP, id) ? STUDY_CARD_MAP[id] : [],
    );
  }

  // One shuffle preserves seed order within priority bands across browsers.
  const deck = rng.shuffle(pool);
  if (sessionType === 'training') {
    const priority = (f: FormulaItem) => Math.floor(getFormulaPriority(srs[f.id], now) / 5);
    deck.sort((a, b) => priority(b) - priority(a));
  }
  return deck;
}

function lengthOf(request: Request, size: number) {
  if (request.reviewIds) return size;
  if (request.count !== undefined) return request.count;
  switch (request.sessionType) {
    case 'timed':
    case 'team':
      return 10;
    case 'training':
      return Math.min(20, size);
    default:
      return 40;
  }
}

function reviewProblem(
  id: string,
  record: SrsRecord | undefined,
  difficulty: ModeDifficulty,
  rng: Rng,
  i: number,
) {
  const previous = record?.lastMistake;
  if (!record || !previous?.templateId || !(record.repetitions < 2)) return;
  const template = PROBLEM_TEMPLATES.find((t) => t.id === previous.templateId);
  if (!template) return;

  // A template can vary the requested quantity. Preserve the skill while
  // looking for different inputs. Fall back to the same problem if necessary.
  let generated: GameTask | undefined;
  for (let attempt = 0; attempt < 12; attempt++) {
    const spec = template.build(rng, difficulty);
    if (spec.formulaId !== id) continue;
    generated = specToGameTask(spec, rng, i);
    if (spec.promptLatex !== previous.promptLatex) break;
  }
  return generated;
}

function exerciseAt(i: number, { assembleOnly, reviewIds }: Request, record?: SrsRecord) {
  if (assembleOnly) return 'assemble';
  if (reviewIds) return record?.repetitions === 0 ? 'assemble' : 'choice';
  return (['choice', 'assemble', 'find_error'] as const)[i % 3];
}

export function generateSessionTasks(request: Request): GameTask[] {
  const { sessionType, topicIds, srs, seed, difficulty = 'medium' } = request;
  if (sessionType === 'practice') {
    return generateProblemTasks({ topicIds, seed, count: request.count ?? 12, difficulty });
  }
  const rng = createRng(seed);
  const pool = coursePool(topicIds);
  const deck = order(pool, request, rng);
  const total = lengthOf(request, deck.length);
  const timeDelta = { easy: 5, hard: -4, medium: 0 }[difficulty];
  const tasks: GameTask[] = [];

  for (let i = 0; i < total; i++) {
    const formula = deck[i % deck.length];
    const isBoss = sessionType === 'timed' && i >= total - 3;
    const record = srs[formula.id];
    if (request.reviewIds && !request.assembleOnly) {
      const problem = reviewProblem(formula.id, record, difficulty, rng, i);
      if (problem) {
        tasks.push(problem);
        continue;
      }
    }
    let task: GameTask;
    switch (exerciseAt(i, request, record)) {
      case 'choice':
        task = buildNeutralFormulaQuizTask(formula, pool, rng, i, isBoss);
        break;
      case 'assemble':
        task = buildAssembleTask(formula, pool, rng, i, false, isBoss);
        break;
      case 'find_error':
        task = buildFindErrorTask(formula, pool, rng, i, isBoss);
    }
    if (timeDelta) task = { ...task, timeLimitSec: Math.max(6, task.timeLimitSec + timeDelta) };
    tasks.push(task);
  }
  return tasks;
}
