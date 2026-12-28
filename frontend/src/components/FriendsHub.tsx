import { useMemo, useState } from 'react';
import { Bot, LogIn } from 'lucide-react';
import type { RoomSettings } from '../types/battle';
import type { ConnectionState } from '../types/battle';
import type { PlayerProfile, SrsMap } from '../types/curriculum';
import type { BattleActions } from '../features/competition/engine/commands';
import { createCompetitionClient } from '../services/competition';
import { CompetitionContext } from '../features/competition/hooks/useCompetition';
import { CompetitionBanner } from '../features/competition/components/CompetitionBanner';
import { FriendsPage } from '../features/competition/components/FriendsPage';
import '../features/competition/competition.css';

interface FriendsHubProps {
  profile: PlayerProfile;
  srs: SrsMap;
  connection: ConnectionState;
  inQueue: boolean;
  error: string | null;
  actions: BattleActions;
  onSignIn: () => void;
  onCourse: (topic: string, id: string) => void;
  onReview: (ids: string[]) => void;
  onOpenRoom: () => void;
  onBots: () => void;
}

export function FriendsHub({
  profile,
  srs,
  connection,
  inQueue,
  error,
  actions,
  onSignIn,
  onCourse,
  onReview,
  onOpenRoom,
  onBots,
}: FriendsHubProps) {
  const [selectedUid, setSelectedUid] = useState<string>();
  const uid = profile.uid;
  const client = useMemo(() => createCompetitionClient(uid), [uid]);
  const live = connection === 'open' && !inQueue;
  const create = (settings: RoomSettings) => {
    actions.createRoom('duel', 'classic', 'formulas', 'medium', settings);
    onOpenRoom();
  };

  return (
    <CompetitionContext value={client}>
      <main className="ui-sheet cp-lobby">
        <header className="border-b border-hair pb-5">
          <h1 className="ui-title ui-page-title">Друзі</h1>
          <p className="ui-intro mt-1.5">
            Порівнюйте точність за темами та запускайте дуелі на спільних слабких місцях.
          </p>
        </header>

        {error && (
          <p role="alert" className="ui-alert p-3 text-sm">
            {error}
          </p>
        )}

        {profile.isAuthenticated && !live && !inQueue && (
          <p role="status" className="cp-note">
            {connection === 'closed'
              ? 'Немає зв’язку з сервером дуелей.'
              : 'Підключаємося до сервера дуелей…'}
          </p>
        )}

        {!profile.isAuthenticated ? (
          <CompetitionBanner kind="friends">
            <h2>Тренуйтеся з друзями</h2>
            <p className="cp-note mt-1.5 max-w-xl">
              Увійдіть, щоб додавати суперників за логіном, переглядати історію зустрічей і
              тренувати формули разом.
            </p>
            <div className="cp-banner-actions">
              <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Увійти в акаунт
              </button>
              <button type="button" onClick={onBots} className="ui-btn ui-btn-secondary">
                <Bot size={17} /> Грати проти бота
              </button>
            </div>
          </CompetitionBanner>
        ) : (
          <FriendsPage
            key={uid ?? 'guest'}
            uid={selectedUid}
            select={setSelectedUid}
            create={create}
            live={live}
            srs={srs}
            onCourse={onCourse}
            onReview={onReview}
            onChallenge={() => {
              if (!live) return;
              actions.createRoom('duel', 'classic', 'all', 'medium');
              onOpenRoom();
            }}
          />
        )}
      </main>
    </CompetitionContext>
  );
}
