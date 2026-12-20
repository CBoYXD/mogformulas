import { useRef, useEffect } from 'react';
import { useGameHotkeys } from '../../../components/useGameHotkeys';
import type { BattleRound, ConnectionState } from '../../../types/battle';
import type { ChoiceModel } from '../engine/questions';
import type { BattleActions } from '../engine/commands';

/** A tap and a keypress in the same round may arrive before the server confirms either one. */
export function useRoundAnswer(
  round: BattleRound | null,
  choices: ChoiceModel[],
  connection: ConnectionState,
  error: string | null,
  submit: BattleActions['submitAnswer'],
) {
  const submitted = useRef<string | null>(null);
  const pick = (slot: number) => {
    const choice = choices[slot];
    if (!round || !choice || choice.disabled || submitted.current === round.id) return;
    submitted.current = round.id;
    submit(round.id, choice.id);
  };
  useEffect(() => {
    if (error || connection !== 'open') submitted.current = null;
  }, [error, connection]);
  useGameHotkeys((event) => {
    if (
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      /^[1-4]$/.test(event.key)
    ) {
      pick(Number(event.key) - 1);
    }
  });

  return pick;
}
