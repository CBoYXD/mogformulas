import { useState } from 'react';
import { ArrowRight, Lightbulb, MessageCircle, PlayCircle } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import { StepChecker } from '../../../components/assistant/StepChecker';
import { drills } from '../../../data/courses/expressionDrills';
import { mainFormula } from '../../../data/courses/curriculum';
import { lessonKey } from '../../../engine/progress/lessons';
import type { AskHandler, Lesson, LessonStep } from '../../../data/courses/model';
import { Lab } from './Lab';

function Steps({ steps, all = false }: { steps: LessonStep[]; all?: boolean }) {
  const [open, setOpen] = useState(1);
  const count = all ? steps.length : open;
  return (
    <div className="cr-steps">
      <ol aria-live="polite">
        {steps.slice(0, count).map(([copy, math], i) => (
          <li key={i}>
            <span>{i + 1}</span>
            <div>
              <p>{copy}</p>
              {math && (
                <div className="cr-step-math">
                  <FitFormula latex={math} displayMode />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {count < steps.length && (
        <div className="cr-actions">
          <button
            className="ui-btn ui-btn-secondary"
            type="button"
            onClick={() => setOpen(count + 1)}
          >
            Наступний крок · {count + 1}/{steps.length}
          </button>
          <button className="ui-link" type="button" onClick={() => setOpen(steps.length)}>
            Розкрити всі
          </button>
        </div>
      )}
    </div>
  );
}

export function Explain({
  topicId,
  lesson,
  example,
  onAsk,
  next,
  level,
  changeLevel,
}: {
  topicId: string;
  lesson: Lesson;
  example: boolean;
  onAsk: AskHandler;
  next: () => void;
  level: number;
  changeLevel: (n: number) => void;
}) {
  const formula = mainFormula(lesson);
  const drill = example && drills[lessonKey(topicId, lesson.id)];
  const question =
    'Урок «' +
    lesson.title +
    '». ' +
    lesson.rule +
    '. ' +
    (example
      ? 'Поясни кроки на цьому прикладі. ' +
        lesson.task.join(' ') +
        ' ' +
        lesson.example.map((step) => step.join(' ')).join(' ')
      : 'Поясни правило простими словами та дай завдання, щоб я самостійно його відновив.');
  return (
    <>
      <div className={'cr-explain' + (lesson.diagram && !example ? ' cr-with-lab' : '')}>
        <div className="cr-flow">
          {!example && (
            <div className="cr-levels" role="group" aria-label="Рівень пояснення">
              {['Коротко', 'Крок за кроком', 'Докладно'].map((text, i) => (
                <button
                  key={text}
                  type="button"
                  aria-pressed={level === i}
                  onClick={() => changeLevel(i)}
                >
                  {text}
                </button>
              ))}
            </div>
          )}
          {example ? (
            <>
              <h2 className="cr-subtitle">Задача</h2>
              <p className="cr-lead">{lesson.task[0]}</p>
              {lesson.task[1] && (
                <div className="cr-rule">
                  <FitFormula displayMode latex={lesson.task[1]} />
                </div>
              )}
              <h2 className="cr-subtitle">Розв’язання</h2>
            </>
          ) : (
            <p className="cr-lead">{lesson.idea}</p>
          )}
          {!example && (
            <div className="cr-rule">
              <FitFormula latex={lesson.rule} displayMode />
            </div>
          )}
        </div>
        {!example && lesson.diagram && (
          <aside className="cr-lab" aria-label="Інтерактивна модель">
            <h2>
              <PlayCircle size={16} />
              Спробуйте
            </h2>
            <Lab diagram={lesson.diagram} lessonId={lesson.id} />
          </aside>
        )}
        <div className="cr-flow">
          {!example && level > 0 && <h2 className="cr-subtitle">Як це працює</h2>}
          {(example || level > 0) && (
            <Steps all={!example && level === 2} steps={example ? lesson.example : lesson.why} />
          )}
          <div className="cr-tip">
            <strong>
              <Lightbulb size={17} />
              {example ? 'Типова помилка' : 'Як запам’ятати'}
            </strong>
            <p>{example ? lesson.caution : lesson.memory}</p>
          </div>
          {!example && level === 2 && (
            <p>
              <strong>Перевірте себе. </strong>
              {lesson.caution}
            </p>
          )}
        </div>
      </div>
      {drill && (
        <details className="cr-exercise">
          <summary>Спробуйте самі · введіть свій вираз</summary>
          <StepChecker exercise={drill} discuss={(message) => onAsk(message, formula)} />
        </details>
      )}
      <div className="cr-actions cr-bottom">
        <button className="ui-link" type="button" onClick={() => onAsk(question, formula)}>
          <MessageCircle size={17} />
          Запитати ШІ
        </button>
        <button type="button" className="ui-btn ui-btn-gold" onClick={next}>
          {example ? 'Перевірити себе' : 'Розібрати приклад'}
          <ArrowRight size={16} />
        </button>
      </div>
    </>
  );
}
