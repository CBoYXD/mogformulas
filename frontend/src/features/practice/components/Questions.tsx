import { Check, EyeOff, X } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import { usePracticeKeys } from '../hooks/usePracticeKeys';
import { getStudyCard } from '../../../data/curatedCatalog';
import { titleOf } from '../engine/neighbours';
import type { ChoiceTask, TruthTask } from '../engine/tasks';
import type { Attempt } from '../engine/grade';
import type { FormulaItem } from '../../../types/curriculum';
import { Prompt } from './Prompt';

export function Preview({ card, hide }: { card: FormulaItem; hide: () => void }) {
  usePracticeKeys((key) => {
    if (key !== 'Enter') return false;
    hide();
    return true;
  });
  return (
    <>
      <Prompt card={card} />
      <p className="pp-instruction">Запам’ятайте формулу. Частина запису зникне.</p>
      <div className="pp-formula pp-preview">
        <FitFormula latex={card.latex} displayMode />
      </div>
      <button type="button" className="ui-btn ui-btn-secondary" onClick={hide}>
        <EyeOff size={17} />
        Приховати зараз
      </button>
    </>
  );
}

export function Truth({
  task,
  attempt,
  answer,
}: {
  task: TruthTask;
  attempt?: Attempt;
  answer: (genuine: boolean) => void;
}) {
  usePracticeKeys((key) => {
    if (attempt || (key !== '1' && key !== '2')) return false;
    answer(key === '1');
    return true;
  });
  return (
    <>
      <Prompt card={task.card} />
      <p className="pp-instruction">Чи відповідає запис цьому правилу?</p>
      <div className="pp-formula">
        <FitFormula latex={task.shown} displayMode />
      </div>
      <div className="pp-choices pp-verdict">
        {['Правда', 'Фейк'].map((name, i) => (
          <button
            key={name}
            type="button"
            disabled={!!attempt}
            aria-keyshortcuts={String(i + 1)}
            data-result={
              attempt
                ? task.genuine === (i === 0)
                  ? 'hit'
                  : attempt.answer === name
                    ? 'miss'
                    : 'other'
                : undefined
            }
            onClick={() => answer(i === 0)}
          >
            <kbd aria-hidden="true">{i + 1}</kbd>
            {i === 0 ? <Check size={23} /> : <X size={23} />} {name}
          </button>
        ))}
      </div>
    </>
  );
}

export function Choices({
  task,
  attempt,
  answer,
}: {
  task: ChoiceTask;
  attempt?: Attempt;
  answer: (index: number) => void;
}) {
  const reverse = task.mode === 'reverse';
  const twins = task.mode === 'twins';
  usePracticeKeys((key) => {
    if (attempt || !/^[1-4]$/.test(key) || !task.options[Number(key) - 1]) return false;
    answer(Number(key) - 1);
    return true;
  });
  return (
    <>
      <Prompt
        card={task.card}
        question={task.question}
        showConditions={task.variant !== 'condition'}
      />
      {reverse ? (
        <div className="pp-formula">
          <FitFormula latex={task.card.latex} displayMode />
        </div>
      ) : (
        <p className="pp-instruction">
          {twins
            ? task.personal
              ? 'Ви вже плутали ці записи. Який підходить до назви?'
              : 'Обидві формули справжні. Яка з них відповідає назві?'
            : 'Виберіть правильний запис формули.'}
        </p>
      )}
      <div className={'pp-choices' + (twins ? ' pp-twins' : '') + (reverse ? ' pp-textual' : '')}>
        {task.options.map(({ value, formulaId }, i) => {
          const card = getStudyCard(formulaId);
          const result = attempt
            ? i === task.correct
              ? 'hit'
              : attempt.answer === value
                ? 'miss'
                : 'other'
            : undefined;
          return (
            <button
              key={i}
              type="button"
              disabled={!!attempt}
              data-result={result}
              onClick={() => answer(i)}
              aria-keyshortcuts={String(i + 1)}
            >
              <kbd aria-hidden="true">{i + 1}</kbd>
              <span className="pp-choice-body">
                {reverse ? value : <FitFormula latex={value} displayMode />}
                {twins && card && attempt && <span>{titleOf(card)}</span>}
              </span>
              {result === 'hit' && <Check size={18} aria-label="Правильна відповідь" />}
              {result === 'miss' && <X size={18} aria-label="Помилка" />}
            </button>
          );
        })}
      </div>
    </>
  );
}
