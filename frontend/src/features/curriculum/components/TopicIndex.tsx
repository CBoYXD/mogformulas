import { Calculator, CheckSquare, ChevronRight, Square } from 'lucide-react';
import { CourseSketch } from '../../../components/courses/CourseSketch';
import { getTopicMastery } from '../../../engine/srs';
import { MasteryMeter } from '../../../components/MasteryMeter';
import type { TopicSection } from '../../../types/curriculum';
import { pluralFormulas, topicCards, type Branch, type GradeFilter } from '../engine/catalog';
import type { CurriculumViewProps } from '../types';

type Props = Pick<CurriculumViewProps, 'onStartWithTopics' | 'srs' | 'onChangeSelectedTopics'> & {
  selectedSet: ReadonlySet<string>;
  branches: Branch[];
  grade: GradeFilter;
  onOpen: (topic: TopicSection) => void;
};

export function TopicIndex({
  branches,
  grade,
  selectedSet,
  onChangeSelectedTopics,
  onStartWithTopics,
  srs,
  onOpen,
}: Props) {
  const toggleTopic = (id: string) => {
    const next = new Set(selectedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChangeSelectedTopics([...next]);
  };
  return (
    <div className="mt-7 space-y-8">
      {branches.map((group) => (
        <section key={group.branch} className="lib-branch">
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-3 border-b border-hair pb-2">
            <h2 className="ui-heading text-lg">{group.branch}</h2>
            <span className="ui-label">
              {group.subject === 'math' ? 'Математика' : 'Фізика'} · {group.topics.length}{' '}
              {group.topics.length === 1
                ? 'розділ'
                : group.topics.length < 5
                  ? 'розділи'
                  : 'розділів'}
            </span>
          </div>

          <div
            className="lib-topics grid gap-3"
            data-subject={group.subject}
            data-count={group.topics.length}
          >
            {group.topics.map((topic) => {
              const cards = topicCards(topic.id, grade);
              const count = cards.length;
              const mastery = getTopicMastery(topic.id, cards, srs);
              const isChecked = selectedSet.has(topic.id);

              return (
                <div
                  key={topic.id}
                  className={`ui-card min-w-0 p-4 ${
                    isChecked
                      ? 'border-transparent bg-[color-mix(in_srgb,var(--ui-brand)_22%,var(--ui-sheet))]'
                      : ''
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleTopic(topic.id)}
                      aria-pressed={isChecked}
                      className="flex min-h-10 w-full cursor-pointer items-start gap-2.5 text-left"
                    >
                      <span className="sr-only">Обрати тему </span>
                      {isChecked ? (
                        <CheckSquare
                          className="mt-0.5 h-4 w-4 shrink-0 text-mark"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                      )}
                      <span>
                        <span className="ui-heading block text-base text-ink">{topic.title}</span>
                        <span className="mt-0.5 block text-xs text-ink-2">
                          {grade === 'all' ? topic.grades : grade + ' кл.'} · {count}{' '}
                          {pluralFormulas(count)}
                        </span>
                      </span>
                      <CourseSketch topic={topic.id} />
                    </button>

                    <p className="mt-2.5 text-sm text-pretty text-ink-2">{topic.description}</p>
                  </div>

                  <div className="space-y-2.5">
                    <MasteryMeter percent={mastery} />

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-2.5">
                      <button
                        type="button"
                        onClick={() => onOpen(topic)}
                        className="ui-link text-xs"
                      >
                        Довідник і картки
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartWithTopics([topic.id], 'practice')}
                        className="ui-btn ui-btn-secondary ui-btn-sm"
                      >
                        <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                        Задачі
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
