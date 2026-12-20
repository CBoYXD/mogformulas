import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { answerExplanation, type RecordAttempt } from '../../../engine/games/engine';
import type { Reward } from '../../../engine/games/rewards';
import {
  startTreasure,
  treasureAnswer,
  treasureCollect,
  treasureTick,
  type TreasureReplay,
  type TreasureState,
} from '../../../engine/games/treasure';
import type { FormulaItem, SrsMap } from '../../../types/curriculum';
import { useGameHotkeys } from '../../../components/useGameHotkeys';

interface Inputs {
  cards: FormulaItem[];
  seed: number;
  history?: SrsMap;
  replay?: TreasureReplay;
  grant: (reward: Reward) => void;
  onRecord: RecordAttempt;
}

function useTreasureTimer(
  phase: TreasureState['phase'],
  phaseEnd: number,
  setState: Dispatch<SetStateAction<TreasureState>>,
) {
  // Only schedule a phase boundary. A suspended tab catches up against the same deadline.
  useEffect(() => {
    if (phase === 'done') return;
    let id: number;
    function advance() {
      window.clearTimeout(id);
      const now = Date.now();
      if (now < phaseEnd) id = window.setTimeout(advance, phaseEnd - now);
      else setState((current) => treasureTick(current, now));
    }
    advance();
    document.addEventListener('visibilitychange', advance);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', advance);
    };
  }, [phase, phaseEnd, setState]);
}

export function useTreasureRound({ cards, seed, history, replay, grant, onRecord }: Inputs) {
  const [state, setState] = useState(() => startTreasure(cards, seed, Date.now(), replay, history));
  const locked = useRef(-1);
  const credited = useRef(false);
  const { phase, phaseEnd, card, answered, loot } = state;

  useTreasureTimer(phase, phaseEnd, setState);
  useEffect(() => {
    if (phase !== 'done' || credited.current) return;
    credited.current = true;
    grant({ type: 'treasure', score: loot.score });
  }, [phase, grant, loot.score]);

  useEffect(() => {
    if (phase !== 'feedback' && window.scrollY > 0) window.scrollTo(0, 0);
  }, [phase]);

  function answer(index: number) {
    if (phase !== 'question' || !card || locked.current === answered) return;
    const option = card.options[index];
    const now = Date.now();
    const next = treasureAnswer(state, option, now);
    if (next === state) return;
    locked.current = answered;
    setState(next);
    onRecord(
      card.formula.id,
      next.correct > state.correct,
      now - state.phaseAt,
      option,
      card.correct,
      card.title,
      'game',
      answerExplanation(card, option),
    );
  }

  useGameHotkeys((event) => {
    if (phase !== 'question' || event.repeat || event.ctrlKey || event.altKey || event.metaKey)
      return;
    if (/^[1-4]$/.test(event.key)) {
      event.preventDefault();
      answer(Number(event.key) - 1);
    }
  });

  function collect(id: string) {
    const now = Date.now();
    setState((current) => treasureCollect(current, id, now));
  }

  return { state, answer, collect };
}
