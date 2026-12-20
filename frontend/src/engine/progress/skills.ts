import type { FormulaItem, SrsMap } from '../../types/curriculum';
import type { ReviewKind } from './review';

export const skillNames = {
  recognize: 'Вибрати правильну формулу',
  recall: 'Відтворити з пам’яті',
  apply: 'Розв’язати задачу',
  lesson: 'Виконати крок уроку',
} as const;
type Skill = keyof typeof skillNames;
export type Skills = Partial<Record<Skill, { total: number; correct: number }>>;
const skills = Object.keys(skillNames) as Skill[];

function skillOf(kind: ReviewKind): Skill {
  switch (kind) {
    case 'missing':
    case 'builder':
    case 'assemble':
    case 'recall':
      return 'recall';
    case 'find_error':
    case 'truth':
    case 'pairs':
    case 'reverse':
    case 'twins':
    case 'marathon':
    case 'choice':
      return 'recognize';
    case 'calculation':
      return 'apply';
    case 'lesson':
      return 'lesson';
    case 'game':
      return 'recognize';
  }
}
export function noteAttempt(current: Skills | undefined, kind: ReviewKind, ok: boolean): Skills {
  const skill = skillOf(kind);

  const previous = current?.[skill];
  return {
    ...current,
    [skill]: { total: (previous?.total ?? 0) + 1, correct: (previous?.correct ?? 0) + Number(ok) },
  };
}

export function skillReport(seen: FormulaItem[], srs: SrsMap) {
  const rows = skills.map((key) => {
    const { total, correct } = seen.reduce(
      (acc, card) => {
        const n = srs[card.id]?.skills?.[key];
        if (n) {
          acc.total += n.total;
          acc.correct += n.correct;
        }
        return acc;
      },
      { total: 0, correct: 0 },
    );
    return {
      key,
      label: skillNames[key],
      correct,
      total,
      accuracy: total ? Math.round((100 * correct) / total) : null,
    };
  });
  const recall = seen
    .filter((f) => {
      const evidence = srs[f.id]?.skills;
      return evidence?.recognize?.correct && !evidence.recall?.correct;
    })
    .sort(
      (a, b) =>
        srs[a.id].mastery - srs[b.id].mastery ||
        srs[a.id].lastReviewedAt - srs[b.id].lastReviewedAt,
    );
  return { rows, recall };
}
