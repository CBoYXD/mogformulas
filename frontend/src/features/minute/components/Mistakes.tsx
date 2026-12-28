import { BattleMath } from '../../../components/battle/BattleMath';
import { minuteMistakes } from '../engine/reviews';
import type { MinuteState } from '../types';

interface Props {
  state: MinuteState;
  onAsk?: (question: string, formulaId?: string, context?: string) => void;
  onReview: (ids: string[]) => void;
  onCourse: (topic: string, id: string) => void;
}
export function Mistakes({ state, onReview, onCourse, onAsk }: Props) {
  const { corrections, missed } = minuteMistakes(state);
  return (
    <section className="ui-panel space-y-3 p-5">
      <h2 className="ui-heading text-lg">
        Правильних відповідей · {state.score} з {state.answered}
      </h2>
      <p className="text-sm text-ink-2">
        Спробу завершено. Наступна відкриється опівночі за Києвом.
      </p>
      {missed.length > 0 && (
        <button type="button" className="ui-btn ui-btn-primary" onClick={() => onReview(missed)}>
          Повторити формули · {missed.length}
        </button>
      )}
      {corrections.map((q, i) => {
        const { formula } = q;
        return (
          <details key={i} className="border-t border-hair pt-3">
            <summary className="cursor-pointer">
              <BattleMath text={q.text} />
            </summary>
            <p className="my-2 text-sm">
              <span className="text-bad">Ваш вибір · {q.given}</span> ·{' '}
              <span className="text-good">Правильно · {q.expected}</span>
            </p>
            {formula && (
              <>
                <p className="mb-2 text-sm text-ink-2">{formula.errorHint || formula.intuition}</p>
                <button
                  className="ui-link mr-4"
                  type="button"
                  onClick={() => onCourse(formula.topicId, formula.id)}
                >
                  До уроку
                </button>
              </>
            )}
            {onAsk && (
              <button
                className="ui-link text-mark"
                onClick={() =>
                  onAsk(
                    'Розбери помилку в завданні з рейтингової хвилини.',
                    formula?.id,
                    q.text + ' Вибрано ' + q.given + ', правильно ' + q.expected,
                  )
                }
              >
                Розібрати з помічником
              </button>
            )}
          </details>
        );
      })}
    </section>
  );
}
