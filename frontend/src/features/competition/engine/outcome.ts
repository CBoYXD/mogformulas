import type { BattleView } from '../../../types/battle';

export type BattleTone = 'neutral' | 'live' | 'success' | 'danger';

export function finishedOutcome(
  battle: BattleView,
  youSeatIndex: number | null,
): { tone: BattleTone; title: string; line: string; ratingLine: string | null } {
  const result = battle.result;
  if (!result) return { tone: 'neutral', title: 'Матч завершено', line: '', ratingLine: null };
  const mine =
    youSeatIndex === null
      ? undefined
      : result.seats.find((seat) => seat.seatIndex === youSeatIndex);
  const winnerName = battle.teams.find((team) => team.id === result.winnerTeamId)?.name;
  const ratingLine =
    mine && !battle.settings ? `Рейтинг: ${signed(mine.ratingDelta)} → ${mine.ratingAfter}` : null;
  if ((battle.settings || (battle.mode === 'treasure' && battle.format === 'duel')) && mine) {
    const opponent = result.seats.find((seat) => seat.seatIndex !== mine.seatIndex);
    const draw = result.winnerTeamId === null;
    const won = mine.teamId === result.winnerTeamId;
    return {
      tone: draw ? 'neutral' : won ? 'success' : 'danger',
      title: draw ? 'Нічия' : won ? 'Перемога!' : 'Поразка',
      line: 'Ваш рахунок — ' + mine.score + '. Рахунок суперника — ' + (opponent?.score ?? 0) + '.',
      ratingLine,
    };
  }
  if (result.winnerTeamId === null) {
    return {
      tone: 'neutral',
      title: 'Нічия',
      line: 'Обидві команди набрали однаково очок.',
      ratingLine,
    };
  }
  if (mine === undefined) {
    return {
      tone: 'neutral',
      title: `Перемогла ${winnerName ?? 'команда'}`,
      line: 'Результат збережено.',
      ratingLine: null,
    };
  }
  if (mine.teamId === result.winnerTeamId) {
    return {
      tone: 'success',
      title: 'Перемога!',
      line: `${winnerName ?? 'Ваша команда'} лідирує.`,
      ratingLine,
    };
  }
  return {
    tone: 'danger',
    title: 'Поразка',
    line: `Перемогла ${winnerName ?? 'інша команда'}.`,
    ratingLine,
  };
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}
