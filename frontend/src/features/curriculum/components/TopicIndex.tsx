import { Calculator, CheckSquare, ChevronRight, Square } from 'lucide-react';
import { CORE_FORMULAS } from '../../../data/curatedCatalog';
import { getTopicMastery } from '../../../engine/srs';
import { MasteryMeter } from '../../../components/MasteryMeter';
import type { TopicSection } from '../../../types/curriculum';
import { pluralFormulas, topicCards, type Branch } from '../engine/catalog';
import type { CurriculumViewProps } from '../types';

type Props = Pick<CurriculumViewProps, 'onStartWithTopics' | 'srs' | 'onChangeSelectedTopics'> & {
  selectedSet: ReadonlySet<string>;
  branches: Branch[];
  onOpen: (topic: TopicSection) => void;
};

export function TopicIndex({
  branches,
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
        <section key={group.branch}>
          <div className="mb-3.5 flex flex-wrap items-end justify-between gap-x-3 border-b border-hair pb-2">
            <h2 className="ui-heading text-xl">{group.branch}</h2>
            <span className="ui-label">
              {group.subject === 'math' ? 'Математика' : 'Фізика'} · {group.topics.length}{' '}
              {group.topics.length === 1
                ? 'розділ'
                : group.topics.length < 5
                  ? 'розділи'
                  : 'розділів'}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {group.topics.map((topic) => {
              const count = topicCards(topic.id).length;
              const mastery = getTopicMastery(topic.id, CORE_FORMULAS, srs);
              const isChecked = selectedSet.has(topic.id);

              return (
                <div
                  key={topic.id}
                  className={`ui-card flex min-w-0 flex-col justify-between p-4 transition-colors ${
                    isChecked ? 'border-ink/50 bg-sheet-2' : 'hover:border-line'
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleTopic(topic.id)}
                      aria-pressed={isChecked}
                      aria-label={`Обрати тему ${topic.title}`}
                      className="flex min-h-10 w-full cursor-pointer items-start gap-2.5 text-left"
                    >
                      {isChecked ? (
                        <CheckSquare
                          className="mt-0.5 h-4 w-4 shrink-0 text-ink"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                      )}
                      <span>
                        <span className="ui-heading block text-base text-ink">{topic.title}</span>
                        <span className="mt-0.5 block text-xs text-ink-3">
                          {topic.grades} · {count} {pluralFormulas(count)}
                        </span>
                      </span>
                    </button>

                    <p className="mt-2.5 text-sm text-pretty text-ink-2">{topic.description}</p>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <MasteryMeter percent={mastery} />

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-2.5">
                      <button
                        type="button"
                        onClick={() => onOpen(topic)}
                        className="ui-link !min-h-8"
                      >
                        Довідник і картки
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartWithTopics([topic.id], 'practice')}
                        className="ui-btn ui-btn-secondary !min-h-8 !px-2.5 !text-xs"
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
