import { CORE_FORMULA_MAP } from '../../../data/curatedCatalog';
import type { MinuteState } from '../types';

/** Unknown historical labels remain readable, but aren't valid course or repeat links. */
export function minuteMistakes(state: Pick<MinuteState, 'prompt' | 'reviews'>) {
  const missed = new Set<string>();
  const corrections = state.prompt
    ? []
    : state.reviews
        .filter((q) => q.given !== q.expected)
        .map((q) => {
          const formula =
            q.formulaId && Object.hasOwn(CORE_FORMULA_MAP, q.formulaId)
              ? CORE_FORMULA_MAP[q.formulaId]
              : undefined;
          if (formula) missed.add(formula.id);
          return { ...q, formula };
        });
  return { missed: Array.from(missed), corrections };
}
