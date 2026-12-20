import type { Question } from '../../../data/courses/model';

/** Fractions and Ukrainian decimal commas are accepted without evaluating input. */
export function parseNumber(value: string): number | undefined {
  const match = value
    .trim()
    .replaceAll('−', '-')
    .replaceAll(',', '.')
    .match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:\s*\/\s*([+-]?(?:\d+\.?\d*|\.\d+)))?$/);
  if (!match) return;
  const numerator = Number(match[1]);
  const denominator = Number(match[2] ?? '1');
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return;
  const answer = numerator / denominator;
  return Number.isFinite(answer) ? answer : undefined;
}

export function displayedAnswer(q: Question) {
  if (q.options || q.answer.length < 11) return q.answer;
  // Show the small exact fraction behind a repeating decimal in the review journal.
  const value = Number(q.answer);
  for (let denominator = 2; denominator <= 100; denominator++) {
    const numerator = Math.round(value * denominator);
    if (Math.abs(value - numerator / denominator) < 1e-12) {
      return String(numerator) + '/' + denominator;
    }
  }
  return q.answer;
}

export function isCorrect(question: Question, answer: string) {
  if (question.options) return answer === question.answer;
  const value = parseNumber(answer);
  return value !== undefined && Math.abs(value - Number(question.answer)) < 1e-8;
}

export interface Attempt {
  picked?: string;
  hint: boolean;
  independent: number;
}

export function assess(question: Question, attempt: Attempt, value: string) {
  const { picked, hint, independent } = attempt;
  if (picked !== undefined && isCorrect(question, picked)) return { status: 'locked' } as const;
  if (!question.options && parseNumber(value) === undefined) return { status: 'invalid' } as const;
  const first = picked === undefined;
  const correct = isCorrect(question, value);
  return {
    status: 'graded' as const,
    first,
    correct,
    independent: independent + Number(first && correct && !hint),
  };
}
