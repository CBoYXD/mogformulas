import { BookOpen, ChevronLeft, RotateCcw, Settings2, Sparkles } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import type { PracticeSession } from '../engine/session';
import { titleOf } from '../engine/neighbours';
import { PracticeMark } from './PracticeMark';

export interface ReviewLinks {
  onReview?: (ids: string[]) => void;
  onCourse?: (topicId: string, formulaId: string) => void;
  onAsk?: (question: string, id?: string, context?: string) => void;
}

export function Results({
  state,
  replay,
  configure,
  exit,
  onReview,
  onAsk,
  onCourse,
}: ReviewLinks & {
  state: PracticeSession;
  replay: () => void;
  configure: () => void;
  exit: () => void;
}) {
  const { plan, history, durationMs } = state;
  const missed = history.filter((row) => !row.correct);
  const correct = history.length - missed.length;
  const assisted = history.filter((row) => row.evidence.hinted).length;
  const marathon = plan.mode === 'marathon';
  return (
    <div className="pp-result">
      <PracticeMark mode={plan.mode} />
      <h2 className="ui-title">
        {marathon
          ? missed.length
            ? 'Дистанцію перервано'
            : 'Усю тему пройдено без помилок'
          : missed.length
            ? 'Тренування завершено'
            : 'Усі відповіді правильні'}
      </h2>
      <strong className="pp-total">
        {correct} / {plan.total}
      </strong>
      <p>
        {marathon ? 'Безпомилкова серія' : 'Правильні відповіді'} ·{' '}
        {(durationMs / 1000).toFixed(1).replace('.', ',')} с
        {assisted > 0 && ' · З підказкою ' + assisted}
      </p>
      <div className="pp-controls">
        <button type="button" className="ui-btn ui-btn-gold" onClick={replay}>
          <RotateCcw size={16} />
          Спробувати ще
        </button>
        <button type="button" className="ui-btn ui-btn-secondary" onClick={configure}>
          <Settings2 size={16} />
          Змінити тему
        </button>
        <button type="button" className="ui-btn ui-btn-secondary" onClick={exit}>
          <ChevronLeft size={16} />
          До тренувань
        </button>
      </div>
      {!!missed.length && (
        <section className="pp-misses">
          <div>
            <h3 className="ui-heading">Розбір помилок · {missed.length}</h3>
            {onReview && (
              <button
                className="ui-link"
                type="button"
                onClick={() => onReview(missed.map((a) => a.card.id))}
              >
                Повторити помилки
              </button>
            )}
          </div>
          {missed.map((row) => (
            <details key={row.card.id}>
              <summary>{titleOf(row.card)}</summary>
              <div className="pp-mistake">
                <span>Ваша відповідь</span>
                {row.mode === 'reverse' || row.mode === 'truth' ? (
                  <p>{row.answer}</p>
                ) : (
                  <FitFormula latex={row.answer} displayMode />
                )}
                <span>Правильна відповідь</span>
                {(row.mode === 'reverse' || row.mode === 'truth') && <p>{row.expected}</p>}
                <FitFormula latex={row.card.latex} displayMode />
                <p>{row.explanation}</p>
                <footer>
                  {onCourse && (
                    <button
                      type="button"
                      className="ui-link"
                      onClick={() => onCourse(row.card.topicId, row.card.id)}
                    >
                      <BookOpen size={16} />
                      До уроку
                    </button>
                  )}
                  {onAsk && (
                    <button
                      type="button"
                      className="ui-link"
                      onClick={() =>
                        onAsk(
                          'Поясни мою помилку й запропонуй вправу на закріплення.',
                          row.card.id,
                          [
                            row.question,
                            row.promptLatex,
                            'Моя відповідь — ' + row.answer,
                            'Правильна відповідь — ' + row.expected,
                          ]
                            .filter(Boolean)
                            .join('\n'),
                        )
                      }
                    >
                      <Sparkles size={16} />
                      Пояснити помилку
                    </button>
                  )}
                </footer>
              </div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
