import { useState, useRef } from 'react';
import { ArrowUp, ArrowDown, Settings2 } from 'lucide-react';
import { useCompetition } from '../hooks/useCompetition';
import type { RoomSettings } from '../../../types/battle';
import { useCompetitionData } from '../hooks/useCompetitionData';
import { FormulaPicker } from './FormulaPicker';
import { ReadPanel } from './Feedback';
import { JoinRoom } from './JoinRoom';
import type { BattleActions } from '../engine/commands';
import { RoomRules } from './RoomRules';

export function CustomRoom({
  live,
  create,
  join,
}: {
  live: boolean;
  join: BattleActions['joinRoom'];
  create: (settings: RoomSettings) => void;
}) {
  const competition = useCompetition();
  const catalog = useCompetitionData(competition.catalog);
  const settings = useRef<HTMLElement>(null);
  const formulas = useRef<HTMLElement>(null);
  const [selected, change] = useState<string[]>([]);
  return (
    <ReadPanel state={catalog}>
      {(data) => (
        <div className="cp-columns cp-custom">
          <section className="cp-stack" tabIndex={-1} ref={formulas}>
            <h2 className="ui-heading text-lg">Формули для дуелі</h2>
            <FormulaPicker
              selected={selected}
              change={change}
              options={data.formulas}
              maximum={data.maxRounds}
            />
            {selected.length > 0 && (
              <button
                className="ui-btn ui-btn-secondary cp-back-to-rules"
                type="button"
                onClick={() => {
                  settings.current?.focus({ preventScroll: true });
                  settings.current?.scrollIntoView({ block: 'nearest' });
                }}
              >
                <ArrowUp size={16} />
                До правил · обрано {selected.length}
              </button>
            )}
          </section>
          <aside tabIndex={-1} ref={settings} className="cp-stack cp-block @container">
            <h2 className="ui-heading flex items-center gap-2 text-base">
              <Settings2 size={18} className="text-ink-2" />
              Власні правила
            </h2>
            <button
              type="button"
              className="ui-link text-mark self-start min-[62rem]:hidden"
              onClick={() => {
                formulas.current?.focus({ preventScroll: true });
                formulas.current?.scrollIntoView({ block: 'start' });
              }}
            >
              <ArrowDown size={16} />
              {selected.length ? 'Змінити формули · ' + selected.length : 'Обрати формули'}
            </button>
            <RoomRules
              catalog={data}
              target={{ kind: 'custom', formulaIds: selected }}
              live={live}
              create={create}
            />
            <JoinRoom live={live} join={join} />
          </aside>
        </div>
      )}
    </ReadPanel>
  );
}
