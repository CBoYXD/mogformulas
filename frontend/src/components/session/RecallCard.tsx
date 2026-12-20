import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, RotateCcw } from 'lucide-react';
import { Scratchpad } from '../assistant/Scratchpad';
import '../assistant/assistant.css';
import { FORMULA_MAP } from '../../data/formulas';
import type { GameTask } from '../../types/curriculum';
import { FitFormula } from '../FitFormula';
import { MathConditions } from '../MathFormula';
import type { AnswerFeedback } from './types';

interface Props {
  task: GameTask;
  feedback: AnswerFeedback | null;
  onRate: (ok: boolean) => void;
  onAssemble: () => void;
  onNext: () => void;
}

/** The drawing stays on this card. Only the learner's own assessment enters progress. */
export default function RecallCard({ task, feedback, onAssemble, onRate, onNext }: Props) {
  const [shown, setShown] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  const card = task.formulaId ? FORMULA_MAP[task.formulaId] : undefined;
  useLayoutEffect(() => {
    if (shown) result.current?.scrollIntoView({ block: 'nearest' });
  }, [shown]);
  return (
    <section className="space-y-4 sm:mt-4">
      <h2 className="ui-title text-xl normal-case sm:text-3xl">{task.title}</h2>
      <p className="text-ink-2">
        Запишіть формулу з пам’яті тут або в зошиті. Потім звірте свій запис зі зразком.{' '}
        {card?.answerScope}
      </p>
      {task.lhsLatex && (
        <div className="ui-formula p-2 text-xl">
          <FitFormula latex={task.lhsLatex} displayMode />
        </div>
      )}
      {task.conditionLatex && (
        <div className="text-center text-ink-2">
          Умови · <MathConditions latex={task.conditionLatex} />
        </div>
      )}
      <Scratchpad />
      {!shown ? (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => setShown(true)}>
            <Eye size={18} />
            Звірити зі зразком
          </button>
          <button type="button" className="ui-link" onClick={onAssemble}>
            Зібрати з блоків
          </button>
        </div>
      ) : (
        <div className="ui-notice space-y-3 p-4" ref={result} aria-live="polite">
          <p className="ui-label">Зразок для самоперевірки</p>
          {task.answerDisplayLatex && (
            <div className="text-xl">
              <FitFormula latex={task.answerDisplayLatex} displayMode />
            </div>
          )}
          <p className="text-ink-2">{card?.errorHint || task.explanation}</p>
          {feedback ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <strong>{feedback.correct ? 'Відтворено з пам’яті' : 'Додано до повторення'}</strong>
              <button type="button" className="ui-btn ui-btn-primary" onClick={onNext}>
                Далі
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button type="button" className="ui-btn ui-btn-primary" onClick={() => onRate(true)}>
                <Check size={16} />
                Збігається
              </button>
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                onClick={() => onRate(false)}
              >
                <RotateCcw size={16} />
                Треба повторити
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
