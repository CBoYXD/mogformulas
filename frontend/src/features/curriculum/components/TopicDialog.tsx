import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Modal } from '../../../components/Modal';
import type { TopicSection } from '../../../types/curriculum';
import { topicCards, topicConcepts, pluralFormulas, type GradeFilter } from '../engine/catalog';
import type { CurriculumViewProps, FormulaActions } from '../types';
import { PhysicsConcepts } from './PhysicsConcepts';
import { Flashcards } from './Flashcards';
import { FormulaGrid } from './FormulaCard';

type Props = Pick<
  CurriculumViewProps,
  'playerId' | 'onStartWithTopics' | 'srs' | 'onFlashcardReview'
> & {
  topic: TopicSection;
  grade: GradeFilter;
  actions: FormulaActions;
  onClose: () => void;
};
type Page = 'list' | 'cards' | 'concepts';

export function TopicDialog({
  playerId,
  topic: openTopic,
  grade,
  actions,
  srs,
  onClose,
  onFlashcardReview,
  onStartWithTopics,
}: Props) {
  const [page, setPage] = useState<Page>('list');
  const [run, restart] = useState(0);
  const openTopicFormulas = topicCards(openTopic.id, grade);
  const openConcepts = topicConcepts(openTopic.id, grade);
  const tab = 'ui-choice !min-h-8 !px-2.5 !text-xs';
  return (
    <Modal label={`Довідник: ${openTopic.title}`} onClose={onClose} className="max-w-4xl">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-hair px-4 py-3.5 sm:px-6">
          <div>
            <div className="ui-label">
              {openTopic.branch} · {openTopic.grades} · {openTopicFormulas.length}{' '}
              {pluralFormulas(openTopicFormulas.length)}
            </div>
            <h2 className="ui-heading mt-0.5 text-xl sm:text-2xl">{openTopic.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити довідник"
            className="ui-icon-btn"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair bg-well px-4 py-2.5 sm:px-6">
          <div className="ui-segment-track flex-wrap">
            <button
              type="button"
              aria-pressed={page === 'list'}
              className={tab}
              onClick={() => setPage('list')}
            >
              Усі формули ({openTopicFormulas.length})
            </button>
            <button
              type="button"
              aria-pressed={page === 'cards'}
              className={tab}
              onClick={() => {
                restart(run + 1);
                setPage('cards');
              }}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Флешкартки
            </button>
            {openConcepts.length > 0 && (
              <button
                type="button"
                aria-pressed={page === 'concepts'}
                className={tab}
                onClick={() => setPage('concepts')}
              >
                Пояснення ({openConcepts.length})
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="ui-btn ui-btn-gold !min-h-8 !px-3 !text-xs"
              onClick={() => actions.onCourse(openTopic.id)}
            >
              До курсу
            </button>
            <button
              type="button"
              onClick={() => {
                const tid = openTopic.id;
                onClose();
                onStartWithTopics([tid], 'training');
              }}
              className="ui-btn ui-btn-secondary !min-h-8 !px-3 !text-xs"
            >
              Класика
            </button>
            <button
              type="button"
              onClick={() => {
                const tid = openTopic.id;
                onClose();
                onStartWithTopics([tid], 'practice');
              }}
              className="ui-btn ui-btn-primary !min-h-8 !px-3 !text-xs"
            >
              Задачі з теми
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {page === 'concepts' ? (
            <PhysicsConcepts openConcepts={openConcepts} />
          ) : page === 'cards' ? (
            <Flashcards
              playerId={playerId}
              key={run}
              formulas={openTopicFormulas}
              srs={srs}
              onFlashcardReview={onFlashcardReview}
            />
          ) : (
            <FormulaGrid formulas={openTopicFormulas} variant="topic" srs={srs} actions={actions} />
          )}
        </div>
      </div>
    </Modal>
  );
}
