import type { FormulaItem } from '../types/curriculum';
import { ALL_FORMULAS } from '../data/formulas';
import type { Rng } from './prng';
import { splitConditionLatex } from './conditionLatex';
import { answerKey, isDistractorCandidate, resolveRelation } from './formulaContract';

/** Which card field a choice option shows: the full statement or the right-hand side only. */
type OptionField = 'latex' | 'rhs';

/**
 * Candidate cards in preference order. The first three groups are shuffled eagerly, exactly as
 * before this change, so seeds keep their random stream. The cross-subject group is shuffled only
 * if the earlier groups do not supply enough eligible cards; that draw happens lazily.
 */
function* candidateOrder(
  target: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  universe: FormulaItem[] = ALL_FORMULAS,
): Generator<FormulaItem> {
  const notTarget = (f: FormulaItem) => f.id !== target.id;
  const sameSubject = pool.filter((f) => notTarget(f) && f.subject === target.subject);
  const sameTopic = sameSubject.filter((f) => f.topicId === target.topicId);
  const sameSubjectAll = universe.filter((f) => notTarget(f) && f.subject === target.subject);
  const topicDraw = rng.shuffle(sameTopic);
  const subjectDraw = rng.shuffle(sameSubject);
  const globalDraw = rng.shuffle(sameSubjectAll);
  yield* topicDraw;
  yield* subjectDraw;
  yield* globalDraw;
  const otherSubject = universe.filter((f) => f.subject !== target.subject);
  yield* rng.shuffle(otherSubject);
}

/** Eligible distractor cards for token-level assembly. */
export function pickDistractorFormulas(
  target: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  count: number,
): FormulaItem[] {
  const picked: FormulaItem[] = [];
  const usedKeys = new Set<string>();
  for (const c of candidateOrder(target, pool, rng)) {
    if (picked.length >= count) break;
    if (!isDistractorCandidate(target, c)) continue;
    const key = answerKey(c.latex);
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    picked.push(c);
  }
  return picked;
}

export function cardLabel(card: FormulaItem, field: OptionField): string {
  return field === 'latex' ? card.latex : card.rhsTokens.join(' ');
}

/** Right-hand side of a vetted statement, used when the statement is offered as a fragment. */
function rhsOfStatement(statement: string): string {
  const at = statement.indexOf('=');
  return at >= 0 ? statement.slice(at + 1).trim() : statement;
}

/**
 * Wrong options for a choice task. Eligible catalog cards come first, then the target's vetted
 * wrong statements when `allowVetted` is set. Labels equal to the correct option, or to the
 * target's authored wrong statement, are never returned. Returns fewer than `count` labels when no
 * eligible source remains; callers must not pad with unreviewed text. In find-error mode,
 * true alternatives include their own conditions, split into readable lines.
 */
export function pickDistractorLabels(
  target: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  count: number,
  field: OptionField,
  allowVetted: boolean,
  universe: FormulaItem[] = ALL_FORMULAS,
  includeConditions = false,
  preferred: readonly string[] = [],
): string[] {
  const used = new Set<string>([answerKey(cardLabel(target, field))]);
  if (field === 'rhs') for (const alias of target.rhsAliases ?? []) used.add(answerKey(alias));
  if (field === 'latex') used.add(answerKey(target.wrongLatex));
  const picked: string[] = [];
  const take = (label: string, conditions?: string): void => {
    const key = answerKey(label);
    if (used.has(key)) return;
    used.add(key);
    picked.push(
      conditions
        ? `\\begin{gathered}${label}\\\\ \\text{за умови}\\\\ ${splitConditionLatex(conditions).join('\\\\ ')}\\end{gathered}`
        : label,
    );
  };

  // Reserve one place for a familiar error. History chooses an eligible card, never the
  // displayed text. The normal alias, scope and duplicate checks still apply.
  for (const label of preferred) {
    const prior = universe.find(
      (card) => cardLabel(card, field) === label && isDistractorCandidate(target, card),
    );
    if (prior)
      take(
        cardLabel(prior, field),
        includeConditions && field === 'latex' ? resolveRelation(prior).conditions : undefined,
      );
    else if (allowVetted) {
      const authored = target.vettedWrong?.find(
        (wrong) => (field === 'latex' ? wrong : rhsOfStatement(wrong)) === label,
      );
      if (authored) take(field === 'latex' ? authored : rhsOfStatement(authored));
    }
    if (picked.length) break;
  }
  for (const c of candidateOrder(target, pool, rng, universe)) {
    if (picked.length >= count) break;
    if (isDistractorCandidate(target, c)) {
      take(
        cardLabel(c, field),
        includeConditions && field === 'latex' ? resolveRelation(c).conditions : undefined,
      );
    }
  }
  if (allowVetted) {
    for (const vetted of target.vettedWrong ?? []) {
      if (picked.length >= count) break;
      take(field === 'latex' ? vetted : rhsOfStatement(vetted));
    }
  }
  return picked.slice(0, count);
}
