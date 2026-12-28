import { useState } from 'react';
import { ChevronLeft, ChevronRight, LockKeyhole } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import { STAGES } from '../../memory/engine/mastery';
import { studyTopics } from '../../memory/engine/report';
import { cardList, type Album, type SubjectFilter, type Edition } from '../engine/album';
import { PinButton, type PinProps } from './Showcase';

interface Props extends PinProps {
  items: Album;
  open: (id: string) => void;
}
const SIZE = 12;
const subjects = [
  ['', 'Усі'],
  ['math', 'Математика'],
  ['physics', 'Фізика'],
] as const;

function Card({ item, open, pins, pin }: Omit<Props, 'items'> & { item: Edition }) {
  const { formula } = item;
  return (
    <article
      className="al-edition"
      data-locked={!item.open}
      data-subject={formula.subject}
      data-stage={item.rank}
      data-edition={formula.id}
    >
      <button type="button" onClick={() => open(formula.id)}>
        <span className="sr-only">Паспорт · </span>
        <div className="al-line">
          <b>№ {String(item.serial).padStart(3, '0')}</b>
          {item.open ? <span>{STAGES[item.rank]}</span> : <LockKeyhole size={15} />}
        </div>
        <div className="al-expression">
          {item.open ? <FitFormula latex={formula.latex} displayMode /> : <span>{item.mark}</span>}
        </div>
        <h3>{item.name}</h3>
        <p>{item.description}</p>
      </button>
      {item.open ? (
        <PinButton item={item} pins={pins} pin={pin} />
      ) : (
        <button type="button" className="al-pin" onClick={() => open(formula.id)}>
          Вивчити формулу
        </button>
      )}
    </article>
  );
}

export function CardShelf({ items, ...actions }: Props) {
  const [subject, choose] = useState<SubjectFilter>('');
  const [topic, pick] = useState('');
  const [owned, limit] = useState(false);
  const [index, move] = useState(0);
  const all = cardList(items.cards, subject, topic, owned);
  const pages = Math.max(1, Math.ceil(all.length / SIZE));
  const page = Math.min(index, pages - 1);
  const range = all.slice(page * SIZE, (page + 1) * SIZE);
  return (
    <section className="al-group">
      <header className="al-line">
        <h2>Тематичні картки</h2>
        <span>{all.length} у добірці</span>
      </header>
      <div className="al-tools">
        <div>
          {subjects.map(([id, label]) => (
            <button
              type="button"
              aria-pressed={subject === id}
              key={id}
              onClick={() => {
                choose(id);
                pick('');
                move(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <select
          className="ui-input"
          aria-label="Тема колекції"
          value={topic}
          onChange={(event) => {
            pick(event.target.value);
            move(0);
          }}
        >
          <option value="">Усі теми</option>
          {studyTopics
            .filter((t) => !subject || subject === t.subject)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={owned}
            onChange={(e) => {
              limit(e.target.checked);
              move(0);
            }}
          />
          Лише відкриті
        </label>
      </div>
      <div className="al-shelf">
        {range.map((item) => (
          <Card item={item} key={item.id} {...actions} />
        ))}
      </div>
      {!range.length && (
        <p className="al-tip">
          Немає відкритих карток у цій добірці. Зніміть фільтр або виберіть іншу тему.
        </p>
      )}
      {pages > 1 && (
        <div className="al-pages">
          <button
            type="button"
            aria-label="Попередня сторінка"
            disabled={!page}
            className="ui-icon-btn"
            onClick={() => move(page - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button
            type="button"
            aria-label="Наступна сторінка"
            disabled={page + 1 === pages}
            className="ui-icon-btn"
            onClick={() => move(page + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
