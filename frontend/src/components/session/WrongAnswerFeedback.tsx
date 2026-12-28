import React, { useEffect, useRef } from 'react';
import { ArrowRight, XCircle } from 'lucide-react';
import type { WorldMode } from '../../types/curriculum';
import { FitFormula } from '../FitFormula';
import type { WorldTheme } from './worldThemes';

interface WrongAnswerFeedbackProps {
  world: WorldMode;
  theme: WorldTheme;
  message?: string;
  answerDisplayLatex?: string;
  explanation: string;
  onNext: () => void;
}

/** Wrong-answer message with the correct answer and explanation. */
export const WrongAnswerFeedback: React.FC<WrongAnswerFeedbackProps> = ({
  message,
  answerDisplayLatex,
  explanation,
  onNext,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  // On small screens the verdict and «Далі» land below the options; bring them into view.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <div ref={ref} role="status" className="ui-alert mt-4 p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[17px] font-semibold">
          <XCircle className="h-5 w-5 shrink-0 text-bad" aria-hidden="true" />
          <span>{message || 'Не зовсім точно — перевірте формулу та розв’язання:'}</span>
        </div>
        <button type="button" onClick={onNext} className="ui-btn ui-btn-gold max-sm:w-full">
          Далі
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {answerDisplayLatex && (
        <div className="ui-formula ui-formula-wrap mt-3 px-3 py-2.5 text-center text-lg">
          <FitFormula latex={answerDisplayLatex} displayMode />
        </div>
      )}

      <p className="mt-3 text-[15px] leading-relaxed sm:text-base">{explanation}</p>
    </div>
  );
};
