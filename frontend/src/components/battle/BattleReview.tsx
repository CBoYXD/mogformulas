import { FORMULA_MAP } from '../../data/formulas';
import type { BattleView } from '../../types/battle';
import { BattleMath } from './BattleMath';
import { battleMistakes } from './battlePresenter';

export interface ReviewLinks {
  onCourse?: (topicId: string, formulaId: string) => void;
  onReview?: (ids: string[]) => void;
  onAsk?: (question: string, id?: string, context?: string) => void;
}
export function BattleReview({
  battle,
  onCourse,
  onReview,
  onAsk,
}: ReviewLinks & { battle: BattleView }) {
  const missed = battleMistakes(battle);
  if (!missed.length) return null;
  const vault = battle.mode === 'treasure' && battle.format === 'duel';
  const toReview =
    vault || battle.settings
      ? Array.from(
          new Set(
            missed.flatMap(({ corrected, formulaId }) =>
              !corrected && formulaId && Object.hasOwn(FORMULA_MAP, formulaId) ? [formulaId] : [],
            ),
          ),
        )
      : [];

  return (
    <section className="ui-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="ui-heading">Розбір помилок · {missed.length}</h3>
        {onReview && toReview.length > 0 && (
          <button
            type="button"
            className="ui-link text-sm text-mark"
            onClick={() => onReview(toReview)}
          >
            Повторити невивчені · {toReview.length}
          </button>
        )}
      </div>
      {missed.map(({ stem, given, expected, formulaId, secondChoice, corrected }, index) => {
        const card =
          formulaId && Object.hasOwn(FORMULA_MAP, formulaId) ? FORMULA_MAP[formulaId] : undefined;
        const text =
          stem +
          '\nВаша відповідь: ' +
          (given ?? 'немає') +
          (secondChoice ? ' · Друга спроба: ' + secondChoice : '') +
          ' · Правильна відповідь: ' +
          expected;
        return (
          <details className="border-t border-hair pt-3" key={index}>
            <summary className="cursor-pointer text-sm">
              <BattleMath text={stem} />
              {corrected && <span className="ml-2 text-good">✓ Виправлено</span>}
            </summary>
            <div className="grid gap-3 mt-3 sm:grid-cols-2">
              <div className="ui-card p-3 min-w-0">
                <span className="block text-sm text-bad mb-1">Ваша відповідь</span>
                <BattleMath text={given ?? 'Час вичерпано'} />
                {secondChoice && (
                  <>
                    <span className="mt-3 mb-1 block text-sm text-bad">Друга спроба</span>
                    <BattleMath text={secondChoice} />
                  </>
                )}
              </div>
              <div className="ui-card p-3 min-w-0">
                <span className="block text-sm text-good mb-1">Правильна відповідь</span>
                <BattleMath text={expected} />
              </div>
            </div>
            {card && <p className="mt-3 text-sm">{card.errorHint || card.intuition}</p>}
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              {card && onCourse && (
                <button
                  className="ui-link"
                  type="button"
                  onClick={() => onCourse(card.topicId, card.id)}
                >
                  До уроку
                </button>
              )}
              {onAsk && (
                <button
                  type="button"
                  className="ui-link text-mark"
                  onClick={() =>
                    onAsk('Поясни це завдання з дуелі крок за кроком.', card?.id, text)
                  }
                >
                  Пояснити розв’язання
                </button>
              )}
            </div>
          </details>
        );
      })}
    </section>
  );
}
