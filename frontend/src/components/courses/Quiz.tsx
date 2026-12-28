import { ArrowRight, Check, CircleAlert, Lightbulb, MessageCircle, RefreshCw } from 'lucide-react';
import { FitFormula } from '../FitFormula';
import { displayedAnswer } from '../../features/lessons/engine/quiz';
import { useLessonQuiz, type QuizInputs } from '../../features/lessons/hooks/useLessonQuiz';

interface QuizProps extends QuizInputs {
  onNext?: () => void;
  due?: number;
}

export function Quiz(props: QuizProps) {
  const { lesson, onNext, due } = props;
  const {
    index,
    typed,
    picked,
    hint,
    invalid,
    solved,
    independent,
    title,
    q,
    correct,
    count,
    last,
    options,
    answer,
    ask,
    retry,
    edit,
    next,
    showHint,
    solve,
  } = useLessonQuiz(props);
  return (
    <section className="cr-quiz">
      <div className="cr-dots" aria-hidden="true">
        {lesson.quiz.map((v, i) => (
          <span
            key={v.prompt + i}
            data-current={i === index}
            data-passed={i < index || (i === index && correct)}
          />
        ))}
      </div>
      <div className="ui-label">
        Крок {index + 1} з {count}
      </div>
      <h2 className="cr-subtitle" ref={title} tabIndex={-1}>
        {q.prompt}
      </h2>
      {q.math && (
        <div className="cr-rule">
          <FitFormula displayMode latex={q.math} />
        </div>
      )}
      {options ? (
        <div className="cr-options">
          {options.map((value, i) => (
            <button
              key={value}
              type="button"
              className="cr-option"
              aria-keyshortcuts={String(i + 1)}
              data-state={picked === value ? (correct ? 'right' : 'wrong') : undefined}
              disabled={correct}
              onClick={() => answer(value)}
            >
              <span>{i + 1}</span>
              <FitFormula latex={value} displayMode />
            </button>
          ))}
        </div>
      ) : (
        <form
          className="cr-input-row"
          onSubmit={(event) => {
            event.preventDefault();
            answer(typed);
          }}
        >
          <input
            aria-label="Числова відповідь"
            aria-invalid={invalid}
            maxLength={48}
            className="ui-input"
            placeholder="Число або дріб, як-от −2/3"
            autoComplete="off"
            readOnly={correct}
            value={typed}
            onChange={(e) => edit(e.currentTarget.value)}
          />
          <button
            type="submit"
            className="ui-btn ui-btn-primary"
            disabled={!typed.trim() || correct}
          >
            Перевірити
          </button>
        </form>
      )}
      {invalid && (
        <p role="alert" className="text-bad">
          Введіть число або дріб із ненульовим знаменником.
        </p>
      )}
      <div aria-live="polite">
        {picked !== undefined ? (
          <div className="cr-feedback" data-ok={correct}>
            <strong>
              {correct ? <Check size={18} /> : <CircleAlert size={18} />}
              {correct ? 'Правильно' : 'Спробуйте ще раз'}
            </strong>
            <p>{correct || solved ? q.explanation : q.hint}</p>
            {!correct &&
              (solved ? (
                <div className="cr-step-math">
                  <FitFormula displayMode latex={displayedAnswer(q)} />
                </div>
              ) : (
                <button type="button" className="ui-link" onClick={solve}>
                  Показати розв’язання
                </button>
              ))}
          </div>
        ) : hint ? (
          <p className="cr-hint">{q.hint}</p>
        ) : null}
      </div>
      <div className="cr-actions">
        {picked === undefined && !hint && (
          <button type="button" className="ui-link" onClick={showHint}>
            <Lightbulb size={16} />
            Підказка
          </button>
        )}
        <button type="button" className="ui-link" onClick={ask}>
          <MessageCircle size={16} />
          Запитати ШІ
        </button>
        {correct && !last && (
          <button type="button" className="ui-btn ui-btn-gold" onClick={next}>
            Далі <ArrowRight size={16} />
          </button>
        )}
      </div>
      {correct && last && (
        <div className="cr-summary" role="status">
          <h3 className="cr-subtitle">Урок пройдено</h3>
          <p>
            Без підказок із першої спроби — {independent} з {count}.
            {due
              ? ' Повторення ' +
                new Intl.DateTimeFormat('uk-UA', {
                  day: 'numeric',
                  month: 'long',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(due) +
                '.'
              : ''}
          </p>
          <div className="cr-actions">
            <button type="button" className="ui-link" onClick={retry}>
              <RefreshCw size={16} />
              Спробувати знову
            </button>
            {onNext && (
              <button type="button" className="ui-btn ui-btn-gold" onClick={onNext}>
                Наступний урок <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
