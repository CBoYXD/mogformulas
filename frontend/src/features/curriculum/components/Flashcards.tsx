import { CardGraph } from '../../../components/graphs/FunctionGraph';
import { Check, RotateCw } from 'lucide-react';
import type { FormulaItem } from '../../../types/curriculum';
import type { CurriculumViewProps } from '../types';
import { useCardVisit } from '../../memory/hooks/useCardVisit';
import { useFlashcards } from '../hooks/useFlashcards';
import { FormulaConditions, FormulaDetails, Variables } from './FormulaCard';

type Props = Pick<CurriculumViewProps, 'playerId' | 'onFlashcardReview' | 'srs'> & {
  formulas: FormulaItem[];
};

export function Flashcards({ playerId, formulas, onFlashcardReview, srs }: Props) {
  const { card, index, flipped, flip, rate } = useFlashcards(formulas, onFlashcardReview);
  useCardVisit(playerId, flipped ? card?.id : undefined);
  if (!card) return null;
  return (
    <div className="mx-auto max-w-xl">
      <div className="ui-label mb-2 flex flex-wrap items-center justify-between gap-x-3">
        <span>
          Картка {index + 1} із {formulas.length}
        </span>
        <span>Опанування: {srs[card.id]?.mastery ?? 0}%</span>
      </div>

      <button
        type="button"
        onClick={flip}
        className="ui-panel flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center p-4 text-center sm:p-8"
      >
        {!flipped ? (
          <>
            <span className="ui-label">Згадайте формулу</span>
            <h3 className="ui-heading mt-3 text-[1.375rem]">{card.title}</h3>
            <p className="mt-3 text-sm text-ink-2">{card.detectiveClue}</p>
            <FormulaConditions formula={card} />
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2">
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Натисніть, щоб перевернути картку
            </span>
          </>
        ) : (
          <>
            <span className="ui-label">{card.title}</span>

            <FormulaDetails formula={card} variant="flashcard" />
            <Variables formula={card} variant="flashcard" />
          </>
        )}
      </button>

      {flipped && <CardGraph card={card} />}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => rate(false)} className="ui-btn ui-btn-secondary">
          <RotateCw className="h-4 w-4 shrink-0 text-bad" aria-hidden="true" />
          Повторити пізніше
        </button>
        <button type="button" onClick={() => rate(true)} className="ui-btn ui-btn-primary">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          Пам’ятаю формулу
        </button>
      </div>
    </div>
  );
}
