import { remember, type Evidence } from '../../features/memory/engine/mastery';
import type { PracticeMode } from '../../features/practice/types';
import { noteAttempt } from './skills';
import type { FormulaItem, GameTask, SrsMap, SrsRecord } from '../../types/curriculum';
import { getFormulaPriority, updateSrsRecord } from '../srs';

export type ReviewKind =
  | 'choice'
  | 'assemble'
  | 'calculation'
  | 'find_error'
  | 'recall'
  | 'lesson'
  | 'game'
  | PracticeMode;
export interface Mistake {
  at: number;
  kind: ReviewKind;
  question?: string;
  answer?: string;
  expected?: string;
  explanation?: string;
  promptLatex?: string;
  templateId?: string;
}

export type RecordReview = (
  formulaId: string,
  correct: boolean,
  ms: number | null,
  answer?: string,
  expected?: string,
  question?: string,
  kind?: ReviewKind,
  explanation?: string,
  promptLatex?: string,
  templateId?: string,
  evidence?: Evidence,
) => void;

export function reviewDetails(
  task: GameTask,
  optionId: string | undefined,
  numeric: string,
  chosen: number[],
) {
  // Picking a single prepared block is recognition even when displayed in the assembler.
  const kind: ReviewKind = task.correctSequence
    ? task.correctSequence.length > 1
      ? 'assemble'
      : 'choice'
    : task.kind === 'find_error'
      ? 'find_error'
      : task.expectedNumeric !== undefined || task.id.startsWith('prob-')
        ? 'calculation'
        : 'choice';
  const option = (id?: string) => task.options?.find((o) => o.id === id)?.label;
  const answer =
    option(optionId) ?? (task.tokens ? chosen.map((i) => task.tokens![i]).join(' ') : numeric);
  const expected =
    option(task.correctOptionId) ?? task.correctSequence?.join(' ') ?? task.expectedNumeric;
  return { kind, answer, expected };
}

export function reviewRecord(
  prev: SrsRecord | undefined,
  id: string,
  correct: boolean,
  ms: number | null,
  details: Omit<Mistake, 'at'>,
  now: number,
  evidence?: Evidence,
): SrsRecord {
  const next = updateSrsRecord(prev, id, correct, ms, now);
  const { answer, expected, question, kind, explanation, promptLatex, templateId } = details;
  const lastMistake = correct
    ? prev?.lastMistake
    : {
        at: now,
        kind,
        promptLatex: promptLatex?.slice(0, 512),
        templateId,
        answer: answer?.slice(0, 512),
        expected: expected?.slice(0, 512),
        question: question?.slice(0, 640),
        explanation: explanation?.slice(0, 800),
      };
  const day = new Date(now).setHours(0, 0, 0, 0);
  const daily = (prev?.daily ?? []).filter((d) => d.at !== day).slice(-6);
  const prior = prev?.daily?.find((d) => d.at === day);
  daily.push({
    at: day,
    total: (prior?.total ?? 0) + 1,
    correct: (prior?.correct ?? 0) + Number(correct),
  });
  return {
    ...next,
    memory: remember(prev, correct, ms, kind, answer, now, evidence),
    lastMistake,
    daily,
    skills: noteAttempt(prev?.skills, kind, correct),
  };
}

export function reviewQueues(formulas: FormulaItem[], srs: SrsMap, now: number) {
  const seen = formulas.filter((f) => srs[f.id]?.lastReviewedAt > 0);
  const priority = (a: FormulaItem, b: FormulaItem) =>
    getFormulaPriority(srs[b.id], now) - getFormulaPriority(srs[a.id], now);
  const mistakes = seen
    .filter((f) => srs[f.id].wrongCount > 0)
    .sort(
      (a, b) =>
        srs[a.id].repetitions - srs[b.id].repetitions ||
        priority(a, b) ||
        srs[b.id].lastReviewedAt - srs[a.id].lastReviewedAt,
    );
  const active = mistakes.filter((f) => srs[f.id].repetitions < 2);
  const due = seen.filter((f) => srs[f.id].nextReviewAt <= now).sort(priority);
  return { seen, mistakes, active, due };
}

export function mistakeLabel(m: Mistake | undefined) {
  if (!m) return 'Повторення формули';
  if (m.kind === 'recall') return 'Не вдалося пригадати';
  if (m.kind === 'find_error') return 'Пошук хибної рівності';
  if (m.answer && m.expected) {
    const norm = (s: string) => s.replace(/\s/g, '').replace(/−/g, '-');
    const a = norm(m.answer),
      b = norm(m.expected);
    if (a !== b && a.replace(/[+-]/g, '') === b.replace(/[+-]/g, '')) return 'Знак у виразі';
    if (a !== b && a.replace(/sin|cos/g, '') === b.replace(/sin|cos/g, ''))
      return 'Синус і косинус';
    if (
      m.kind === 'assemble' &&
      m.answer.split(' ').sort().join(' ') === m.expected.split(' ').sort().join(' ')
    )
      return 'Порядок складників';
  }
  return {
    choice: 'Вибір формули',
    assemble: 'Складання формули',
    calculation: 'Обчислення',
    game: 'Ігрове завдання',
    missing: 'Відновлення пропуску',
    truth: 'Перевірка твердження',
    pairs: 'Зіставлення назв',
    builder: 'Відтворення формули',
    reverse: 'Розпізнавання формули',
    twins: 'Схожі формули',
    marathon: 'Марафон',
    lesson: 'Крок уроку',
  }[m.kind];
}
