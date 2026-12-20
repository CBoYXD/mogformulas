import { useMemo, type CSSProperties } from 'react';
import { Check, Compass } from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP } from '../../../data/topics';
import { loadGameProgress } from '../../../services/gameProgress';
import { DuelArt } from '../../../components/battle/DuelArt';
import { FORMAT_LABELS, formatRules } from '../engine/formats';
import { LootLegend } from '../../../components/games/Catch';
import type { BattleFormat } from '../../../types/battle';
import type { WorldMode } from '../../../types/curriculum';
import type { RankedProps } from './RankedProps';

const TRAINING_LINKS: Record<WorldMode, string> = {
  classic: 'Повторити формули',
  sapper: 'До реактора',
  terminal: 'До бліцу',
  treasure: 'До скарбнички',
};

interface Props extends Pick<
  RankedProps,
  'selectedWorld' | 'onSelectWorld' | 'onOpenTutorial' | 'profile'
> {
  searching: boolean;
  format: BattleFormat;
  setFormat: (key: BattleFormat) => void;
}

export function DuelRules({
  selectedWorld,
  onSelectWorld,
  onOpenTutorial,
  profile,
  searching,
  format,
  setFormat,
}: Props) {
  const equipment = useMemo(() => loadGameProgress(profile.uid ?? undefined), [profile.uid]);
  const activeWorld = WORLD_MAP[selectedWorld];
  const vault = selectedWorld === 'treasure';
  return (
    <div className="space-y-6 lg:col-span-7">
      {' '}
      <section aria-labelledby="duels-mode-heading">
        <h2 id="duels-mode-heading" className="ui-heading text-xl">
          Режим дуелі
        </h2>

        <ul className="ui-mode-grid mt-3">
          {WORLD_CONFIGS.map((world) => {
            const isSelected = world.id === selectedWorld;
            return (
              <li key={world.id} style={{ '--c': world.accentHex } as CSSProperties}>
                <button
                  type="button"
                  data-testid={`world-card-${world.id}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectWorld(world.id)}
                  className="ui-mode-card"
                  disabled={searching}
                >
                  <span className="mode-icon" data-mode={world.id} aria-hidden="true">
                    <DuelArt world={world.id} skin={equipment.skin} badge={equipment.badge} />
                  </span>
                  <span className="ui-mode-copy">
                    <span className="ui-heading block text-base sm:text-lg">{world.name}</span>
                    <span className="mt-0.5 block text-sm text-pretty text-ink-2">
                      {world.mechanicPrimary}
                    </span>
                  </span>
                  <span className="ui-mode-check" aria-hidden="true">
                    <Check className="h-full w-full" strokeWidth={2.75} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {vault ? (
        <section aria-labelledby="treasure-duel-heading" className="space-y-3">
          <h2 className="ui-heading text-xl" id="treasure-duel-heading">
            Правила матчу
          </h2>
          <p className="text-sm text-ink-2">{formatRules(format, selectedWorld)}</p>
          <LootLegend />
        </section>
      ) : (
        <fieldset disabled={searching}>
          <legend className="ui-heading mb-3 text-xl">Правила матчу</legend>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {(Object.keys(FORMAT_LABELS) as BattleFormat[]).map((key) => (
              <label
                key={key}
                className={
                  'flex gap-2 items-center cursor-pointer text-sm font-semibold rounded-xl p-3 border md:gap-1.5 md:px-2 xl:gap-2 xl:px-3 ' +
                  (format === key ? 'border-mark bg-sheet-2' : 'border-hair')
                }
              >
                <input
                  type="radio"
                  className="accent-mark"
                  name="format"
                  value={key}
                  checked={key === format}
                  onChange={() => setFormat(key)}
                />
                {key === 'duel' ? 'Стандарт' : FORMAT_LABELS[key]}
              </label>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-2" aria-live="polite">
            {formatRules(format, selectedWorld)}
          </p>
        </fieldset>
      )}
      <section aria-labelledby="duels-launch-heading" className="border-t border-hair pt-4">
        <div aria-live="polite">
          <h2 id="duels-launch-heading" className="ui-heading flex items-center gap-2 text-lg">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: activeWorld.accentHex }}
              aria-hidden="true"
            />
            {activeWorld.name}
          </h2>
          <p className="mt-2 text-pretty text-sm text-ink-2">
            {format !== 'duel' && selectedWorld === 'classic'
              ? 'Оберіть один із чотирьох варіантів мишею, дотиком або клавішами 1–4.'
              : activeWorld.tagline}
            {format === 'duel' &&
              !vault &&
              selectedWorld !== 'classic' &&
              ' Підказка прибере хибний варіант і зменшить винагороду за правильну відповідь на один бал.'}
          </p>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-sm text-ink-2">Самостійне тренування</span>
          <button
            type="button"
            data-testid="open-tutorial-btn"
            onClick={() => onOpenTutorial(selectedWorld)}
            className="ui-btn ui-btn-secondary text-sm"
          >
            <Compass className="h-3.5 w-3.5 text-mark" aria-hidden="true" />
            {TRAINING_LINKS[selectedWorld]}
          </button>
        </div>
      </section>
    </div>
  );
}
