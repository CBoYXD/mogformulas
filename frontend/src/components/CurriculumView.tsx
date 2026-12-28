import { BookOpen, Calculator } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useLibrary } from '../features/curriculum/hooks/useLibrary';
import { pluralFormulas, selectedCount, topicCards } from '../features/curriculum/engine/catalog';
import { LibraryFilters } from '../features/curriculum/components/LibraryFilters';
import { TopicIndex } from '../features/curriculum/components/TopicIndex';
import { FormulaGrid } from '../features/curriculum/components/FormulaCard';
import { TopicDialog } from '../features/curriculum/components/TopicDialog';
import type { CurriculumViewProps } from '../features/curriculum/types';

export { searchFormulas } from '../features/curriculum/engine/catalog';
export {
  GasGraphExample,
  LensRayExample,
  MotionGraphExample,
} from '../features/curriculum/components/PhysicsConcepts';

// Keep the index and search usable while the 3D renderer downloads.
const StudyModel = lazy(() => import('./StudyModel').then((m) => ({ default: m.StudyModel })));

export function CurriculumView({
  playerId,
  selectedTopicIds,
  onChangeSelectedTopics,
  onStartWithTopics,
  srs,
  onFlashcardReview,
  ...actions
}: CurriculumViewProps) {
  const { branches, topic, openTopic, searchResults, ...filters } = useLibrary();
  const { search, setSearch, gradeFilter } = filters;
  const selectedSet = new Set(selectedTopicIds);
  const activeSelectionCount = selectedCount(selectedSet);
  const visibleCount =
    searchResults?.length ??
    branches.reduce(
      (total, group) =>
        total + group.topics.reduce((sum, t) => sum + topicCards(t.id, gradeFilter).length, 0),
      0,
    );
  return (
    <main className="ui-sheet study">
      <header className="training-head">
        <div>
          <div className="ui-label">Математика та фізика · 7–11 класи</div>
          <h1 className="ui-title ui-page-title mt-1.5">Довідник формул</h1>
          <div className="lib-launch mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              data-testid="start-practice-btn"
              onClick={() => onStartWithTopics(selectedTopicIds, 'practice')}
              className="ui-btn ui-btn-gold"
            >
              <Calculator size={16} />
              Генератор задач
            </button>
            <button
              type="button"
              onClick={() => onStartWithTopics(selectedTopicIds, 'training')}
              className="ui-btn ui-btn-secondary"
            >
              <BookOpen size={16} />
              Класика · <span className="text-ink-2">{activeSelectionCount}</span>
            </button>
          </div>
        </div>
        <Suspense
          fallback={
            <div className="study-model" role="status">
              <div className="model-view col-span-full grid place-items-center">
                <span className="ui-loader">Завантаження моделі…</span>
              </div>
              <div className="model-caption" aria-hidden="true">
                &nbsp;
              </div>
            </div>
          }
        >
          <StudyModel />
        </Suspense>
      </header>
      <div id="library">
        <div className="section-title">
          <h2>Пошук і теми</h2>
          <span className="text-sm text-ink-2">
            {visibleCount} {pluralFormulas(visibleCount)}
          </span>
        </div>

        <LibraryFilters
          {...filters}
          selectedSet={selectedSet}
          onChangeSelectedTopics={onChangeSelectedTopics}
        />
        {searchResults !== null ? (
          <section className="mt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
              <h2 className="ui-heading text-lg" aria-live="polite">
                Знайдено формул: {searchResults.length}
              </h2>
              <button type="button" onClick={() => setSearch('')} className="ui-link">
                Очистити пошук
              </button>
            </div>
            {searchResults.length === 0 ? (
              <div className="ui-notice p-8 text-center text-sm">
                За запитом «{search}» формул не знайдено. Спробуйте інше ключове слово.
              </div>
            ) : (
              <FormulaGrid formulas={searchResults} variant="search" actions={actions} srs={srs} />
            )}
          </section>
        ) : (
          <TopicIndex
            branches={branches}
            grade={gradeFilter}
            srs={srs}
            selectedSet={selectedSet}
            onChangeSelectedTopics={onChangeSelectedTopics}
            onStartWithTopics={onStartWithTopics}
            onOpen={openTopic}
          />
        )}
        {topic && (
          <TopicDialog
            playerId={playerId}
            topic={topic}
            actions={actions}
            grade={gradeFilter}
            srs={srs}
            onClose={() => openTopic(null)}
            onFlashcardReview={onFlashcardReview}
            onStartWithTopics={onStartWithTopics}
          />
        )}
      </div>
    </main>
  );
}
