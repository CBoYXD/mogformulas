// Only the received server snapshot controls which actions and results are shown.
import { WORLD_MAP } from '../../../data/topics';
import type {
  BattleSeat,
  BattleTeamId,
  BattleTeam,
  BattleQueue,
  BattleView,
  ConnectionState,
  BattleCancelReason,
} from '../../../types/battle';
import { DUEL_TOPIC_META, DIFFICULTY_META, FORMAT_LABELS } from './formats';
import { secondsOf } from './timing';
import { finishedOutcome, type BattleTone } from './outcome';
import { choiceModels, roundSubtitle, type ChoiceModel } from './questions';

export interface SeatModel {
  key: string;
  name: string;
  teamId: BattleTeamId;
  teamName: string | null;
  tierName: string;
  ratingPoints: number;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  isYou: boolean;
  score: number;
  streak: number;
  answered: number;
}

export interface BattleScreen {
  tone: BattleTone;
  title: string;
  subtitle: string;
  seats: SeatModel[];
  teams: BattleTeam[];
  stem: string | null;
  roundLabel: string | null;
  choices: ChoiceModel[];
  canAnswer: boolean;
  /** Whole seconds left in the open round or the settlement window; null when nothing is timed. */
  timerSeconds: number | null;
  resultLine: string | null;
  ratingLine: string | null;
  canToggleReady: boolean;
  readyLabel: string;
  canSwitchTeam: boolean;
  canRetry: boolean;
  canLeave: boolean;
  leaveLabel: string;
}

const CANCEL_TEXT: Record<BattleCancelReason, string> = {
  player_left: 'Хтось вийшов з матчу. Результат не зараховано до рейтингу.',
  disconnected: 'Гравець не повернувся вчасно. Результат не зараховано до рейтингу.',
  lost: 'Матч більше не активний на сервері. Результат не зараховано до рейтингу.',
  not_ready: 'Не всі гравці були готові вчасно.',
  expired: 'Час очікування минув.',
  settle_expired: 'Результат так і не вдалося зберегти. Матч не зараховано до рейтингу.',
};

export function cancelReasonText(reason: BattleCancelReason | null): string {
  return reason ? CANCEL_TEXT[reason] : 'Матч скасовано.';
}

export function describeQueue(
  queue: BattleQueue,
  remainingMs: number,
): { title: string; subtitle: string } {
  const modeName = queue.mode ? WORLD_MAP[queue.mode]?.name : undefined;
  const topicName = queue.topic ? DUEL_TOPIC_META[queue.topic]?.shortLabel : undefined;
  const diffName = queue.difficulty ? DIFFICULTY_META[queue.difficulty]?.label : undefined;
  const details = [modeName, topicName, diffName, FORMAT_LABELS[queue.format]]
    .filter(Boolean)
    .join(' · ');
  return {
    title: `Шукаємо суперника: ${details}`,
    subtitle: `Пошук триватиме ще ${secondsOf(remainingMs)} с. Можна скасувати в будь-який момент.`,
  };
}

export function describeBattle(
  battle: BattleView,
  connection: ConnectionState,
  remainingMs: number | null,
): BattleScreen {
  const you = battle.youSeatIndex !== null ? battle.seats[battle.youSeatIndex] : undefined;
  const seats = battle.seats.map((seat) => seatModel(seat, null));
  const choices = choiceModels(battle, connection, remainingMs);
  const base = {
    seats,
    teams: battle.teams,
    stem: null as string | null,
    roundLabel: null as string | null,
    choices,
    canAnswer: choices.some((choice) => !choice.disabled),
    timerSeconds: null as number | null,
    resultLine: null as string | null,
    ratingLine: null as string | null,
    canToggleReady: battle.status === 'waiting' && you !== undefined && connection === 'open',
    readyLabel: you?.ready ? 'Скасувати готовність' : 'Я готовий',
    canSwitchTeam: false,
    canRetry: battle.status === 'failed' && battle.settleRetryable && connection === 'open',
    canLeave: battle.status !== 'settling',
    leaveLabel:
      battle.settings && battle.status === 'playing'
        ? 'Завершити тренування'
        : leaveLabel(battle.status),
  };
  const offline = connection !== 'open' ? reconnectingPrefix(connection) : '';

  switch (battle.status) {
    case 'waiting':
      return {
        ...base,
        tone: 'neutral',
        title: 'Кімната очікує гравців',
        subtitle: `${offline}${waitingSubtitle(battle)}`,
        timerSeconds:
          remainingMs === null || battle.seats.some((seat) => !seat.connected)
            ? null
            : secondsOf(remainingMs),
      };
    case 'playing': {
      const round = battle.round;
      if (connection !== 'open') {
        // No answer prompt without a live socket: a tap could not reach the server, so none is drawn.
        return {
          ...base,
          tone: connection === 'closed' ? 'danger' : 'live',
          title: connection === 'closed' ? 'Зв’язок із сервером розірвано' : 'Перепідключення…',
          subtitle:
            connection === 'closed'
              ? 'Відповідь не приймається. Вийдіть з матчу, щоб повернутися до лобі.'
              : 'Відповідь не приймається, поки немає зв’язку.',
          choices: [],
          canAnswer: false,
          timerSeconds: null,
        };
      }
      return {
        ...base,
        tone: 'live',
        title: round ? `Питання ${round.index + 1} з ${round.total}` : 'Матч триває',
        subtitle: roundSubtitle(battle, remainingMs),
        stem: round?.stem ?? null,
        roundLabel: round ? `Питання ${round.index + 1} з ${round.total}` : null,
        timerSeconds: remainingMs === null ? null : secondsOf(remainingMs),
      };
    }
    case 'settling':
      return {
        ...base,
        tone: 'live',
        title: 'Зберігаємо результат',
        subtitle: battle.settings
          ? offline + 'Підбиваємо підсумки тренування.'
          : `${offline}Рейтинг оновлюється на сервері. Почекайте кілька секунд.`,
      };
    case 'failed':
      return {
        ...base,
        tone: 'danger',
        title: 'Не вдалося зберегти результат',
        subtitle: battle.settings
          ? offline + 'Сервер не зміг зберегти результат тренування.'
          : battle.settleRetryable
            ? `${offline}Матч ще не зараховано до рейтингу. Спробуйте зберегти ще раз.`
            : 'Матч не зараховано до рейтингу.',
        timerSeconds: remainingMs === null ? null : secondsOf(remainingMs),
      };
    case 'finished': {
      const outcome = finishedOutcome(battle, you?.seatIndex ?? null);
      return {
        ...base,
        tone: outcome.tone,
        title: outcome.title,
        subtitle: battle.settings
          ? 'Тренування завершено. Рейтинг не змінився.'
          : 'Матч завершено і збережено в рейтингу.',
        resultLine: outcome.line,
        ratingLine: outcome.ratingLine,
      };
    }
    case 'cancelled':
      return {
        ...base,
        tone: 'danger',
        title: 'Матч скасовано',
        subtitle: cancelReasonText(battle.cancelReason),
      };
  }
}

function seatModel(seat: BattleSeat, teamName: string | null): SeatModel {
  return {
    key: `seat-${seat.seatIndex}`,
    name: seat.isYou ? `${seat.callsign} (ви)` : seat.callsign,
    teamId: seat.teamId,
    teamName,
    tierName: seat.tierName,
    ratingPoints: seat.ratingPoints,
    ready: seat.ready,
    connected: seat.connected,
    isHost: seat.isHost,
    isYou: seat.isYou,
    score: seat.score,
    streak: seat.streak ?? 0,
    answered: seat.answered ?? 0,
  };
}

function waitingSubtitle(battle: BattleView): string {
  if (battle.seats.some((seat) => !seat.connected)) {
    return battle.origin === 'queue'
      ? 'Чекаємо на перепідключення. Якщо гравець не повернеться протягом 20 с після втрати зв’язку, матч буде скасовано.'
      : 'Чекаємо на перепідключення. Якщо гравець не повернеться протягом 20 с після втрати зв’язку, його місце звільниться.';
  }
  const seats = battle.seats.length;
  const needed = 2;
  if (seats < needed) return `Гравців ${seats} з ${needed}. Чекаємо на решту.`;
  const ready = battle.seats.filter((seat) => seat.ready).length;
  if (ready < seats)
    return `Готові ${ready} з ${seats}. Матч стартує, коли всі позначать готовність.`;
  return 'Усі готові. Стартуємо.';
}

function leaveLabel(status: BattleView['status']): string {
  switch (status) {
    case 'waiting':
      return 'Покинути кімнату';
    case 'playing':
    case 'failed':
      return 'Вийти без рейтингу';
    default:
      return 'Назад до лобі';
  }
}

function reconnectingPrefix(connection: ConnectionState): string {
  return connection === 'closed' ? 'Немає зв’язку. ' : 'Перепідключення… ';
}

/** Lobby helper: the other team in a two-team battle. */
export function otherTeam(team: BattleTeamId): BattleTeamId {
  return team === 'alpha' ? 'omega' : 'alpha';
}
