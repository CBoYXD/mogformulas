import { useMemo, useState } from 'react';
import { Ghost, LogIn, SlidersHorizontal, Swords, Trophy, Users } from 'lucide-react';
import type { DuelPage, RoomSettings } from '../types/battle';
import type { SrsMap } from '../types/curriculum';
import { ratingTier } from './battle/battlePresenter';
import type { RankedProps } from '../features/competition/components/RankedProps';
import { StandardDuel } from '../features/competition/components/StandardDuel';
import { QueueStatus } from '../features/competition/components/QueueStatus';
import { CustomRoom } from '../features/competition/components/CustomRoom';
import { FriendsPage } from '../features/competition/components/FriendsPage';
import { GhostPage } from '../features/competition/components/GhostPage';
import { SeasonPage } from '../features/competition/components/SeasonPage';
import { createCompetitionClient } from '../services/competition';
import { CompetitionContext } from '../features/competition/hooks/useCompetition';
import '../features/competition/competition.css';

interface DuelsHubProps extends RankedProps {
  page?: DuelPage;
  onPage?: (page: DuelPage) => void;
  srs?: SrsMap;
  onCourse?: (topic: string, id: string) => void;
  onReview?: (ids: string[]) => void;
}

const pages = [
  {
    key: 'play',
    label: 'Рейтингові',
    icon: Swords,
    hint: 'Оберіть режим, тему та складність. Обидва гравці отримають однаковий набір завдань.',
  },
  {
    key: 'room',
    label: 'Власна кімната',
    icon: SlidersHorizontal,
    hint: 'Зберіть набір формул, налаштуйте час на відповідь і запросіть друга за кодом.',
  },
  {
    key: 'friends',
    label: 'Друзі',
    icon: Users,
    hint: 'Порівнюйте точність за темами та змагайтеся на спільних слабких місцях.',
  },
  {
    key: 'ghost',
    label: 'Привид',
    icon: Ghost,
    hint: 'Зіграйте із записом друга або відкрийте для друзів власний результат.',
  },
  {
    key: 'season',
    label: 'Сезон',
    icon: Trophy,
    hint: 'Пройдіть шлях від бронзи до гросмейстера. Кожна рейтингова дуель змінює таблицю сезону.',
  },
] as const;

function Lobby(props: DuelsHubProps) {
  const {
    profile,
    queue,
    syncedAt,
    actions,
    onSignIn,
    connection,
    error,
    onPage,
    srs,
    onCourse,
    onReview,
  } = props;
  const [fallback, setPage] = useState<DuelPage>('play');
  const [uid, select] = useState<string>();
  const page = props.page ?? fallback;
  const active = pages.find((item) => item.key === page) ?? pages[0];
  const show = onPage ?? setPage;
  const live = connection === 'open' && !queue;
  const create = (settings: RoomSettings) =>
    actions.createRoom('duel', 'classic', 'formulas', 'medium', settings);
  const tier = ratingTier(profile.onlineRatingPoints);
  const authenticated = profile.isAuthenticated;
  return (
    <main className="ui-sheet md-hub cp-lobby">
      <header className="flex flex-col gap-4 border-b border-hair pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="ui-title ui-page-title">
            Онлайн-дуелі{' '}
            <span className="text-[0.7em] font-medium text-ink-2">1&nbsp;на&nbsp;1</span>
          </h1>
          <p className="ui-intro mt-2">{active.hint}</p>
        </div>

        <div className="shrink-0">
          {profile.isAuthenticated ? (
            <div className="flex flex-col items-start md:items-end">
              <span className="ui-label">Ваш ELO</span>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="text-2xl font-semibold text-mark tabular-nums">
                  {profile.onlineRatingPoints}
                </span>
                <span className="text-sm font-medium text-ink-2">{tier.name}</span>
              </div>
            </div>
          ) : (
            <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Увійти для дуелей
            </button>
          )}
        </div>
      </header>
      <nav aria-label="Розділи дуелей" className="cp-nav">
        {pages.map(({ key, label, icon: Icon }) => (
          <button
            type="button"
            key={key}
            data-testid={'duel-page-' + key}
            aria-current={key === page ? 'page' : undefined}
            onClick={() => show(key)}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      {page !== 'play' && queue && (
        <section className="cp-block cp-stack">
          <QueueStatus queue={queue} syncedAt={syncedAt} />
          <button type="button" className="ui-btn ui-btn-secondary" onClick={actions.queueLeave}>
            Скасувати пошук
          </button>
        </section>
      )}
      {page !== 'play' && error && (
        <p role="alert" className="ui-alert p-3 text-sm">
          {error}
        </p>
      )}
      {authenticated && !live && !queue && page !== 'play' && page !== 'season' && (
        <p role="status" className="cp-note">
          {connection === 'closed'
            ? 'Немає зв’язку з сервером дуелей.'
            : 'Підключаємося до сервера дуелей…'}
        </p>
      )}
      {page === 'play' ? (
        <StandardDuel {...props} />
      ) : page === 'season' ? (
        <SeasonPage />
      ) : !authenticated ? (
        <div className="cp-block cp-empty">
          Увійдіть, щоб змагатися з друзями та створювати власні кімнати.
        </div>
      ) : page === 'room' ? (
        <CustomRoom live={live} create={create} join={actions.joinRoom} />
      ) : page === 'friends' ? (
        <FriendsPage
          uid={uid}
          select={select}
          create={create}
          live={live}
          srs={srs ?? {}}
          ghost={(friend) => {
            select(friend);
            show('ghost');
          }}
          onCourse={onCourse}
          onReview={onReview}
        />
      ) : (
        <GhostPage
          uid={uid}
          select={select}
          live={live}
          play={actions.playGhost}
          friends={() => show('friends')}
        />
      )}
    </main>
  );
}

export function DuelsHub(props: DuelsHubProps) {
  const uid = props.profile.uid;
  const client = useMemo(() => createCompetitionClient(uid), [uid]);
  return (
    <CompetitionContext value={client}>
      <Lobby key={uid ?? 'guest'} {...props} />
    </CompetitionContext>
  );
}
