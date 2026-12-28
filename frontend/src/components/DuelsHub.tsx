import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  ChevronRight,
  History,
  LogIn,
  SlidersHorizontal,
  Swords,
  Users,
} from 'lucide-react';
import type { BattleFormat, DuelPage, DuelTopic, RoomSettings } from '../types/battle';
import type { ModeDifficulty } from '../types/curriculum';
import type { DuelHistoryItem } from '../types/competition';
import { ratingTier } from './battle/battlePresenter';
import type { RankedProps } from '../features/competition/components/RankedProps';
import { DuelArt } from '../features/competition/components/DuelArt';
import { StandardDuel } from '../features/competition/components/StandardDuel';
import { UnrankedPage } from '../features/competition/components/UnrankedPage';
import { QueueStatus } from '../features/competition/components/QueueStatus';
import { CustomRoom } from '../features/competition/components/CustomRoom';
import { JoinRoom } from '../features/competition/components/JoinRoom';
import { RankedOptions } from '../features/competition/components/RankedOptions';
import { HistoryPage } from '../features/competition/components/HistoryPage';
import {
  FormatPicker,
  type FormatSelection,
} from '../features/competition/components/FormatPicker';
import {
  DUEL_TOPIC_META,
  FORMAT_LABELS,
  effectiveEloPct,
  formatRules,
} from '../features/competition/engine/formats';
import { useBotHistory } from '../features/competition/hooks/useBotHistory';
import { createCompetitionClient } from '../services/competition';
import { CompetitionContext, useCompetition } from '../features/competition/hooks/useCompetition';
import '../features/competition/competition.css';

interface DuelsHubProps extends RankedProps {
  page?: DuelPage;
  onPage?: (page: DuelPage) => void;
  onPracticeMistakes?: (formulaIds: string[]) => void;
}

const OUTCOME_BADGE = {
  win: { label: 'П', cls: 'bg-good/15 text-good' },
  loss: { label: 'Пр', cls: 'bg-bad/15 text-bad' },
  draw: { label: 'Н', cls: 'bg-well text-ink-2' },
} as const;

type RecentMatch = {
  id: string;
  playedAt: string;
  source: 'bot' | 'online';
  format: string;
  opponentName: string;
  opponentRating: number | null;
  myScore: number;
  theirScore: number;
  outcome: 'win' | 'loss' | 'draw';
  mistakes: number;
};

function RecentMatches({
  playerId,
  authenticated,
  onOpenHistory,
}: {
  playerId: string | null;
  authenticated: boolean;
  onOpenHistory: () => void;
}) {
  const client = useCompetition();
  const [online, setOnline] = useState<DuelHistoryItem[]>([]);
  const botHistory = useBotHistory(playerId);

  useEffect(() => {
    if (!authenticated) return;
    const ctrl = new AbortController();
    client
      .history(ctrl.signal)
      .then((res) => setOnline(res.matches))
      .catch(() => setOnline([]));
    return () => ctrl.abort();
  }, [authenticated, client]);

  const items = useMemo<RecentMatch[]>(() => {
    const bots: RecentMatch[] = botHistory.map((m) => ({
      id: m.id,
      playedAt: m.playedAt,
      source: 'bot',
      format: m.format,
      opponentName: m.botName,
      opponentRating: m.botRating,
      myScore: m.myScore,
      theirScore: m.theirScore,
      outcome: m.outcome,
      mistakes: m.mistakes,
    }));
    const live: RecentMatch[] = authenticated
      ? online.map((m) => ({
          id: m.id,
          playedAt: m.playedAt,
          source: 'online',
          format: m.format,
          opponentName: m.opponentName,
          opponentRating: m.opponentRating,
          myScore: m.myScore,
          theirScore: m.theirScore,
          outcome: m.outcome,
          mistakes: m.mistakes,
        }))
      : [];
    return [...bots, ...live]
      .sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt))
      .slice(0, 4);
  }, [authenticated, botHistory, online]);

  return (
    <section className="ui-panel p-4 sm:p-5" aria-labelledby="recent-matches-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="recent-matches-heading" className="ui-heading text-base">
          Останні ігри
        </h2>
        <button type="button" className="ui-link -my-2 text-sm font-medium" onClick={onOpenHistory}>
          Уся історія
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>

      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-2">
          Поки немає зіграних матчів. Оберіть «Грати онлайн» або спробуйте партію проти бота.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-hair">
          {items.map((m) => {
            const badge = OUTCOME_BADGE[m.outcome];
            return (
              <li key={m.source + '-' + m.id}>
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="flex w-full items-center gap-3 py-2.5 text-left transition hover:opacity-85"
                >
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--ui-radius-sm)] text-xs font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <span className="truncate">{m.opponentName}</span>
                      {m.opponentRating !== null && (
                        <span className="text-xs font-medium text-ink-2 tabular-nums">
                          ({m.opponentRating})
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-2">
                      <span>{(FORMAT_LABELS as Record<string, string>)[m.format] ?? m.format}</span>
                      <span>·</span>
                      <span>{m.source === 'bot' ? 'Бот' : 'Онлайн'}</span>
                      {m.mistakes > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-bad">помилок: {m.mistakes}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-base font-semibold tabular-nums text-ink">
                    {m.myScore}:{m.theirScore}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PlayWithFriend({
  format,
  setFormat,
  live,
  authenticated,
  onSignIn,
  create,
  createStandard,
  join,
}: FormatSelection & {
  live: boolean;
  authenticated: boolean;
  onSignIn: () => void;
  create: (settings: RoomSettings) => void;
  createStandard: (format: BattleFormat, topic: DuelTopic, difficulty: ModeDifficulty) => void;
  join: (code: string) => void;
}) {
  const [mode, setMode] = useState<'quick' | 'custom'>('quick');
  const [topic, setTopic] = useState<DuelTopic>('all');
  const [difficulty, setDifficulty] = useState<ModeDifficulty>('medium');

  if (!authenticated) {
    return (
      <div className="cp-block cp-empty">
        <h2 className="ui-heading text-lg">Гра з другом доступна після входу</h2>
        <p className="cp-note mt-1.5">
          Увійдіть, щоб створювати кімнати, підключатися за кодом або збирати власні набори формул.
        </p>
        <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold mt-4">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Увійти
        </button>
      </div>
    );
  }

  return (
    <div className="cp-stack">
      <div className="ui-segment-track w-fit">
        <button
          type="button"
          className="ui-choice"
          aria-pressed={mode === 'quick'}
          onClick={() => setMode('quick')}
        >
          <Users size={15} aria-hidden="true" />
          Швидка кімната
        </button>
        <button
          type="button"
          data-testid="custom-room-toggle"
          className="ui-choice"
          aria-pressed={mode === 'custom'}
          onClick={() => setMode('custom')}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          Власні формули
        </button>
      </div>

      {mode === 'custom' ? (
        <CustomRoom live={live} create={create} join={join} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <section className="ui-panel @container space-y-5 p-4 sm:p-5 lg:col-span-7">
            <div>
              <h2 className="ui-heading mb-3 text-base">Формат кімнати</h2>
              <FormatPicker compact value={format} onChange={setFormat} />
              <p className="mt-3 text-sm text-ink-2">{formatRules(format)}</p>
            </div>

            <RankedOptions
              topic={topic}
              setTopic={setTopic}
              difficulty={difficulty}
              setDifficulty={setDifficulty}
              searching={false}
              eloPct={effectiveEloPct(topic, difficulty)}
              isBlitz={format === 'blitz'}
            />
          </section>

          <aside className="ui-panel @container space-y-4 p-4 sm:p-5 lg:col-span-5">
            <h2 className="ui-heading text-base">Створити або приєднатися</h2>
            <p className="text-sm text-ink-2">
              Створіть код для друга на обрану тему ({DUEL_TOPIC_META[topic].shortLabel}) або
              введіть отриманий код нижче.
            </p>
            <button
              type="button"
              disabled={!live}
              onClick={() => createStandard(format, topic, difficulty)}
              className="ui-btn ui-btn-gold w-full min-h-11"
            >
              Створити кімнату
            </button>
            <div>
              <JoinRoom live={live} join={join} />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

const playModes = [
  ['online', Swords, 'Рейтингова дуель проти іншого гравця'],
  ['unranked', Bot, '6 суперників · від 800 до 2000 Elo'],
  ['friend', Users, 'Кімната за кодом або власні формули'],
  ['history', History, 'Помилки й порівняння відповідей'],
] as const;

const SUBPAGE_META: Record<Exclude<DuelPage, 'play'>, { title: string; subtitle: string }> = {
  online: {
    title: 'Грати онлайн',
    subtitle: 'Рейтингові дуелі 1 на 1 на ELO проти живого суперника.',
  },
  unranked: {
    title: 'Проти ботів',
    subtitle: '6 суперників із різним рейтингом (800–2000). Без впливу на ELO.',
  },
  friend: {
    title: 'Грати з другом',
    subtitle: 'Швидка кімната за кодом або власний набір формул.',
  },
  history: {
    title: 'Історія ігор',
    subtitle: 'Переглядайте зіграні партії, ваші помилки та відповіді суперника.',
  },
};

function Lobby(props: DuelsHubProps) {
  const { profile, queue, syncedAt, actions, onSignIn, connection, error, onPage } = props;
  const [fallback, setPage] = useState<DuelPage>('play');
  const [format, setFormat] = useState<BattleFormat>(queue?.format ?? 'duel');
  const page = props.page ?? fallback;
  const show = onPage ?? setPage;
  const live = connection === 'open' && !queue;
  const authenticated = profile.isAuthenticated;
  const tier = ratingTier(profile.onlineRatingPoints);
  const playerId = authenticated ? (profile.uid ?? null) : null;

  const createCustom = (settings: RoomSettings) =>
    actions.createRoom('duel', 'classic', 'formulas', 'medium', settings);

  return (
    <main className="ui-sheet cp-lobby">
      {page === 'play' ? (
        <>
          <header className="cp-entry-heading">
            <div>
              <h1 className="ui-title ui-page-title">Грати</h1>
              <p className="ui-intro mt-1.5">
                Дуелі 1 на 1 · онлайн з гравцями або без входу з ботами.
              </p>
            </div>
            <div className="shrink-0">
              {authenticated ? (
                <div className="flex flex-col items-start md:items-end">
                  <span className="ui-label">Ваш Elo</span>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="text-[1.375rem] leading-tight font-semibold text-ink tabular-nums">
                      {profile.onlineRatingPoints}
                    </span>
                    <span className="text-sm font-medium text-ink-2">{tier.name}</span>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={onSignIn} className="ui-btn ui-btn-secondary">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Увійти для рейтингу
                </button>
              )}
            </div>
          </header>

          {queue && (
            <section className="cp-block cp-stack">
              <QueueStatus queue={queue} syncedAt={syncedAt} />
              <button
                type="button"
                className="ui-btn ui-btn-secondary w-fit"
                onClick={actions.queueLeave}
              >
                Скасувати пошук
              </button>
            </section>
          )}

          {error && (
            <p role="alert" className="ui-alert p-3 text-sm">
              {error}
            </p>
          )}

          <div className="cp-play">
            <section aria-label="Формати дуелей" className="cp-preview">
              <DuelArt key={format} format={format} />
              <h2 className="ui-heading text-lg">
                Формат дуелі<span className="sr-only"> · {FORMAT_LABELS[format]}</span>
              </h2>
              <FormatPicker compact value={format} onChange={setFormat} />
              <p className="cp-note" aria-live="polite">
                {formatRules(format)}
              </p>
            </section>
            <nav aria-label="Режими гри" className="cp-modes">
              {playModes.map(([key, Icon, description]) => (
                <button
                  key={key}
                  type="button"
                  data-testid={'duel-page-' + key}
                  onClick={() => show(key)}
                  className="cp-tile"
                  data-mode={key}
                >
                  <span className="cp-mode-icon">
                    <Icon size={23} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong>{SUBPAGE_META[key].title}</strong>
                    <span className="cp-tile-note">{description}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              ))}
            </nav>
          </div>
          <RecentMatches
            playerId={playerId}
            authenticated={authenticated}
            onOpenHistory={() => show('history')}
          />
        </>
      ) : (
        <>
          <header className="space-y-3 border-b border-hair pb-5">
            <button
              type="button"
              className="ui-link text-sm font-medium text-ink-2 hover:text-ink"
              onClick={() => show('play')}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Назад до «Грати»
            </button>
            <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="ui-title ui-page-title">{SUBPAGE_META[page].title}</h1>
                <p className="ui-intro mt-1">{SUBPAGE_META[page].subtitle}</p>
              </div>
              {authenticated && (
                <div className="shrink-0 text-left md:text-right">
                  <span className="ui-label">Ваш Elo</span>
                  <div className="text-[1.375rem] leading-tight font-semibold text-ink tabular-nums">
                    {profile.onlineRatingPoints}
                  </div>
                </div>
              )}
            </div>
          </header>

          {page !== 'online' && queue && (
            <section className="cp-block cp-stack">
              <QueueStatus queue={queue} syncedAt={syncedAt} />
              <button
                type="button"
                className="ui-btn ui-btn-secondary w-fit"
                onClick={actions.queueLeave}
              >
                Скасувати пошук
              </button>
            </section>
          )}
          {page !== 'online' && error && (
            <p role="alert" className="ui-alert p-3 text-sm">
              {error}
            </p>
          )}
          {authenticated && !live && !queue && page === 'friend' && (
            <p role="status" className="cp-note">
              {connection === 'closed'
                ? 'Немає зв’язку з сервером дуелей.'
                : 'Підключаємося до сервера дуелей…'}
            </p>
          )}

          {page === 'online' ? (
            <StandardDuel {...props} format={format} setFormat={setFormat} />
          ) : page === 'unranked' ? (
            <UnrankedPage
              format={format}
              setFormat={setFormat}
              playerId={playerId}
              onPlayBot={props.onPlayBot}
              onCustomRoom={() => show('friend')}
            />
          ) : page === 'friend' ? (
            <PlayWithFriend
              format={format}
              setFormat={setFormat}
              live={live}
              authenticated={authenticated}
              onSignIn={onSignIn}
              create={createCustom}
              createStandard={(selected, topic, difficulty) =>
                actions.createRoom(selected, 'classic', topic, difficulty)
              }
              join={actions.joinRoom}
            />
          ) : (
            <HistoryPage
              playerId={playerId}
              authenticated={authenticated}
              onRematchBot={props.onPlayBot}
              onPracticeMistakes={props.onPracticeMistakes}
            />
          )}
        </>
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
