import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  MessageCircleQuestion,
  PenLine,
  RotateCcw,
  Target,
  Trophy,
} from 'lucide-react';
import { TOPICS } from '../../data/topics';
import { getOverallMastery, getTopicMastery } from '../../engine/srs';
import { FitFormula } from '../FitFormula';
import { BattleMath } from '../battle/BattleMath';
import type { FormulaItem, SrsMap, SrsRecord } from '../../types/curriculum';
import { loadGameProgress } from '../../services/gameProgress';
import { loadProgress } from '../../services/courseProgress';
import { PROGRESS_SYNCED_EVENT } from '../../services/progressSync';
import { mistakeLabel, reviewQueues } from '../../engine/progress/review';
import { STUDY_CARDS } from '../../data/curatedCatalog';
import { activity, dailyPlan, type Plan } from '../../engine/progress/plan';
import { loadPlan, savePlan } from '../../services/learningPlan';
import { skillReport } from '../../engine/progress/skills';
import { EloSparkline } from './EloSparkline';
import './progress.css';

interface Props {
  srs: SrsMap;
  playerId: string;
  uid?: string | null;
  onlineRating?: number;
  onCourse: (topic: string, id?: string) => void;
  onAsk?: (question: string, id?: string, context?: string) => void;
  onReview: (ids: string[], assembleOnly?: boolean) => void;
  onPractice: (topics: string[]) => void;
}
const date = (time: number) =>
  new Date(time).toLocaleString('uk-UA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
function Value({ value }: { value: string }) {
  return /[а-яіїєґ]{2,}|[a-z]{4,} /i.test(value) && !value.includes('\\') ? (
    <span>{value}</span>
  ) : (
    <FitFormula latex={value} displayMode />
  );
}
function MistakeRow({
  f,
  r,
  now,
  onAsk,
  onReview,
  onCourse,
}: Pick<Props, 'onAsk' | 'onReview' | 'onCourse'> & { f: FormulaItem; r: SrsRecord; now: number }) {
  const m = r.lastMistake;
  const fixed = r.repetitions >= 2;
  return (
    <details className="review-row">
      <summary>
        <span className={'review-dot ' + (fixed ? 'ok' : '')}></span>
        <span className="flex-1">
          <strong>{f.title}</strong>
          <small>
            {mistakeLabel(m)} · Помилок {r.wrongCount} з {r.wrongCount + r.correctCount}
          </small>
        </span>
        <span className="text-sm text-ink-2">{fixed ? 'Закріплено' : r.repetitions + ' / 2'}</span>
        <ChevronDown size={17} />
      </summary>
      <div className="review-expanded">
        {m?.at && <p className="ui-label">Остання помилка · {date(m.at)}</p>}
        {m?.question && (
          <p>
            <BattleMath text={m.question} />
          </p>
        )}
        {m?.promptLatex && <FitFormula latex={m.promptLatex} displayMode />}
        {m?.answer && (
          <div className="review-values">
            <div>
              <p className="text-bad">Ваша відповідь</p>
              <Value value={m.answer} />
            </div>
            {m.expected && (
              <div>
                <p className="text-good">
                  {m.kind === 'find_error'
                    ? 'Хибна рівність, яку слід було знайти'
                    : 'Очікувана відповідь'}
                </p>
                <Value value={m.expected} />
              </div>
            )}
          </div>
        )}
        <div className="review-reference">
          <p className="ui-label">Формула для повторення</p>
          <FitFormula latex={f.latex} displayMode />
          <p>{m?.explanation || f.errorHint || f.intuition}</p>
        </div>
        <p className="text-sm text-ink-2">
          {r.nextReviewAt <= now
            ? 'Час повторити'
            : 'Наступне повторення · ' + date(r.nextReviewAt)}
        </p>
        <div className="flex flex-wrap gap-3">
          <button className="ui-btn ui-btn-primary" onClick={() => onReview([f.id])}>
            <RotateCcw size={15} />
            Повторити
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() => onReview([f.id], true)}
          >
            <PenLine size={15} />З пам’яті
          </button>
          <button className="ui-btn ui-btn-secondary" onClick={() => onCourse(f.topicId, f.id)}>
            <BookOpen size={15} />
            До уроку
          </button>
          {onAsk && (
            <button
              className="ui-link"
              onClick={() =>
                onAsk(
                  'Допоможи розібрати мою помилку. Дай підказку й схожий приклад.',
                  f.id,
                  [
                    m?.question,
                    m?.promptLatex,
                    m?.answer && 'Моя відповідь: ' + m.answer,
                    m?.expected && 'Очікувана відповідь: ' + m.expected,
                    m?.explanation,
                  ]
                    .filter(Boolean)
                    .join('\n'),
                )
              }
            >
              <MessageCircleQuestion size={16} />
              Розібрати з помічником
            </button>
          )}
        </div>
      </div>
    </details>
  );
}

export function ProgressView({ srs, playerId, uid, onlineRating, onCourse, onAsk, onReview, onPractice }: Props) {
  const [plan, setPlan] = useState(() => loadPlan(playerId));
  const [all, setAll] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [filter, setFilter] = useState('');
  const update = (patch: Partial<Plan>) => {
    const next = { ...plan, ...patch };
    savePlan(next, playerId);
    setPlan(next);
  };
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const updateClock = () => setNow(Date.now());
    const onSynced = (event: Event) => {
      if ((event as CustomEvent<string>).detail === playerId) updateClock();
    };
    const timer = window.setInterval(updateClock, 30_000);
    document.addEventListener('visibilitychange', updateClock);
    window.addEventListener(PROGRESS_SYNCED_EVENT, onSynced);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', updateClock);
      window.removeEventListener(PROGRESS_SYNCED_EVENT, onSynced);
    };
  }, [playerId]);
  const { active, due, mistakes, seen } = reviewQueues(STUDY_CARDS, srs, now);
  const { goal, done, pending } = dailyPlan(plan, srs, now);
  const { rows, recall } = skillReport(seen, srs);
  const stats = getOverallMastery(STUDY_CARDS, srs, now);
  const answers = seen.reduce((n, f) => n + srs[f.id].correctCount + srs[f.id].wrongCount, 0);
  const correct = seen.reduce((n, f) => n + srs[f.id].correctCount, 0);
  const week = activity(srs, now);
  const highest = Math.max(...week.map((d) => d.total), 1);
  const games = loadGameProgress(playerId);
  const courses = loadProgress(playerId);
  const lessons = Object.keys(courses.reviews).length;
  const queue = (all ? mistakes : active).filter((f) => !filter || f.topicId === filter);
  const topics = TOPICS.filter((t) => mistakes.some((f) => f.topicId === t.id));
  const goals = [
    ['Перший крок', seen.length, 1, 'формула'],
    ['Дослідник', lessons, 5, 'уроків'],
    ['Точність', correct, 50, 'правильних'],
    ['Друга спроба', mistakes.length - active.length, 5, 'виправлено'],
    ['Знавець', stats.masteredCount, 20, 'опановано'],
  ] as const;
  return (
    <main className="ui-sheet progress-view">
      <header className="flex flex-wrap justify-between gap-4 items-end">
        <div>
          <p className="ui-label">
            {playerId === 'guest'
              ? 'Гостьовий прогрес на цьому пристрої'
              : 'Синхронізовано з акаунтом'}
          </p>
          <h1 className="ui-title ui-page-title mt-1">Мій прогрес</h1>
        </div>
        {onAsk && (
          <button
            className="ui-btn ui-btn-secondary"
            onClick={() =>
              onAsk(
                'Склади навчальний план на 7 днів. Які теми варто пройти спочатку?',
                undefined,
                'Денна ціль: ' +
                  goal +
                  '. Тема: ' +
                  (TOPICS.find((t) => t.id === plan.topic)?.title ?? 'усі') +
                  '. Уже вивчав формул: ' +
                  seen.length +
                  '. Потребують уваги: ' +
                  active
                    .slice(0, 10)
                    .map((f) => f.title)
                    .join(', '),
              )
            }
          >
            <MessageCircleQuestion size={18} />
            План з помічником
          </button>
        )}
      </header>
      <div className="progress-grid">
        <section className="ui-panel progress-plan">
          <div className="flex items-center justify-between gap-3">
            <h2>
              <Target size={19} />
              План на сьогодні
            </h2>
            <strong className="text-mark tabular-nums">
              {Math.min(done, goal)} / {goal}
            </strong>
          </div>
          <progress aria-label="Виконано за день" value={Math.min(done, goal)} max={goal} />
          <p className="text-sm text-ink-2">
            {pending.length
              ? 'Спочатку повторюємо прострочені та складні формули, далі вивчаємо нові.'
              : 'Ціль виконано. Завтра добірка оновиться.'}
          </p>
          <div className="flex gap-2">
            <select
              className="ui-input min-w-0 flex-1"
              value={plan.topic}
              aria-label="Тема плану"
              onChange={(e) => update({ topic: e.target.value })}
            >
              <option value="">Усі теми</option>
              {TOPICS.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <select
              className="ui-input !w-auto"
              value={plan.goal}
              aria-label="Формул на день"
              onChange={(e) => update({ goal: Number(e.target.value) })}
            >
              {[5, 10, 15, 20].map((n) => (
                <option value={n} key={n}>
                  {n} на день
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 mt-auto">
            <button
              className="ui-btn ui-btn-gold"
              onClick={() =>
                pending.length
                  ? onReview(pending.map((f) => f.id))
                  : onPractice(plan.topic ? [plan.topic] : [])
              }
            >
              {pending.length ? 'Почати заняття' : 'Додаткова практика'}
              <ArrowRight size={16} />
            </button>
            {due.length > 0 && (
              <button
                className="ui-btn ui-btn-secondary"
                onClick={() => onReview(due.slice(0, 20).map((f) => f.id))}
              >
                <Clock3 size={15} />
                Час повторити · {Math.min(due.length, 20)}
              </button>
            )}
          </div>
        </section>
        <section className="ui-panel progress-week">
          <h2>Відповіді за тиждень</h2>
          <div className="review-bars">
            {week.map((d) => (
              <div key={d.at} title={d.correct + ' правильних з ' + d.total}>
                <span>{d.total}</span>
                <div style={{ height: Math.max(2, (72 * d.total) / highest) }}>
                  <i style={{ height: d.total ? (100 * d.correct) / d.total + '%' : 0 }} />
                </div>
                <span>{new Date(d.at).toLocaleDateString('uk-UA', { weekday: 'short' })}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 text-xs text-ink-2">
            <span className="text-good">● Правильно</span>
            <span>● Помилки</span>
          </div>
        </section>
      </div>
      <dl className="progress-numbers">
        {[
          [stats.studiedCount + ' / ' + STUDY_CARDS.length, 'Переглянуто формул'],
          [stats.masteredCount, 'Опановано'],
          [answers ? Math.round((correct / answers) * 100) + '%' : '—', 'Точність'],
          [lessons, 'Завершено уроків'],
        ].map(([value, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {uid && typeof onlineRating === 'number' && (
        <EloSparkline uid={uid} currentRating={onlineRating} />
      )}
      <section>
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h2>
            Робота над помилками <span className="text-mark">{active.length}</span>
          </h2>
          {queue.length > 0 && (
            <button
              className="ui-btn ui-btn-primary"
              onClick={() => onReview(queue.slice(0, 20).map((f) => f.id))}
            >
              <RotateCcw size={16} />
              Повторити · {Math.min(queue.length, 20)}
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-ink-2">
          Дві правильні відповіді поспіль закріплюють формулу. Вона залишиться в історії.
        </p>
        {mistakes.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-3 items-center justify-between">
            <div className="ui-segment-track">
              <button className="ui-choice" aria-pressed={!all} onClick={() => setAll(false)}>
                До повторення
              </button>
              <button className="ui-choice" aria-pressed={all} onClick={() => setAll(true)}>
                Уся історія
              </button>
            </div>
            <select
              className="ui-input !w-auto max-w-full sm:max-w-xs"
              aria-label="Фільтр помилок"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">Усі теми</option>
              {topics.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="mt-4">
          {queue.length ? (
            queue.map((f) => (
              <MistakeRow
                now={now}
                key={f.id}
                f={f}
                r={srs[f.id]}
                onAsk={onAsk}
                onReview={onReview}
                onCourse={onCourse}
              />
            ))
          ) : (
            <div className="ui-notice p-5 flex flex-wrap gap-3 justify-between items-center">
              <span className="flex items-center gap-2">
                <Check size={17} className="text-good" />
                {seen.length
                  ? 'У цій добірці немає помилок.'
                  : 'Тут з’являться завдання, які варто розібрати ще раз.'}
              </span>
              <button
                className="ui-link text-mark"
                onClick={() => onPractice(filter ? [filter] : [])}
              >
                До класики <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      </section>
      {rows.some((r) => r.total > 0) && (
        <section>
          <h2>Точність за видами завдань</h2>
          <div className="skill-rows">
            {rows.map((row) => (
              <div className="ui-card" key={row.key}>
                <span>{row.label}</span>
                <div>
                  <strong>{row.accuracy === null ? '—' : row.accuracy + '%'}</strong>
                  <small>{row.total ? row.correct + ' з ' + row.total : 'Ще немає спроб'}</small>
                </div>
                <progress aria-label={row.label} value={row.accuracy ?? 0} max={100} />
              </div>
            ))}
          </div>
          {recall.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-2 max-w-xl">
                Ви впізнали ці формули серед варіантів. Спробуйте записати їх від руки або скласти з
                блоків.
              </p>
              <button
                className="ui-btn ui-btn-secondary"
                type="button"
                onClick={() =>
                  onReview(
                    recall.slice(0, 10).map((f) => f.id),
                    true,
                  )
                }
              >
                Відтворити з пам’яті · {Math.min(10, recall.length)}
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </section>
      )}
      <section>
        <h2>Карта знань</h2>
        <div className="progress-topics">
          {[...TOPICS]
            .sort(
              (a, b) =>
                Number(seen.some((f) => f.topicId === b.id)) -
                Number(seen.some((f) => f.topicId === a.id)),
            )
            .slice(0, showMap ? undefined : 6)
            .map((t) => {
              const mastery = getTopicMastery(t.id, STUDY_CARDS, srs);
              return (
                <div className="ui-card flex flex-col gap-2" key={t.id}>
                  <button
                    type="button"
                    className="flex flex-1 flex-col gap-2 text-left"
                    onClick={() => onCourse(t.id)}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>{t.title}</span>
                      <strong>{mastery}%</strong>
                    </div>
                    <progress value={mastery} max={100} />
                  </button>
                  {mastery < 80 && (
                    <button
                      type="button"
                      className="ui-link self-start text-xs font-semibold text-mark"
                      onClick={() => onPractice([t.id])}
                    >
                      Підтягнути
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
        </div>
        <button className="ui-link mt-3" onClick={() => setShowMap(!showMap)}>
          {showMap ? 'Згорнути' : 'Усі теми (' + TOPICS.length + ')'}
          <ChevronDown size={16} />
        </button>
      </section>
      <section>
        <h2>
          <Trophy size={19} />
          Досягнення
        </h2>
        <div className="progress-badges">
          {goals.map(([label, n, limit, unit]) => (
            <div className="ui-card" key={label}>
              <BadgeCheck size={24} className={n >= limit ? 'text-mark' : 'text-ink-3'} />
              <strong>{label}</strong>
              <small>
                {Math.min(n, limit)} / {limit} · {unit}
              </small>
            </div>
          ))}
        </div>
        <p className="text-sm text-ink-2 mt-4">
          Рекорди · Бліц {games.blitz} · Виживання {games.survival} · Реактор {games.reactor} ·
          Лабораторія {games.lab}
        </p>
      </section>
    </main>
  );
}
