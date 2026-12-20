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
  const opponent = mine
    ? result.seats.find((seat) => seat.seatIndex !== mine.seatIndex)
    : undefined;
  const ratingLine =
    mine && !battle.settings ? `ELO: ${signed(mine.ratingDelta)} → ${mine.ratingAfter}` : null;
  const draw = result.winnerTeamId === null;
  if (draw) {
    return {
      tone: 'neutral',
      title: 'Нічия',
      line: mine ? `${mine.score} : ${opponent?.score ?? 0}` : 'Рівний рахунок.',
      ratingLine,
    };
  }
  if (mine === undefined) {
    return {
      tone: 'neutral',
      title: 'Матч завершено',
      line: 'Результат збережено.',
      ratingLine: null,
    };
  }
  if (mine.teamId === result.winnerTeamId) {
    return {
      tone: 'success',
      title: 'Перемога!',
      line: `${mine.score} : ${opponent?.score ?? 0}`,
      ratingLine,
    };
  }
  return {
    tone: 'danger',
    title: 'Поразка',
    line: `${mine.score} : ${opponent?.score ?? 0}`,
    ratingLine,
  };
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}
