import { Play } from 'lucide-react';
import { STUDY_TOPICS, type PracticeSettings } from '../engine/tasks';
import { studyCardsByTopic } from '../../../data/curatedCatalog';
import { modes } from '../modes';
import type { PracticeMode } from '../types';
import { PracticeMark } from './PracticeMark';

function Segments({
  title,
  options,
  value,
  update,
}: {
  title: string;
  options: [number, string][];
  value: number;
  update: (n: number) => void;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="ui-segment-track">
        {options.map(([key, label]) => (
          <button
            type="button"
            key={key}
            className="ui-choice"
            aria-pressed={value === key}
            onClick={() => update(key)}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Setup({
  mode,
  settings,
  onChange,
  size,
  attemptSize,
  min,
  hasMine,
  hasMistakes,
  start,
}: {
  mode: PracticeMode;
  settings: PracticeSettings;
  onChange: (s: PracticeSettings) => void;
  size: number;
  attemptSize: number;
  min: number;
  hasMine: boolean;
  hasMistakes: boolean;
  start: () => void;
}) {
  const { guide } = modes[mode];
  const set = (patch: Partial<PracticeSettings>) => onChange({ ...settings, ...patch });
  const full = mode === 'marathon';
  return (
    <div className="pp-setup ui-panel">
      <section className="pp-guide">
        <div className="pp-splash">
          <PracticeMark mode={mode} />
        </div>
        <h2 className="ui-title">{modes[mode].summary}</h2>
        <p>{guide}</p>
      </section>
      <section className="pp-options">
        <label>
          <span>Тема</span>
          <select
            className="ui-input"
            value={settings.topicId}
            onChange={(event) => set({ topicId: event.target.value })}
          >
            {!full && (
              <optgroup label="Добірки">
                <option value="">Увесь каталог</option>
                {hasMine && <option value="mine">Обрані в довіднику</option>}
                {hasMistakes && <option value="weak">Формули з помилками</option>}
                <option value="math">Уся математика</option>
                <option value="physics">Уся фізика</option>
              </optgroup>
            )}
            {(['math', 'physics'] as const).map((s) => (
              <optgroup key={s} label={s === 'math' ? 'Математика' : 'Фізика'}>
                {STUDY_TOPICS.filter((t) => t.subject === s).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} · {studyCardsByTopic(t.id).length}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {!full && (
          <Segments
            title={mode === 'pairs' ? 'Пар на полі' : 'Завдань за раз'}
            options={
              mode === 'pairs'
                ? [
                    [3, '3'],
                    [4, '4'],
                  ]
                : [
                    [6, '6'],
                    [10, '10'],
                    [15, '15'],
                  ]
            }
            value={settings.count}
            update={(count) => set({ count })}
          />
        )}
        {mode === 'missing' && (
          <>
            <Segments
              title="Скільки пропусків"
              options={[
                [1, 'Один'],
                [2, 'Два'],
              ]}
              value={settings.holes}
              update={(n) => set({ holes: n === 1 ? 1 : 2 })}
            />
            <Segments
              title="Час на запам’ятовування"
              options={[
                [2000, '2 с'],
                [4000, '4 с'],
                [7000, '7 с'],
              ]}
              value={settings.previewMs}
              update={(previewMs) => set({ previewMs })}
            />
          </>
        )}
        {mode === 'truth' && (
          <Segments
            title="На одну відповідь"
            options={[
              [5000, '5 с'],
              [10000, '10 с'],
              [0, 'Без таймера'],
            ]}
            value={settings.truthMs}
            update={(truthMs) => set({ truthMs })}
          />
        )}
        <p className="pp-note" role="status">
          {attemptSize < min
            ? mode === 'pairs'
              ? 'Для пар потрібні різні формули. Виберіть ширший набір.'
              : 'Виберіть тему з формулами.'
            : full
              ? 'Дистанція · ' + size + ' із ' + size + ' формул'
              : 'У наборі ' + size + ' · у цій спробі ' + attemptSize}
        </p>
        <button
          type="button"
          className="ui-btn ui-btn-gold"
          disabled={attemptSize < min}
          onClick={start}
        >
          <Play size={16} fill="currentColor" /> Розпочати
        </button>
      </section>
    </div>
  );
}
