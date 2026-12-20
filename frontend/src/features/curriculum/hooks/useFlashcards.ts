import { useState } from 'react';
import type { FormulaItem } from '../../../types/curriculum';

export function useFlashcards(
  formulas: FormulaItem[],
  record: (id: string, known: boolean) => void,
) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = formulas[index];
  function rate(known: boolean) {
    record(card.id, known);
    setIndex((index + 1) % formulas.length);
    setFlipped(false);
  }
  return { index, flipped, card, rate, flip: () => setFlipped((value) => !value) };
}
