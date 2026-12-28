import { useSearchShortcut } from '../../../hooks/usePageShortcut';
import { Search, X } from 'lucide-react';
import { PRESETS, selectedPreset } from '../engine/catalog';
import type { useLibrary } from '../hooks/useLibrary';

type Props = Pick<
  ReturnType<typeof useLibrary>,
  'search' | 'setSearch' | 'subjectFilter' | 'setSubjectFilter' | 'gradeFilter' | 'setGradeFilter'
> & {
  selectedSet: ReadonlySet<string>;
  onChangeSelectedTopics: (ids: string[]) => void;
};

export function LibraryFilters({
  search,
  setSearch,
  subjectFilter,
  setSubjectFilter,
  gradeFilter,
  setGradeFilter,
  selectedSet,
  onChangeSelectedTopics,
}: Props) {
  const searchInput = useSearchShortcut();
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 min-[72rem]:flex-row min-[72rem]:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <input
            type="search"
            ref={searchInput}
            aria-keyshortcuts="/"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Формула, величина чи тема"
            aria-label="Пошук формули"
            className="ui-input pl-9"
          />
        </div>

        <div role="group" aria-label="Предмет" className="ui-segment-track shrink-0 flex-wrap">
          {(
            [
              { id: 'all', label: 'Усі' },
              { id: 'math', label: 'Математика' },
              { id: 'physics', label: 'Фізика' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={subjectFilter === item.id}
              onClick={() => setSubjectFilter(item.id)}
              className="ui-choice flex-1 whitespace-nowrap px-2 text-xs sm:px-3 min-[72rem]:flex-none"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="Клас" className="ui-segment-track shrink-0 flex-wrap">
          {(['all', 7, 8, 9, 10, 11] as const).map((g) => (
            <button
              key={String(g)}
              type="button"
              aria-pressed={gradeFilter === g}
              onClick={() => setGradeFilter(g)}
              className="ui-choice flex-1 whitespace-nowrap px-1 text-xs sm:px-2.5 min-[72rem]:flex-none"
            >
              {g === 'all' ? 'Усі' : `${g} кл`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex min-w-0 flex-wrap items-center gap-2 text-ink-2">
          Набір
          <select
            className="ui-input min-h-9 w-auto max-w-full text-sm"
            value={selectedPreset(selectedSet)}
            onChange={(e) => onChangeSelectedTopics(PRESETS[Number(e.target.value)].topicIds)}
          >
            <option disabled value={-1}>
              Власний набір
            </option>
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <span className="text-ink-2">
          {selectedSet.size
            ? `Обрано тем: ${selectedSet.size}`
            : 'Позначте теми для власної практики'}
        </span>
        {selectedSet.size > 0 && (
          <button type="button" className="ui-link" onClick={() => onChangeSelectedTopics([])}>
            <X size={14} />
            Скинути
          </button>
        )}
      </div>
    </div>
  );
}
