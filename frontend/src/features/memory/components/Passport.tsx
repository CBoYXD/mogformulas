import { CardGraph } from '../../../components/graphs/FunctionGraph';
import { ArrowLeft, BookOpen, Brain, Check, Puzzle, Sparkles } from 'lucide-react';
import { TOPIC_MAP } from '../../../data/topics';
import { getStudyCard } from '../../../data/curatedCatalog';
import { FitFormula } from '../../../components/FitFormula';
import { resolveRelation } from '../../../engine/formulaContract';
import type { FormulaItem } from '../../../types/curriculum';
import { checkpoint, frequentMistakes, stageOf, STAGES } from '../engine/mastery';
import { attempts, averageTime, STAGE_GUIDES } from '../engine/report';
import { useCardVisit } from '../hooks/useCardVisit';
import { useMnemonic } from '../hooks/useMnemonic';
import { NOTE_MAX } from '../services/notes';
import type { MemoryProps } from '../types';

function seconds(ms?: number) {
  return ms === undefined
    ? '—'
    : (ms / 1000).toLocaleString('uk-UA', { maximumFractionDigits: 2 }) + ' с';
}
export function when(time: number) {
  return new Date(time).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Passport({
  playerId,
  card,
  srs,
  onPractice,
  onPassport,
  onCourse,
  onAsk,
}: MemoryProps & { card: FormulaItem }) {
  const { id, title, topicId, latex } = card;
  const visits = useCardVisit(playerId, id);
  const note = useMnemonic(playerId, id);
  const record = srs[id];
  const rank = stageOf(record);
  const wrong = frequentMistakes(record);
  const test = checkpoint(record?.memory);
  const conditions = resolveRelation(card).conditions;
  return (
    <article className="mem-passport">
      <button
        type="button"
        className="ui-link inline-flex gap-2 items-center"
        onClick={() => onPassport()}
      >
        <ArrowLeft size={16} />
        До карти знань
      </button>
      <div className="mem-passport-layout">
        <div className="mem-column">
          <section className="mem-certificate" data-stage={rank}>
            <div className="mem-top">
              <span className="ui-label">Паспорт формули</span>
              <span className="mem-tier">
                <span className="mem-dot" />
                {STAGES[rank]}
              </span>
            </div>
            <h1 className="ui-title">{title}</h1>
            <p className="text-ink-3 text-sm">
              {TOPIC_MAP[topicId].title} · {card.grade} клас
            </p>
            <div className="mem-expression">
              <FitFormula latex={latex} displayMode />
              {conditions && <FitFormula latex={conditions} />}
            </div>
            <p className="mem-caption">{card.intuition}</p>
            <CardGraph card={card} />
            <div className="mem-actions">
              <button
                type="button"
                className="ui-btn ui-btn-primary"
                onClick={() => onPractice('builder', id)}
              >
                <Puzzle size={16} />
                Конструктор
              </button>
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                onClick={() => onPractice('missing', id)}
              >
                <Brain size={16} />
                Що зникло?
              </button>
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                onClick={() => onCourse(topicId, id)}
              >
                <BookOpen size={16} />
                До уроку
              </button>
            </div>
          </section>
          <section className="mem-pane">
            <h2>Як я це запам’ятаю</h2>
            <p className="mem-caption">
              Асоціація доступна лише у вашому профілі на цьому пристрої.
            </p>
            <textarea
              aria-label="Моя асоціація"
              className="ui-input"
              disabled={note.busy}
              maxLength={NOTE_MAX}
              placeholder="Власне правило, образ або приклад…"
              rows={4}
              value={note.value}
              onChange={(event) => note.edit(event.target.value)}
            />
            <div className="mem-actions">
              <button
                type="button"
                disabled={note.busy}
                className="ui-btn ui-btn-primary"
                onClick={note.save}
              >
                {note.phase === 'saved' ? (
                  <>
                    <Check size={16} />
                    Збережено
                  </>
                ) : (
                  'Зберегти асоціацію'
                )}
              </button>
              {onAsk && (
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  onClick={() =>
                    onAsk(
                      'Як запам’ятати цю формулу? Придумай дві короткі мнемоніки та покажи знаки й умови на простому прикладі.',
                      id,
                      title + ' · ' + latex,
                    )
                  }
                >
                  <Sparkles size={16} />
                  Запитати ШІ
                </button>
              )}
            </div>
            {note.phase === 'failed' && (
              <p role="alert" className="text-bad">
                Не вдалося зберегти. Перевірте доступ до сховища браузера.
              </p>
            )}
          </section>
        </div>
        <aside className="mem-column">
          <section className="mem-pane">
            <h2>Моя статистика</h2>
            <dl className="mem-numbers">
              <div>
                <dt>Переглядів</dt>
                <dd>{visits ?? '—'}</dd>
              </div>
              <div>
                <dt>Найкраща серія</dt>
                <dd>{record?.memory?.bestStreak ?? 0}</dd>
              </div>
              <div>
                <dt>Відповідей</dt>
                <dd>{attempts(record)}</dd>
              </div>
              <div>
                <dt>Помилок</dt>
                <dd>{record?.wrongCount ?? 0}</dd>
              </div>
              <div>
                <dt>Середній час</dt>
                <dd>{seconds(averageTime(record))}</dd>
              </div>
              <div>
                <dt>Рекорд часу</dt>
                <dd>{seconds(record?.memory?.fastestMs)}</dd>
              </div>
            </dl>
            <p className="mem-caption">
              Перегляди паспорта й звороту картки в довіднику не підвищують рівень. Виміряно час для{' '}
              {record?.memory?.timed ?? 0} відповідей.
            </p>
            {record?.lastReviewedAt ? (
              <p className="mem-caption">Остання спроба · {when(record.lastReviewedAt)}</p>
            ) : null}
            <ol className="mem-rungs" aria-label="Прогрес майстерності">
              {STAGES.map((item, i) => (
                <li
                  key={item}
                  data-stage={i}
                  aria-current={rank === i ? 'step' : undefined}
                  data-earned={i <= rank}
                  title={item}
                />
              ))}
            </ol>
            <p>{STAGE_GUIDES[rank]}</p>
            {test && <p className="mem-caption">Наступна перевірка · {when(test.due)}</p>}
          </section>
          <section className="mem-pane">
            <h2>З чим плутаю</h2>
            {!wrong.length && (
              <p className="mem-caption">Після помилки тут з’явиться ваш варіант відповіді.</p>
            )}
            {wrong.map((error) => {
              const related = getStudyCard(error.formulaId);
              return (
                <div className="mem-mistake" key={error.answer}>
                  <div>
                    {related && (
                      <button
                        type="button"
                        className="ui-link"
                        onClick={() => onPassport(related.id)}
                      >
                        {related.title}
                      </button>
                    )}
                    {/[а-яіїєґ]{2}/iu.test(error.answer) && !error.answer.includes('\\') ? (
                      <p>{error.answer}</p>
                    ) : (
                      <FitFormula latex={error.answer} displayMode />
                    )}
                  </div>
                  <b>×{error.count}</b>
                </div>
              );
            })}
            {wrong.length > 0 && (
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                onClick={() => onPractice('twins', id)}
              >
                Розрізнити двійників
              </button>
            )}
          </section>
        </aside>
      </div>
    </article>
  );
}
