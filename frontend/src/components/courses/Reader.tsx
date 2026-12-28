import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronRight,
  GraduationCap,
} from 'lucide-react';
import { Explain } from '../../features/lessons/components/Explanation';
import { useSlidingNav } from '../../hooks/useSlidingNav';
import { useLessonFocus } from '../../features/lessons/hooks/useLessonFocus';
import { Quiz } from './Quiz';
import { TrigTree } from '../progress/TrigTree';
import { Reference } from './Reference';
import { courseMap, positionFor } from '../../data/courses/curriculum';
import {
  completion,
  lessonKey,
  type CourseProgress,
  type Position,
  type Section,
} from '../../engine/progress/lessons';
import type { AskHandler, Course, Lesson, ReviewHandler } from '../../data/courses/model';

const sections: [Section, string][] = [
  ['explain', 'Пояснення'],
  ['example', 'Приклад'],
  ['check', 'Перевірка'],
  ['formulas', 'Формули'],
];
const followUp: Record<string, string> = {
  'alg-trig-base': 'alg-trig-adv',
  'alg-deriv': 'alg-integ',
};

interface ReaderProps {
  place: Position;
  course: Course;
  lesson: Lesson;
  progress: CourseProgress;
  show: (position?: Position, keepPosition?: boolean) => void;
  onComplete: (withoutHelp: boolean) => void;
  onRecall?: (formulaId: string) => void;
  onReview?: ReviewHandler;
  onPractice: (topicId: string, kind: 'training' | 'practice') => void;
  onAsk: AskHandler;
  level: number;
  changeLevel: (next: number) => void;
}

export function Reader({
  place,
  course,
  lesson,
  progress,
  show,
  onComplete,
  onRecall,
  onReview,
  onPractice,
  onAsk,
  level,
  changeLevel,
}: ReaderProps) {
  const index = course.lessons.indexOf(lesson);
  const selected = useLessonFocus(lesson.id);
  const nav = useSlidingNav(place.section);
  const goTo = (id: string) => show({ topicId: course.id, lessonId: id, section: 'explain' });
  const tab = (section: Section, keepPosition = false) =>
    show({ topicId: course.id, lessonId: lesson.id, section }, keepPosition);
  const practice = (
    <div className="grid gap-2">
      <button
        type="button"
        className="ui-btn ui-btn-secondary"
        onClick={() => onPractice(course.id, 'training')}
      >
        <GraduationCap size={17} />
        Тренувати тему
      </button>
      <button
        type="button"
        className="ui-btn ui-btn-secondary"
        onClick={() => onPractice(course.id, 'practice')}
      >
        <Calculator size={17} />
        Задачі з теми
      </button>
    </div>
  );
  const following = courseMap.get(followUp[course.id]);
  const next = course.lessons[index + 1];
  const review = progress.reviews[lessonKey(course.id, lesson.id)];
  return (
    <>
      <div className="cr-top">
        <button type="button" className="ui-link" onClick={() => show()}>
          <ArrowLeft size={16} />
          Усі курси
        </button>
        <ChevronRight size={14} />
        <span>{course.title}</span>
      </div>
      <div className="cr-reader">
        <aside className="cr-outline" aria-label="Зміст курсу">
          <div className="cr-outline-title">
            <span>
              <BookOpen size={16} />
              Зміст курсу
            </span>
            <span>
              {completion(course, progress)}/{course.lessons.length}
            </span>
          </div>
          <nav aria-label="Уроки">
            {course.lessons.map((l, i) => {
              const done = !!progress.reviews[lessonKey(course.id, l.id)];
              return (
                <button
                  type="button"
                  ref={l === lesson ? selected : null}
                  key={l.id}
                  data-lesson={l.id}
                  aria-current={l === lesson ? 'step' : undefined}
                  data-testid={'lesson-' + l.id}
                  onClick={() => goTo(l.id)}
                >
                  <span>
                    {done ? (
                      <Check color="var(--cr-green)" aria-label="Пройдено" size={15} />
                    ) : (
                      String(i + 1).padStart(2, '0')
                    )}
                  </span>
                  {l.title}
                </button>
              );
            })}
          </nav>
          {practice}
        </aside>
        <article className="cr-article">
          <div className="cr-mobile-outline">
            <select
              value={lesson.id}
              className="ui-input"
              aria-label="Перейти до уроку"
              onChange={(e) => goTo(e.currentTarget.value)}
            >
              {course.lessons.map((l, i) => (
                <option key={l.id} value={l.id}>
                  {progress.reviews[lessonKey(course.id, l.id)] ? '✓ ' : ''}
                  {i + 1}. {l.title}
                </option>
              ))}
            </select>
          </div>
          <div className="cr-tag">
            Урок {index + 1} з {course.lessons.length}
            {lesson.advanced ? ' · Поглиблено' : ''}
            {review ? ' · Пройдено' : ''}
          </div>
          <h1 className="ui-title">{lesson.title}</h1>
          <nav ref={nav} className="cr-tabs" aria-label="Розділи уроку">
            {sections.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-current={place.section === id ? 'page' : undefined}
                onClick={() => tab(id, true)}
              >
                <span className="nav-marker" aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>
          <div className="cr-content" key={lessonKey(course.id, lesson.id) + '/' + place.section}>
            {place.section === 'check' ? (
              <Quiz
                lesson={lesson}
                onAsk={onAsk}
                onReview={onReview}
                onComplete={onComplete}
                onNext={next ? () => goTo(next.id) : undefined}
                due={review?.due}
              />
            ) : place.section === 'formulas' ? (
              <Reference
                course={course}
                lesson={lesson}
                formulaId={place.formulaId}
                select={(id) => show(positionFor(course.id, id))}
                onAsk={onAsk}
                onReview={onReview}
                onRecall={onRecall}
                onReturn={() => tab('explain')}
              />
            ) : (
              <Explain
                topicId={course.id}
                lesson={lesson}
                example={place.section === 'example'}
                onAsk={onAsk}
                next={() => tab(place.section === 'example' ? 'check' : 'example')}
                level={level}
                changeLevel={changeLevel}
              />
            )}
          </div>
          {course.id.startsWith('alg-trig-') && (
            <TrigTree
              key={lesson.id}
              lessonId={lesson.id}
              onLesson={(topicId, lessonId) => show({ topicId, lessonId, section: 'explain' })}
            />
          )}
          <div className="cr-actions cr-pager">
            {index > 0 && (
              <button
                className="ui-link"
                type="button"
                onClick={() => goTo(course.lessons[index - 1].id)}
              >
                <ArrowLeft size={16} />
                Попередній урок
              </button>
            )}
            {next ? (
              <button className="ui-link" type="button" onClick={() => goTo(next.id)}>
                Наступний урок <ArrowRight size={16} />
              </button>
            ) : following ? (
              <button
                className="ui-link"
                type="button"
                onClick={() => show(positionFor(following.id))}
              >
                Далі · {following.title}
                <ArrowRight size={16} />
              </button>
            ) : (
              <button className="ui-link" type="button" onClick={() => show()}>
                До інших курсів <ArrowRight size={16} />
              </button>
            )}
          </div>
          <div className="cr-mobile-practice">{practice}</div>
        </article>
      </div>
    </>
  );
}
