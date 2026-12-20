import type { GameTask } from '../../../types/curriculum';
import type { Rng } from '../../../engine/prng';
import type { ProblemSpec } from './model';

function uniqueDistractors(correct: string, candidates: string[], rng: Rng): string[] {
  const out: string[] = [];
  const seen = new Set<string>([correct.trim()]);
  for (const c of candidates) {
    const trimmed = c.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length === 3) return out;
  }
  const base = Number.isFinite(Number(correct)) ? Number(correct) : 12;
  const offsets = [1, -1, 2, -2, 4, -4, 5, 10, 3, -3, 6, 8];
  for (const off of rng.shuffle(offsets)) {
    const cand = String(Math.round((base + off) * 100) / 100);
    if (!seen.has(cand)) {
      seen.add(cand);
      out.push(cand);
      if (out.length === 3) return out;
    }
  }
  let k = 1;
  while (out.length < 3) {
    const cand = `${correct} (${k++})`;
    if (!seen.has(cand)) {
      seen.add(cand);
      out.push(cand);
    }
  }
  return out;
}

function makeMcqOptions(
  rng: Rng,
  correct: string,
  distractorCandidates: string[],
  isLatex = false,
) {
  const wrongs = uniqueDistractors(correct, distractorCandidates, rng);
  return rng.shuffle([
    { id: 'correct', label: correct, isLatex },
    ...wrongs.map((label, i) => ({ id: `d-${i}`, label, isLatex })),
  ]);
}

export function specToGameTask(
  spec: ProblemSpec,
  rng: Rng,
  idx: number,
  timeLimitSec = 25,
): GameTask {
  const answer = spec.numericAnswer ?? spec.answer;
  const fields = {
    id: `prob-${idx}-${spec.id}`,
    formulaId: spec.formulaId,
    topicId: spec.topicId,
    subject: spec.subject,
    difficulty: spec.difficulty,
    title: spec.title,
    questionText: spec.questionText,
    explanation: spec.explanation,
    answerDisplayLatex: spec.promptLatex ? spec.promptLatex.replace(/\?/g, answer) : undefined,
    timeLimitSec,
  };
  if (spec.numericAnswer !== undefined) {
    return {
      ...fields,
      kind: 'terminal_ddos',
      numericPromptLatex: spec.promptLatex,
      expectedNumeric: answer,
    };
  }
  return {
    ...fields,
    kind: 'tower_quiz',
    lhsLatex: spec.promptLatex,
    options: makeMcqOptions(rng, answer, spec.distractors ?? [], Boolean(spec.isLatex)),
    correctOptionId: 'correct',
  };
}
