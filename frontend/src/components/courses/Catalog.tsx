import { FunctionGraph } from '../graphs/FunctionGraph';
import { useCallback, useState } from 'react';
import { useSearchShortcut } from '../../hooks/usePageShortcut';
import {
  ArrowRight,
  Atom,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  History,
  LayoutGrid,
  List,
  Search,
  SearchX,
  Sigma,
  X,
} from 'lucide-react';
import {
  useCourseCatalog,
  type CatalogControls,
} from '../../features/lessons/hooks/useCourseCatalog';
import { COURSE_SIGNATURES } from '../../data/courses/signatures';
import { FitFormula } from '../FitFormula';
import { COURSES, formulaCount, lessonCount, ukCount } from '../../data/courses/curriculum';
import { completion, type CourseProgress, type Position } from '../../engine/progress/lessons';
import { FeaturedLessons } from './FeaturedLessons';
import { CourseSketch } from './CourseSketch';
import './catalog.css';

const groups = [
  ['Алгебра й початки аналізу', 'alg-', Sigma],
  ['Геометрія', 'geo-', Compass],
  ['Фізика', 'phy-', Atom],
] as const;
const categories = [
  ['all', 'Усі'],
  ['math', 'Математика'],
  ['physics', 'Фізика'],
  ['started', 'Розпочаті'],
];
const courseCount = (n: number) => ukCount(n, 'курс', 'курси', 'курсів');

// Keep card sizes and labels ready for search, history restoration and keyboard focus.
// Render the heavier KaTeX samples just before they come into view.
function CourseSignature({ topic, eager }: { topic: string; eager: boolean }) {
  const [near, setNear] = useState(false);
  const show = eager || near || typeof IntersectionObserver === 'undefined';
  const observe = useCallback((node: HTMLSpanElement | null) => {
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: '450px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <span ref={show ? undefined : observe} className="cr-signature" aria-hidden="true">
      {show && <FitFormula latex={COURSE_SIGNATURES[topic]} />}
    </span>
  );
}

function CourseSearch({ query, setQuery }: { query: string; setQuery: (q: string) => void }) {
  const input = useSearchShortcut();
  return (
    <div className="cr-search">
      <Search size={19} aria-hidden="true" />
      <input
        type="search"
        aria-label="Пошук курсів, уроків і формул"
        aria-keyshortcuts="/"
        placeholder="Знайти курс, урок або формулу"
        ref={input}
        className="ui-input"
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      {query ? (
        <button
          type="button"
          aria-label="Очистити пошук"
          onClick={() => {
            setQuery('');
            input.current?.focus();
          }}
        >
          <X size={18} />
        </button>
      ) : (
        <kbd aria-hidden="true">/</kbd>
      )}
    </div>
  );
}

export function Catalog({
  progress,
  show,
  controls,
}: {
  controls: CatalogControls;
  progress: CourseProgress;
  show: (position: Position) => void;
}) {
  const { filter, setFilter, query, setQuery, grade, setGrade, compact, setCompact, list } =
    controls;
  const { last, resumeLesson, resume, due, completed, total, matches } = useCourseCatalog(
    progress,
    controls,
  );
  const searching = !!query.trim();
  const first = new Set(matches.slice(0, 6).map((item) => item.course.id));
  const topics = new Set(matches.map(({ course }) => course.id));
  const subset = searching || grade !== undefined || filter !== 'all';
  const visibleLessons = matches.reduce((n, m) => n + m.course.lessons.length, 0);
  const pending = due.filter((item) => topics.has(item.course.id));
  const reviewing = pending[0];
  return (
    <div className="cr-catalog" ref={list.restore}>
      <header className="cr-catalog-head">
        <div>
          <h1 className="ui-title ui-page-title">Курси</h1>
          <div className="cr-stats">
            <span>{courseCount(matches.length)}</span>
            <span>
              {!subset && completed
                ? 'Пройдено уроків · ' + completed + ' / ' + total
                : lessonCount(visibleLessons)}
            </span>
            <span>{grade ? grade + ' клас' : '7–11 класи'}</span>
          </div>
        </div>
        <CourseSearch query={query} setQuery={setQuery} />
      </header>
      {!searching && (
        <>
          {reviewing && (
            <button
              type="button"
              className="cr-resume"
              onClick={() =>
                show({
                  topicId: reviewing.course.id,
                  lessonId: reviewing.lesson.id,
                  section: 'check',
                })
              }
            >
              <History size={21} />
              <span>
                <small>Час повторити · {lessonCount(pending.length)}</small>
                <strong>{reviewing.lesson.title}</strong>
              </span>
              <ArrowRight size={19} />
            </button>
          )}
          {last && resume && resumeLesson && topics.has(last.course.id) && (
            <button type="button" className="cr-resume" onClick={() => show(resume)}>
              <BookOpen size={21} />
              <span>
                <small>Продовжити · {last.course.title}</small>
                <strong>{resumeLesson.title}</strong>
              </span>
              <ArrowRight size={19} />
            </button>
          )}
          {filter !== 'started' && <FeaturedLessons topics={topics} show={show} />}
        </>
      )}
      <FunctionGraph title="Графіки функцій" />
      <div className="cr-filters">
        <div role="group" aria-label="Відбір курсів" className="cr-categories">
          {categories.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="cr-display-tools">
          <select
            className="ui-input"
            aria-label="Клас"
            value={grade ?? ''}
            onChange={(e) => setGrade(Number(e.currentTarget.value) || undefined)}
          >
            <option value="">Усі класи</option>
            {[7, 8, 9, 10, 11].map((n) => (
              <option key={n} value={n}>
                {n} клас
              </option>
            ))}
          </select>
          <div className="cr-layout" role="group" aria-label="Вигляд курсів">
            <button
              type="button"
              aria-pressed={!compact}
              onClick={() => setCompact(false)}
              aria-label="Плитки"
              title="Плитки"
            >
              <LayoutGrid size={18} />
            </button>
            <button
              type="button"
              aria-pressed={compact}
              onClick={() => setCompact(true)}
              aria-label="Список"
              title="Список"
            >
              <List size={20} />
            </button>
          </div>
        </div>
      </div>
      <span role="status" className="sr-only">
        {'Знайдено · ' + courseCount(matches.length)}
      </span>
      {!matches.length && (
        <div className="cr-empty">
          <SearchX size={27} />
          <p>
            {filter === 'started' && !searching && !grade
              ? 'Тут з’являться розпочаті курси.'
              : 'За цим запитом курсів не знайдено.'}
          </p>
          <button
            type="button"
            className="ui-link"
            onClick={() => {
              setQuery('');
              setFilter('all');
              setGrade(undefined);
            }}
          >
            Усі курси <ArrowRight size={16} />
          </button>
        </div>
      )}
      {groups.map(([heading, prefix, Icon]) => {
        const shown = matches.filter((item) => item.course.id.startsWith(prefix));
        if (!shown.length) return null;
        return (
          <section className="cr-group" key={prefix} data-subject={prefix.slice(0, 3)}>
            <h2 className="cr-subtitle">
              <Icon size={21} aria-hidden="true" />
              {heading}
              <span>{shown.length}</span>
            </h2>
            <div className="cr-tiles" data-layout={compact ? 'list' : 'grid'}>
              {shown.map(({ course, detail, position }) => {
                const done = completion(course, progress);
                return (
                  <button
                    type="button"
                    data-testid={'course-' + course.id}
                    key={course.id}
                    data-tone={COURSES.indexOf(course) % 6}
                    data-topic={course.id}
                    onClick={(event) => {
                      list.remember(event.currentTarget);
                      show(position);
                    }}
                  >
                    <span className="cr-grade">{course.grades}</span>
                    <strong>{course.title}</strong>
                    {detail ? (
                      <span className="cr-match">{detail}</span>
                    ) : (
                      <CourseSignature topic={course.id} eager={first.has(course.id)} />
                    )}
                    <span className="cr-meta">
                      {done
                        ? done + ' / ' + course.lessons.length + ' пройдено'
                        : lessonCount(course.lessons.length)}
                      <span aria-hidden="true">·</span>
                      {formulaCount(course.formulas.length)}
                    </span>
                    {!compact && <CourseSketch topic={course.id} />}
                    {done === course.lessons.length ? (
                      <CheckCircle2 size={18} className="cr-complete" aria-label="Курс пройдено" />
                    ) : (
                      <ChevronRight size={18} className="cr-next" aria-hidden="true" />
                    )}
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
    </div>
  );
}
