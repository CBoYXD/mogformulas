import { CardGraph } from '../graphs/FunctionGraph';
import { useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  MessageCircle,
  PenLine,
  RotateCcw,
} from 'lucide-react';
import { FORMULA_MAP } from '../../data/formulas';
import { FitFormula } from '../FitFormula';
import { MathFormula } from '../MathFormula';
import type { FormulaItem } from '../../types/curriculum';
import type { AskHandler, Course, Lesson, ReviewHandler } from '../../data/courses/model';
import { Quiz } from './Quiz';
import { choose } from '../../data/courses/model';
import { mainFormula } from '../../data/courses/curriculum';

function Memory({
  card,
  onAsk,
  onRecall,
  onReview,
}: {
  card: FormulaItem;
  onAsk: AskHandler;
  onRecall?: (formulaId: string) => void;
  onReview?: ReviewHandler;
}) {
  const [stage, setStage] = useState<'rest' | 'recall' | 'choose' | 'done'>('rest');
  const [mistake, setMistake] = useState(false);
  const hasErrorExample = Boolean(card.wrongLatex && card.wrongLatex !== card.latex);
  if (stage === 'recall')
    return (
      <div className="cr-flow">
        <h3 className="cr-subtitle">Відтворіть формулу з пам’яті</h3>
        <p>{card.detectiveClue}</p>
        <p>
          Спробуйте записати формулу на аркуші та звірити зі зразком. Або проговоріть її вголос і
          виберіть правильний запис.
        </p>
        <div className="cr-actions">
          {onRecall && (
            <button
              className="ui-btn ui-btn-gold"
              type="button"
              onClick={() => {
                setStage('rest');
                onRecall(card.id);
              }}
            >
              <PenLine size={16} /> Записати від руки
            </button>
          )}
          <button
            className="ui-btn ui-btn-secondary"
            type="button"
            onClick={() => setStage('choose')}
          >
            Показати варіанти <ArrowRight size={16} />
          </button>
          <button className="ui-link" type="button" onClick={() => setStage('rest')}>
            До формули
          </button>
        </div>
      </div>
    );
  if (stage === 'choose') {
    const question = choose(
      'Який запис правильний?',
      '',
      card.latex,
      [card.wrongLatex],
      card.errorHint,
      card.intuition,
      card.id,
    );
    return (
      <Quiz
        lesson={{ title: card.title, quiz: [question] }}
        onAsk={onAsk}
        onReview={(...args) => {
          setMistake(!args[1]);
          onReview?.(...args);
        }}
        onComplete={() => setStage('done')}
      />
    );
  }
  return (
    <div className="cr-flow">
      {stage === 'done' && (
        <p className="cr-hint" role="status">
          {mistake
            ? 'Виправлено. Перегляньте пояснення ще раз.'
            : 'Правильно. Спробуйте пригадати наступну формулу.'}
        </p>
      )}
      <div className="cr-rule">
        <FitFormula displayMode latex={card.latex} />
      </div>
      {card.relation?.conditions && (
        <div>
          <h3 className="ui-label">Умови застосування</h3>
          <FitFormula displayMode latex={card.relation.conditions} />
        </div>
      )}
      <p>{card.intuition}</p>
      <CardGraph card={card} />
      <div className="cr-tip">
        <strong>
          <Lightbulb size={17} />
          {hasErrorExample ? 'Знайдіть помилку' : 'На що звернути увагу'}
        </strong>
        {hasErrorExample ? (
          <>
            <p>Порівняйте хибний запис зі зразком угорі. Що треба виправити?</p>
            <div className="cr-false-formula">
              <FitFormula displayMode latex={card.wrongLatex} />
            </div>
            <details key={card.id} className="cr-error-detail">
              <summary>Показати розбір</summary>
              <p>{card.errorHint}</p>
            </details>
          </>
        ) : (
          <p>{card.errorHint}</p>
        )}
      </div>
      {card.variables.length > 0 && (
        <details className="cr-details">
          <summary>Позначення</summary>
          <dl className="cr-variables">
            {card.variables.map((variable, i) => (
              <div key={variable.symbol + i}>
                <dt>
                  <MathFormula latex={variable.symbol} />
                </dt>
                <dd>
                  {variable.name}
                  {variable.unit && variable.unit !== 'безрозм.' ? ' · ' + variable.unit : ''}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <div className="cr-actions">
        {hasErrorExample && (
          <button
            className="ui-btn ui-btn-secondary"
            type="button"
            onClick={() => {
              setMistake(false);
              setStage('recall');
            }}
          >
            <RotateCcw size={16} />
            Відтворити з пам’яті
          </button>
        )}
        <button
          className="ui-link"
          type="button"
          onClick={() =>
            onAsk(
              'Поясни на прикладі формулу «' +
                card.title +
                '» і допоможи її запам’ятати. Формула ' +
                card.latex,
              FORMULA_MAP[card.id] ? card.id : undefined,
            )
          }
        >
          <MessageCircle size={16} />
          Запитати ШІ
        </button>
      </div>
    </div>
  );
}

export function Reference({
  course,
  lesson,
  formulaId,
  select,
  onAsk,
  onRecall,
  onReview,
  onReturn,
}: {
  course: Course;
  lesson: Lesson;
  formulaId?: string;
  select: (formulaId: string) => void;
  onAsk: AskHandler;
  onRecall?: (formulaId: string) => void;
  onReview?: ReviewHandler;
  onReturn: () => void;
}) {
  const formulas = course.formulas;
  const main = mainFormula(lesson);
  const card =
    formulas.find((f) => f.id === formulaId) ?? formulas.find((f) => f.id === main) ?? formulas[0];
  if (!card) return null;
  const index = formulas.indexOf(card);
  return (
    <section className="cr-flow">
      <div className="cr-select-row">
        <button
          type="button"
          className="ui-icon-btn"
          aria-label="Попередня формула"
          disabled={index === 0}
          onClick={() => select(formulas[index - 1].id)}
        >
          <ChevronLeft size={18} />
        </button>
        <select
          aria-label="Формула з теми"
          className="ui-input"
          value={card.id}
          onChange={(e) => select(e.currentTarget.value)}
        >
          {formulas.map((f, i) => (
            <option key={f.id} value={f.id}>
              {i + 1}. {f.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="ui-icon-btn"
          disabled={index === formulas.length - 1}
          aria-label="Наступна формула"
          onClick={() => select(formulas[index + 1].id)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <h2 className="cr-subtitle">{card.title}</h2>
      <Memory key={card.id} card={card} onAsk={onAsk} onReview={onReview} onRecall={onRecall} />
      <button className="ui-btn ui-btn-gold" type="button" onClick={onReturn}>
        До пояснення уроку <ArrowRight size={16} />
      </button>
    </section>
  );
}
