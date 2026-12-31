import { FunctionGraph } from '../../../components/graphs/FunctionGraph';
import { lessonCurve, lessonPoint } from '../../../components/graphs/functions';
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
  const graph = lessonCurve(topicId, lesson.id, example);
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
          {!example && lesson.id === 'reduction' && (
            <div className="cr-reduction-guide">
              <h2 className="cr-subtitle">1. Знак за чвертю</h2>
              <p>
                Візьміть гострий α. Для перевірки зручно уявити 30°. Знайдіть чверть усього кута й
                виберіть рядок початкової функції.
              </p>
              <table aria-label="Знаки функцій у чвертях">
                <thead>
                  <tr>
                    <th scope="col">Функція</th>
                    {['I', 'II', 'III', 'IV'].map((q) => (
                      <th key={q} scope="col">
                        {q}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['sin = y', '++−−'],
                    ['cos = x', '+−−+'],
                    ['tg, ctg', '+−+−'],
                  ].map(([name, signs]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      {[...signs].map((sign, i) => (
                        <td className={sign === '+' ? 'text-good' : 'text-bad'} key={i}>
                          {sign}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <h2 className="cr-subtitle">2. Назва за віссю</h2>
              <p>
                <strong>90° і 270°</strong> (π/2 і 3π/2) — відлік від вертикалі. Міняємо sin ↔ cos,
                tg ↔ ctg.
              </p>
              <p>
                <strong>0°, 180° і 360°</strong> (0, π і 2π) — відлік від горизонталі. Залишаємо
                назву.
              </p>
              <p>
                Знак між кутами задає лише напрям обертання. Плюс веде проти годинникової стрілки,
                мінус — за нею.
              </p>
              <details className="cr-error-detail">
                <summary>Якщо кут у радіанах або більший за оберт</summary>
                <p>
                  Порахуйте, скільки разів у куті перед ±α вміщується π/2. Непарне число чвертей
                  означає вертикаль і зміну назви. Парне — горизонталь і ту саму назву.
                </p>
                <p>
                  Наприклад, у cos(7π/2 − α) маємо сім чвертей. Відкиньте чотири, це цілий оберт.
                  Лишилося 3π/2 − α, тобто 270° − α. При гострому α це III чверть. Косинус
                  від’ємний, відлік від вертикалі, тож відповідь −sin α.
                </p>
                <p>
                  Точка на осі не належить жодній чверті. Для 90° її координати (0, 1), тому cos 90°
                  = 0, sin 90° = 1, а tg 90° не існує через ділення на нуль.
                </p>
              </details>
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
          {(lesson.id !== 'reduction' || example) && (
            <FunctionGraph
              key={lesson.id + String(example)}
              initial={graph}
              start={lessonPoint(lesson.id)}
              topic={lesson.id === 'area' ? undefined : topicId}
              expanded={!!graph && !example && level > 0}
              title={graph ? 'Графік до теми' : 'Графіки функцій'}
            />
          )}
          <div className="cr-tip">
            <strong>
              <Lightbulb size={17} />
              {example ? 'Типова помилка' : 'Як запам’ятати'}
            </strong>
            <p>{example ? lesson.caution : lesson.memory}</p>
          </div>
          {!example && (
            <div className="cr-oral">
              <h2 className="cr-subtitle">Спробуйте усно</h2>
              <p>{lesson.oral[0]}</p>
              <details>
                <summary>Звірити відповідь</summary>
                <p>{lesson.oral[1]}</p>
              </details>
            </div>
          )}
          {!example && level === 2 && (
            <p>
              <strong>Де легко помилитися. </strong>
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
