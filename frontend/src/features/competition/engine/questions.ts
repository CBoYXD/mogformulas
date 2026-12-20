import type { BattleChoice, BattleView, ConnectionState } from '../../../types/battle';

export type ChoiceState = 'open' | 'picked' | 'correct' | 'wrong' | 'locked';

export interface ChoiceModel {
  id: string;
  label: string;
  state: ChoiceState;
  disabled: boolean;
  note: string | null;
}

export function canSubmitAnswer(
  battle: BattleView,
  connection: ConnectionState,
  remainingMs: number | null,
): boolean {
  return choiceModels(battle, connection, remainingMs).some((choice) => !choice.disabled);
}

type Review = NonNullable<BattleView['reviews']>[number];
export type BattleMistake = Review & { secondChoice?: string | null; corrected?: boolean };

export function battleMistakes(battle: BattleView): BattleMistake[] {
  if (battle.status !== 'finished' || !battle.reviews) return [];
  return battle.reviews.filter((item) => item.given !== item.expected);
}

export function choiceModels(
  battle: BattleView,
  connection: ConnectionState,
  remainingMs: number | null,
): ChoiceModel[] {
  const round = battle.round;
  if (battle.status !== 'playing' || !round) return [];
  const open =
    !round.revealed && round.myChoiceId === null && connection === 'open' && (remainingMs ?? 1) > 0;
  return round.choices.map((choice: BattleChoice) => {
    const mine = choice.id === round.myChoiceId;
    let state: ChoiceState = 'open';
    let note: string | null = null;
    if (round.revealed) {
      if (choice.id === round.correctChoiceId) {
        state = 'correct';
        note = mine ? 'Правильно' : 'Правильна відповідь';
      } else if (mine) {
        state = 'wrong';
        note = 'Неправильно';
      } else {
        state = 'locked';
      }
    } else if (mine) {
      state = 'picked';
      note = 'Ваш вибір';
    } else if (!open) {
      state = 'locked';
    }
    const disabled = state !== 'open' || !open;
    return { id: choice.id, label: choice.label, state, disabled, note };
  });
}

export function roundSubtitle(battle: BattleView, remainingMs: number | null): string {
  const round = battle.round;
  if (!round) return '';
  if (battle.blitz) {
    return remainingMs === null || remainingMs > 0
      ? 'Відповідайте без паузи — хто більше за 60 с.'
      : 'Час вийшов.';
  }
  if (round.revealed) return 'Наступне питання за мить.';
  if (round.myChoiceId !== null) return 'Чекаємо суперника…';
  return remainingMs === null || remainingMs > 0
    ? 'Оберіть відповідь або натисніть 1–4.'
    : 'Час минув.';
}
