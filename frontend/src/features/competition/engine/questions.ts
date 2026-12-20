import type { BattleChoice, BattleView, ConnectionState } from '../../../types/battle';

export type ChoiceState = 'open' | 'picked' | 'correct' | 'wrong' | 'locked';

export interface ChoiceModel {
  id: string;
  label: string;
  state: ChoiceState;
  disabled: boolean;
  /** Plain-text meaning of the state ("your answer", "correct answer"), so colour is never the only cue. */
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
type BattleMistake = Review & { secondChoice?: string | null; corrected?: boolean };

/** A retry belongs under the original prompt. Different exercises can share a formula ID. */
export function battleMistakes(battle: BattleView): BattleMistake[] {
  if (battle.status !== 'finished' || !battle.reviews) return [];
  if (battle.mode !== 'treasure' || battle.format !== 'duel') {
    return battle.reviews.filter((item) => item.given !== item.expected);
  }
  const missed = new Map<string, BattleMistake>();
  for (const item of battle.reviews) {
    const first = missed.get(item.stem);
    if (first) {
      first.corrected = item.given === item.expected;
      if (!first.corrected) first.secondChoice = item.given;
    } else if (item.given !== item.expected) {
      missed.set(item.stem, { ...item });
    }
  }
  return Array.from(missed.values());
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
        note = mine ? 'Правильно: ваша відповідь' : 'Правильна відповідь';
      } else if (mine) {
        state = 'wrong';
        note = 'Ваша відповідь: неправильно';
      } else {
        state = 'locked';
      }
    } else if (mine) {
      state = 'picked';
      note = 'Ваш вибір';
    } else if (choice.id === round.excludedChoiceId) {
      state = 'locked';
      note = 'Виключено підказкою';
    } else if (!open) {
      state = 'locked'; // answered or out of time: the remaining options are shown dimmed, not as open
    }
    const disabled = state !== 'open' || !open;
    return { id: choice.id, label: choice.label, state, disabled, note };
  });
}

export function roundSubtitle(battle: BattleView, remainingMs: number | null): string {
  const round = battle.round;
  if (!round) return '';
  if (round.revealed) return 'Правильну відповідь показано. Наступне питання скоро.';
  if (round.myChoiceId !== null) return 'Відповідь прийнято. Чекаємо суперника.';
  return remainingMs === null || remainingMs > 0
    ? 'Оберіть відповідь. Один дотик — і відповідь прийнято.'
    : 'Час минув.';
}
