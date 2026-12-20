import { ArrowLeft } from 'lucide-react';
import type { RecordReview } from '../../engine/progress/review';
import type { SrsMap } from '../../types/curriculum';
import { usePracticeSetup } from './hooks/usePracticeSetup';
import { modes } from './modes';
import type { PracticeMode } from './types';
import type { ReviewLinks } from './components/Results';
import { Session } from './components/Session';
import { Setup } from './components/Setup';
import './practice.css';

interface Props extends ReviewLinks {
  mode: PracticeMode;
  topicIds: string[];
  topicId?: string;
  formulaId?: string;
  srs?: SrsMap;
  onRecord: RecordReview;
  onExit: () => void;
  onConfigure?: () => void;
}

export function PracticeView({
  mode,
  topicIds,
  srs = {},
  topicId,
  formulaId,
  onRecord,
  onExit,
  onConfigure,
  ...links
}: Props) {
  const setup = usePracticeSetup(mode, topicIds, srs, topicId, formulaId);
  return (
    <section className="pp-practice" data-practice={mode}>
      {setup.active ? (
        <Session
          key={setup.generation}
          plan={setup.active}
          onRecord={onRecord}
          replay={setup.start}
          exit={onExit}
          configure={() => {
            setup.configure();
            onConfigure?.();
          }}
          {...links}
        />
      ) : (
        <>
          <header className="pp-top">
            <button
              type="button"
              className="ui-icon-btn"
              aria-label="До тренувань"
              onClick={onExit}
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="ui-title">{modes[mode].title}</h1>
          </header>
          <Setup
            mode={mode}
            start={setup.start}
            settings={setup.settings}
            size={setup.size}
            attemptSize={setup.attemptSize}
            min={setup.min}
            onChange={setup.setSettings}
            hasMine={topicIds.length > 0}
            hasMistakes={Object.values(srs).some((record) => record.wrongCount > 0)}
          />
        </>
      )}
    </section>
  );
}
