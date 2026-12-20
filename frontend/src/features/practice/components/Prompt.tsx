import { FitFormula } from '../../../components/FitFormula';
import { resolveRelation } from '../../../engine/formulaContract';
import type { FormulaItem } from '../../../types/curriculum';
import { titleOf } from '../engine/neighbours';

export function Prompt({
  card,
  question,
  showConditions = true,
}: {
  card: FormulaItem;
  question?: string;
  showConditions?: boolean;
}) {
  const restriction = resolveRelation(card).conditions;
  return (
    <div className="pp-prompt">
      <h2 className="ui-title">{question ?? titleOf(card)}</h2>
      {showConditions && card.answerScope && <p>{card.answerScope}</p>}
      {showConditions && restriction && (
        <div className="pp-conditions" aria-label="Умови">
          {/\p{Script=Cyrillic}/u.test(restriction) && !restriction.includes('\\') ? (
            restriction
          ) : (
            <FitFormula latex={restriction} displayMode />
          )}
        </div>
      )}
    </div>
  );
}
