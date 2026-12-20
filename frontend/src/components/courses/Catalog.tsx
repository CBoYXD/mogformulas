import { useCourseCatalog } from '../../features/lessons/hooks/useCourseCatalog';
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight, History, Search } from 'lucide-react';
import { CirclePlot } from './AngleLab';
import { IntegralPlot } from './CalculusLab';
import {
  COURSES,
  courseMap,
  formulaCount,
  lessonCount,
  ukCount,
} from '../../data/courses/curriculum';
import { completion, type CourseProgress, type Position } from '../../engine/progress/lessons';

const groups = [
  ['Алгебра й початки аналізу', 'alg-'],
  ['Геометрія', 'geo-'],
  ['Фізика', 'phy-'],
];
const categories = [
  ['all', 'Усі'],
  ['math', 'Математика'],
  ['physics', 'Фізика'],
  ['started', 'Розпочаті'],
];
const highlighted = [
  {
    topicId: 'alg-trig-adv',
    lessonId: 'double-cos',
    subtitle: 'Поверніть точку на одиничному колі та виведіть три форми тотожності.',
  },
  {
    topicId: 'alg-integ',
    lessonId: 'method',
    subtitle: 'Розберіть суму, добуток і складену функцію. Потренуйтеся вибирати перший крок.',
  },
];

function Spotlight({ show }: { show: (place: Position) => void }) {
  return (
    <div className="cr-featured">
      {highlighted.map((place, i) => {
        const course = courseMap.get(place.topicId)!;
        const lesson = course.lessons.find((l) => l.id === place.lessonId)!;
        return (
          <button
            type="button"
            key={course.id}
            onClick={() => show({ ...place, section: 'explain' })}
          >
            <span className="cr-feature-copy">
              <span className="cr-tag">{i ? 'Інтеграли' : 'Тригонометрія'}</span>
              <strong>{lesson.title}</strong>
              <span className="cr-feature-summary">{place.subtitle}</span>
              <span className="cr-feature-go">
                До уроку <ArrowRight size={16} />
              </span>
            </span>
            <span aria-hidden="true" className="cr-feature-graphic">
              {i ? <IntegralPlot /> : <CirclePlot angle={51} ratio={2} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Catalog({
  progress,
  show,
}: {
  progress: CourseProgress;
  show: (position: Position) => void;
}) {
  const {
    filter,
    setFilter,
    query,
    setQuery,
    last,
    resumeLesson,
    resume,
    due,
    completed,
    total,
    reviewing,
    matches,
  } = useCourseCatalog(progress);
  return (
    <>
      <header className="cr-catalog-head">
        <div>
          <h1 className="ui-title ui-page-title">Курси</h1>
          <p>Математика та фізика · 7–11 класи</p>
        </div>
        <span>
          <BookOpen size={17} />
          {completed
            ? 'Уроків пройдено · ' + completed + ' / ' + total
            : ukCount(COURSES.length, 'курс', 'курси', 'курсів') + ' · ' + lessonCount(total)}
        </span>
      </header>
      {reviewing && (
        <button
          type="button"
          className="cr-resume"
          onClick={() =>
            show({ topicId: reviewing.course.id, lessonId: reviewing.lesson.id, section: 'check' })
          }
        >
          <History size={21} />
          <span>
            <small>Час повторити · {lessonCount(due.length)}</small>
            <strong>{reviewing.lesson.title}</strong>
          </span>
          <ArrowRight size={19} />
        </button>
      )}
      {last && resume && resumeLesson && (
        <button type="button" className="cr-resume" onClick={() => show(resume)}>
          <BookOpen size={21} />
          <span>
            <small>Продовжити · {last.course.title}</small>
            <strong>{resumeLesson.title}</strong>
          </span>
          <ArrowRight size={19} />
        </button>
      )}
      {!query && filter === 'all' && <Spotlight show={show} />}
      <div className="cr-filters">
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="Пошук курсів, уроків і формул"
            placeholder="Знайти курс, урок або формулу"
            className="ui-input"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <div role="group" aria-label="Відбір курсів" className="ui-segment-track">
          {categories.map(([value, label]) => (
            <button
              className="ui-choice"
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {!matches.length && (
        <div className="cr-empty">
          <p>
            {filter === 'started' && !query
              ? 'Тут з’являться розпочаті курси.'
              : 'За цим запитом курсів не знайдено.'}
          </p>
          <button
            type="button"
            className="ui-link"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            Усі курси <ArrowRight size={16} />
          </button>
        </div>
      )}
      {groups.map(([heading, prefix]) => {
        const shown = matches.filter((item) => item.course.id.startsWith(prefix));
        if (!shown.length) return null;
        return (
          <section className="cr-group" key={prefix}>
            <h2 className="cr-subtitle">
              {heading}
              <span>{shown.length}</span>
            </h2>
            <div className="cr-tiles">
              {shown.map(({ course, detail, position }, idx) => {
                const done = completion(course, progress);
                return (
                  <button
                    type="button"
                    data-testid={'course-' + course.id}
                    key={course.id}
                    onClick={() => show(position)}
                  >
                    <span className="cr-tile-meta">
                      <span className="inline-flex items-center gap-2">
                        <span className="font-mono text-xs text-ink-3 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{course.grades}</span>
                      </span>
                      {done === course.lessons.length ? (
                        <CheckCircle2 size={16} color="var(--cr-green)" />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                    </span>
                    <strong>{course.title}</strong>
                    {detail && <span className="cr-match">{detail}</span>}
                    <span className="cr-meta">
                      {done
                        ? done + ' / ' + course.lessons.length + ' пройдено'
                        : lessonCount(course.lessons.length)}{' '}
                      · {formulaCount(course.formulas.length)}
                    </span>
                    {done > 0 && (
                      <progress
                        aria-label="Пройдено уроків"
                        value={done}
                        max={course.lessons.length}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
