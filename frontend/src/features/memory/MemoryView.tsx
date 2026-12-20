import { useMemo, useState } from 'react';
import { getStudyCard, STUDY_CARDS } from '../../data/curatedCatalog';
import { KnowledgeGrid } from './components/KnowledgeGrid';
import { Retention } from './components/Retention';
import { TopicRecords } from './components/TopicRecords';
import { Passport } from './components/Passport';
import { memoryReport } from './engine/report';
import { useKnowledgeMap } from './hooks/useKnowledgeMap';
import type { MemoryProps } from './types';
import './memory.css';

const sections = ['Карта знань', 'Довготривала пам’ять', 'Рекорди за темами'];

export default function MemoryView(props: MemoryProps) {
  const { srs, formulaId, onPractice, onPassport } = props;
  const [panel, show] = useState(0);
  const report = useMemo(() => memoryReport(srs), [srs]);
  const controls = useKnowledgeMap();
  const card = getStudyCard(formulaId);
  return (
    <main className="ui-sheet mem-view">
      {card ? (
        <Passport {...props} key={card.id} card={card} />
      ) : (
        <>
          {formulaId && (
            <p className="ui-alert" role="alert">
              Формулу не знайдено. Виберіть іншу на карті.
            </p>
          )}
          <header className="mem-heading">
            <div>
              <span className="ui-label">
                {report.groups.length} тем · {STUDY_CARDS.length} формул
              </span>
              <h1 className="ui-page-title ui-title">Моя пам’ять</h1>
            </div>
            <div className="mem-legend">
              <b>{report.counts[5]}</b>
              <span>з {STUDY_CARDS.length} · Легенда</span>
            </div>
          </header>
          <nav aria-label="Статистика пам’яті" className="mem-panels">
            {sections.map((name, i) => (
              <button type="button" key={name} aria-pressed={panel === i} onClick={() => show(i)}>
                {name}
              </button>
            ))}
          </nav>
          {panel === 0 && (
            <KnowledgeGrid controls={controls} report={report} srs={srs} onOpen={onPassport} />
          )}
          {panel === 1 && <Retention report={report} onPractice={onPractice} />}
          {panel === 2 && <TopicRecords groups={report.groups} onPractice={onPractice} />}
        </>
      )}
    </main>
  );
}
