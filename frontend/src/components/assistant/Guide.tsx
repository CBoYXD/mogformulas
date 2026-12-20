import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Brain,
  ChevronRight,
  Lightbulb,
  Search,
  Sparkles,
} from 'lucide-react';
import type { FormulaItem } from '../../types/curriculum';
import { MathFormula } from '../MathFormula';
import { resolveRelation } from '../../engine/formulaContract';
import { loadSrsSync } from '../../services/storage';
import { loadPlan } from '../../services/learningPlan';
import {
  memoryHint,
  recommendations,
  relatedLesson,
  searchGuide,
} from '../../engine/assistant/studySupport';
import type { Mode } from '../../services/tutor';

interface Props {
  playerId?: string;
  formula?: FormulaItem;
  choose: (f?: FormulaItem) => void;
  discuss: (mode: Mode, question: string) => void;
  mode: Mode;
  context: string;
  connected: boolean;
}

function Card({
  f,
  discuss,
  choose,
  mode,
  context,
  connected,
}: Omit<Props, 'formula'> & { f: FormulaItem }) {
  const [quiz, setQuiz] = useState<boolean | null>(null);
  const [answer, setAnswer] = useState<number>();
  const conditions = resolveRelation(f).conditions;
  const lesson = relatedLesson(f);
  const options = quiz ? [f.wrongLatex, f.latex] : [f.latex, f.wrongLatex];
  const reviewMistake = mode === 'mistake';
  const correct = answer !== undefined && options[answer] === f.latex;
  return (
    <div className="tutor-stack">
      <div className="flex items-center justify-between gap-3">
        <button className="ui-link" onClick={() => choose()}>
          <ArrowLeft size={15} />
          Усі формули
        </button>
        <span className="ui-label">
          {f.grade} клас · {f.subject === 'math' ? 'Математика' : 'Фізика'}
        </span>
      </div>
      <h3 className="ui-heading text-lg">{f.title}</h3>
      {quiz !== null ? (
        <div className="tutor-stack">
          <p>Виберіть правильний запис. {f.answerScope}</p>
          {conditions && <MathFormula latex={conditions} />}
          {options.map((value, i) => (
            <button
              type="button"
              key={i}
              className={
                'tutor-option ' +
                (answer !== undefined
                  ? value === f.latex
                    ? 'is-right'
                    : answer === i
                      ? 'is-wrong'
                      : ''
                  : '')
              }
              onClick={() => setAnswer(i)}
              disabled={answer !== undefined}
            >
              <MathFormula latex={value} displayMode />
            </button>
          ))}
          {answer !== undefined && (
            <div aria-live="polite">
              <strong className={correct ? 'text-good' : 'text-bad'}>
                {correct ? 'Правильно.' : 'Перевірте цей крок.'}
              </strong>{' '}
              {f.errorHint}
            </div>
          )}
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() => {
              setQuiz(null);
              setAnswer(undefined);
            }}
          >
            До пояснення
          </button>
        </div>
      ) : (
        <>
          <div className="ui-formula p-3 text-center">
            <MathFormula latex={f.latex} displayMode />
            {conditions && (
              <div className="text-sm text-ink-2">
                <MathFormula latex={conditions} />
              </div>
            )}
          </div>
          <p>{f.intuition || f.detectiveClue}</p>
          {reviewMistake && context && (
            <details>
              <summary className="ui-link">Ваше завдання й відповідь</summary>
              <p className="tutor-message text-ink-2">{context}</p>
            </details>
          )}
          <div className="tutor-panel">
            <h4 className="flex items-center gap-2 mb-1 font-semibold">
              <Lightbulb size={17} className="text-mark" />
              {reviewMistake ? 'На що звернути увагу' : 'Як запам’ятати'}
            </h4>
            {reviewMistake ? f.errorHint : memoryHint(f)}
          </div>
          <details>
            <summary className="ui-link">
              {reviewMistake ? 'Як запам’ятати' : 'Типова помилка'}
              <ChevronRight size={15} />
            </summary>
            <p className="text-ink-2">{reviewMistake ? memoryHint(f) : f.errorHint}</p>
          </details>
          {lesson?.example.length ? (
            <details>
              <summary className="ui-link">
                Приклад з уроку «{lesson.title}»<ChevronRight size={15} className="shrink-0" />
              </summary>
              <ol className="tutor-week">
                {lesson.example.map(([description, formula], i) => (
                  <li key={i}>
                    {description}
                    {formula && (
                      <div className="ui-formula p-2 text-center mt-1.5">
                        <MathFormula latex={formula} displayMode />
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </details>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button className="ui-btn ui-btn-primary" onClick={() => setQuiz(Math.random() < 0.5)}>
              <Brain size={17} />
              Перевірити себе
            </button>
            <button className="ui-btn ui-btn-secondary" onClick={() => discuss(mode, '')}>
              <Sparkles size={16} />
              {connected ? 'Запитати ШІ' : 'Підключити ШІ'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function Guide(props: Props) {
  const [query, setQuery] = useState('');
  const [srs] = useState(() => loadSrsSync(props.playerId) ?? {});
  const [recommended] = useState(() =>
    recommendations(srs, Date.now(), loadPlan(props.playerId).topic),
  );
  if (props.formula) return <Card key={props.formula.id} f={props.formula} {...props} />;
  const search = Boolean(query.trim());
  const list = search ? searchGuide(query) : recommended;
  const plan = props.mode === 'plan' && !search;
  return (
    <section className="tutor-stack">
      {plan ? (
        <>
          <h3 className="ui-heading text-lg">План на 7 днів без ШІ</h3>
          <ol className="tutor-week">
            <li>
              <strong>Дні 1–2.</strong> Опрацюйте першу картку. Відтворіть формулу з пам’яті й
              пройдіть самоперевірку.
            </li>
            <li>
              <strong>Дні 3–4.</strong> Згадайте правило й спробуйте розв’язати схожу задачу.
              Додайте нові картки з добірки.
            </li>
            <li>
              <strong>Дні 5–6.</strong> Пройдіть класичне тренування, запишіть причини помилок.
            </li>
            <li>
              <strong>День 7.</strong> Повторіть добірку без підказок і порівняйте результат.
            </li>
          </ol>
        </>
      ) : (
        <>
          {props.context && (
            <div className="tutor-panel tutor-stack">
              <h3 className="ui-heading">Ваше завдання</h3>
              <p className="tutor-message">{props.context}</p>
              <button className="ui-link text-mark" onClick={() => props.discuss(props.mode, '')}>
                <Sparkles size={16} />
                Розібрати з ШІ
              </button>
            </div>
          )}
          <div>
            <h3 className="ui-heading text-lg">Яку формулу розберемо?</h3>
            <p className="ui-intro mt-1">
              Пояснення, поради для запам’ятовування й самоперевірка працюють без ключа.
            </p>
          </div>
          <div className="relative">
            <Search size={17} className="absolute left-3 top-3 text-ink-3" />
            <input
              type="search"
              className="ui-input !pl-10"
              placeholder="Косинус, закон Ома…"
              value={query}
              aria-label="Знайти формулу"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </>
      )}
      <div>
        <p className="ui-label mb-2">
          {search
            ? 'Результати пошуку'
            : list.some((f) => srs[f.id]?.lastReviewedAt)
              ? 'Рекомендовано для повторення'
              : 'Спробуйте ці формули'}
        </p>
        <div className="tutor-list">
          {list.map((f) => (
            <button key={f.id} onClick={() => props.choose(f)}>
              <span>{f.title}</span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
        {!list.length && <p className="text-ink-2">Спробуйте інше слово або скоротіть запит.</p>}
      </div>
      <button className="ui-link text-mark" onClick={() => props.discuss(props.mode, '')}>
        <Sparkles size={16} />
        {props.connected ? 'Поставити власне запитання' : 'Налаштувати ШІ-репетитора'}
        <ArrowUpRight size={14} />
      </button>
    </section>
  );
}
