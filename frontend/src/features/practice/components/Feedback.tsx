import { useEffect, useRef } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import type { PracticeSession } from '../engine/session';
import { titleOf } from '../engine/neighbours';
import { usePracticeKeys } from '../hooks/usePracticeKeys';

export function Feedback({ state, next }: { state: PracticeSession; next: () => void }) {
  const { feedback, last } = state;
  const misses = feedback.filter((r) => !r.correct);
  const good = !misses.length;
  const first = feedback[0];
  const pairs = first.mode === 'pairs';
  const action = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = action.current;
    if (!button) return;
    button.focus({ preventScroll: true });
    if (button.getBoundingClientRect().bottom > window.innerHeight - 8) {
      button.scrollIntoView({ block: 'nearest' });
    }
  }, []);
  usePracticeKeys((key) => {
    if (key !== 'Enter') return false;
    next();
    return true;
  });
  return (
    <section className="pp-feedback" data-result={good ? 'hit' : 'miss'}>
      <div className="pp-message" role="status">
        {good ? <CheckCircle2 size={22} /> : <XCircle size={22} />}
        <strong>
          {pairs
            ? 'Правильних пар · ' + (feedback.length - misses.length) + '/' + feedback.length
            : good
              ? 'Правильно'
              : first.answer === 'Час вичерпано'
                ? 'Час вичерпано'
                : first.mode === 'marathon'
                  ? 'Марафон перервано'
                  : 'Помилка'}
        </strong>
      </div>
      {(pairs ? misses : [first]).map((row) => (
        <div key={row.card.id}>
          {(pairs || row.mode === 'reverse') && <strong>{titleOf(row.card)}</strong>}
          {(!row.correct ||
            row.mode === 'truth' ||
            row.mode === 'builder' ||
            row.mode === 'missing') && <FitFormula latex={row.card.latex} displayMode />}
          <p>{row.explanation}</p>
          {row.evidence.hinted && (
            <p>Спроба з підказкою. Повторіть самостійно, щоб підтвердити знання.</p>
          )}
        </div>
      ))}
      <button ref={action} type="button" className="ui-btn ui-btn-gold" onClick={next}>
        {last ? 'До результату' : 'Далі'}
        <ArrowRight size={16} />
      </button>
    </section>
  );
}
