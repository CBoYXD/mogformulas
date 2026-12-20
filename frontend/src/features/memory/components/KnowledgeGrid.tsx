import type { MapControls } from '../hooks/useKnowledgeMap';
import { LayoutGrid, List, Search } from 'lucide-react';
import { TOPIC_MAP } from '../../../data/topics';
import type { SrsMap } from '../../../types/curriculum';
import { STAGES, stageOf, type Stage } from '../engine/mastery';
import { filterMap, studyTopics, type MemoryReport } from '../engine/report';
import { StageStrip } from './StageStrip';

interface Props {
  controls: MapControls;
  report: MemoryReport;
  srs: SrsMap;
  onOpen: (id: string) => void;
}

export function KnowledgeGrid({ report, srs, onOpen, controls }: Props) {
  const { stage, topic, query, labelled, chooseStage, chooseTopic, search, showNames, reset } =
    controls;
  const groups = filterMap(report.groups, srs, topic, stage, query);
  const total = groups.reduce((sum, g) => sum + g.cards.length, 0);
  return (
    <section className="mem-atlas" aria-label="Формули за темами">
      <StageStrip counts={report.counts} selected={stage} onSelect={chooseStage} />
      <div className="mem-filter">
        <label>
          <Search size={17} />
          <input
            className="ui-input"
            type="search"
            aria-label="Знайти формулу"
            value={query}
            placeholder="Назва або формула…"
            onChange={(event) => search(event.target.value)}
          />
        </label>
        <select
          className="ui-input"
          aria-label="Тема карти"
          value={topic}
          onChange={(e) => chooseTopic(e.target.value)}
        >
          <option value="">Усі теми</option>
          {studyTopics.map((item) => (
            <option value={item.id} key={item.id}>
              {item.title}
            </option>
          ))}
        </select>
        <select
          className="ui-input mem-stage-select"
          aria-label="Рівень майстерності"
          value={stage ?? ''}
          onChange={(e) =>
            chooseStage(e.target.value ? (Number(e.target.value) as Stage) : undefined)
          }
        >
          <option value="">Усі рівні</option>
          {STAGES.map((name, i) => (
            <option key={name} value={i}>
              {name} · {report.counts[i]}
            </option>
          ))}
        </select>
      </div>
      <div className="mem-results">
        <p className="mem-caption" aria-live="polite">
          {total ? 'Знайдено формул · ' + total : 'За цими фільтрами формул немає.'}
        </p>
        {Boolean(topic || stage !== undefined || query) && (
          <button type="button" className="ui-link" onClick={reset}>
            Скинути фільтри
          </button>
        )}
        {total > 0 && (
          <button
            type="button"
            className="mem-switch"
            onClick={() => showNames(!labelled)}
            aria-label={labelled ? 'Показати клітинки' : 'Показати назви формул'}
          >
            {labelled ? <LayoutGrid size={17} /> : <List size={17} />}
            {labelled ? 'Карта' : 'Назви'}
          </button>
        )}
      </div>
      <div className="mem-map" data-labelled={labelled}>
        {groups.map(({ id, cards }) => (
          <section key={id} className="mem-row">
            <div className="mem-topic">
              <button
                type="button"
                onClick={() => chooseTopic(id === topic ? '' : id)}
                aria-pressed={id === topic}
              >
                {TOPIC_MAP[id].title}
              </button>
              <span>{cards.length}</span>
            </div>
            <div className="mem-cells">
              {cards.map((card) => {
                const level = stageOf(srs[card.id]);
                const name = card.title + ' · ' + STAGES[level];
                return (
                  <button
                    type="button"
                    key={card.id}
                    data-card-id={card.id}
                    data-stage={level}
                    aria-label={name}
                    title={name}
                    onClick={() => onOpen(card.id)}
                  >
                    <span className="mem-square" aria-hidden="true">
                      {level || '·'}
                    </span>
                    {labelled && <span>{card.title}</span>}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
