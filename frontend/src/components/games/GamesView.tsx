import { useState } from 'react';
import type { SrsMap } from '../../types/curriculum';
import type { GameMode, RecordAttempt } from '../../engine/games/engine';
import { isPracticeMode, type PracticeMode } from '../../features/practice/types';
import { PracticeView } from '../../features/practice/PracticeView';
import { GameLobby } from './GameLobby';
import { useGameSetup } from './useGameSetup';
import { useWallet } from './useWallet';
import { TrainingHub, categoryOf } from './TrainingHub';
import './games.css';

export type TrainingMode = GameMode | PracticeMode;
export type ExplorePage = 'memory' | 'collection' | 'friends' | 'friend';

export interface GamesViewProps {
  topicIds: string[];
  initialMode?: Exclude<TrainingMode, 'classic'>;
  initialTopicId?: string;
  initialFormulaId?: string;
  srs?: SrsMap;
  onExplore?: (page: ExplorePage) => void;
  onModeChange?: (mode?: Exclude<TrainingMode, 'classic'>) => void;
  playerId?: string;
  onClassic: (topicIds?: string[]) => void;
  onDuels: () => void;
  onRecord: RecordAttempt;
  onRanked?: () => void;
  onReview?: (ids: string[]) => void;
  onCourse?: (topic: string, id: string) => void;
  onAsk?: (prompt: string) => void;
}

export function GamesView(props: GamesViewProps) {
  return <Games key={props.playerId ?? 'guest'} {...props} />;
}

function Games(props: GamesViewProps) {
  const { playerId, topicIds, initialMode, onModeChange } = props;
  const [mode, setMode] = useState<TrainingMode | null>(initialMode ?? null);
  const [category, setCategory] = useState(categoryOf(initialMode));
  const wallet = useWallet(playerId);
  const setup = useGameSetup(topicIds);

  function open(chosen?: TrainingMode) {
    window.scrollTo(0, 0);
    setMode(chosen ?? null);
    if (chosen !== 'classic') onModeChange?.(chosen);
  }

  return (
    <main className="ui-sheet mg-games">
      {wallet.volatile && (
        <p role="alert" className="ui-alert px-4 py-3 mb-4">
          Сховище браузера недоступне. Прогрес і рекорди збережуться лише до виходу з розділу.
        </p>
      )}
      {!mode ? (
        <TrainingHub
          category={category}
          onCategory={setCategory}
          progress={wallet.progress}
          onChoose={open}
          onPuzzle={props.onReview ? (id) => props.onReview?.([id]) : undefined}
        />
      ) : isPracticeMode(mode) ? (
        <PracticeView
          mode={mode}
          topicIds={topicIds}
          srs={props.srs}
          topicId={props.initialTopicId}
          formulaId={props.initialFormulaId}
          onRecord={props.onRecord}
          onReview={props.onReview}
          onCourse={props.onCourse}
          onAsk={props.onAsk}
          onExit={() => open()}
          onConfigure={() => onModeChange?.(mode)}
        />
      ) : (
        <GameLobby
          mode={mode}
          wallet={wallet}
          setup={setup}
          actions={props}
          onExit={() => open()}
        />
      )}
    </main>
  );
}
