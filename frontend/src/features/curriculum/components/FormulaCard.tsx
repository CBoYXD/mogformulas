import { CardGraph } from '../../../components/graphs/FunctionGraph';
import { GraduationCap, PenLine, MessageCircleQuestion, BookUser } from 'lucide-react';
import { FitFormula, fitInlineSegments } from '../../../components/FitFormula';
import { MathConditions, MathFormula } from '../../../components/MathFormula';
import { referenceFormulaLayout } from '../../../components/referenceFormulaLayout';
import type { FormulaItem, SrsMap } from '../../../types/curriculum';
import type { FormulaActions } from '../types';

function formatVarUnit(unit: string, bracket: 'paren' | 'square'): string {
  if (!unit || unit === '—' || unit.toLowerCase().includes('безрозм')) return '';
  return bracket === 'paren' ? ` (${unit})` : ` [${unit}]`;
}

export function FormulaConditions({ formula }: { formula: FormulaItem }) {
  if (!formula.relation?.conditions) return null;
  return (
    <div key={formula.id} ref={fitInlineSegments} className="my-2 text-xs text-ink-2">
      Умови: <MathConditions latex={formula.relation.conditions} />
    </div>
  );
}

export function FormulaDetails({
  formula,
  variant,
}: {
  formula: FormulaItem;
  variant: 'flashcard' | 'topic' | 'search';
}) {
  const flashcard = variant === 'flashcard';
  return (
    <>
      <div
        className={
          flashcard
            ? 'ui-formula ui-formula-wrap my-4 w-full border-transparent px-3 py-3 text-xl sm:text-2xl'
            : 'ui-formula ui-formula-wrap my-3 border-transparent bg-well px-3 py-3 text-center text-lg'
        }
      >
        <FitFormula
          latex={formula.latex}
          visualLatex={referenceFormulaLayout(formula)}
          displayMode
        />
      </div>
      <FormulaConditions formula={formula} />
      <p className={flashcard ? 'leading-relaxed' : 'text-sm text-pretty text-ink-2'}>
        {formula.intuition}
      </p>
    </>
  );
}

export function Variables({
  formula,
  variant,
}: {
  formula: FormulaItem;
  variant: 'flashcard' | 'topic' | 'search';
}) {
  return (
    <div
      className={
        variant === 'flashcard'
          ? 'mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-2'
          : 'mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-hair pt-2 text-xs text-ink-2'
      }
    >
      {formula.variables.map((v, i) => (
        <span key={i} className="inline-flex items-baseline gap-1">
          <span className="font-semibold text-ink">
            <MathFormula latex={v.symbol} />
          </span>
          <span>
            — {v.name}
            {formatVarUnit(v.unit, variant === 'topic' ? 'square' : 'paren')}
          </span>
        </span>
      ))}
    </div>
  );
}

function FormulaLinks({
  formula: f,
  actions: { onAsk, onRecall, onCourse, onPassport },
}: {
  formula: FormulaItem;
  actions: FormulaActions;
}) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-0.5 border-t border-hair pt-2">
      <button
        type="button"
        className="ui-link text-xs text-mark"
        onClick={() => onCourse(f.topicId, f.id)}
      >
        <GraduationCap size={14} /> Урок
      </button>
      {onRecall && (
        <button type="button" className="ui-link text-xs" onClick={() => onRecall(f.id)}>
          <PenLine size={13} /> З пам’яті
        </button>
      )}
      {onAsk && (
        <button
          type="button"
          className="ui-link text-xs"
          onClick={() => onAsk('Поясни цю формулу простими словами. Як її запам’ятати?', f.id)}
        >
          <MessageCircleQuestion size={13} /> Поясни простіше
        </button>
      )}

      {onPassport && (
        <button type="button" className="ui-link text-xs" onClick={() => onPassport(f.id)}>
          <BookUser size={13} /> Паспорт
        </button>
      )}
    </div>
  );
}

interface GridProps {
  formulas: FormulaItem[];
  srs: SrsMap;
  actions: FormulaActions;
  variant: 'search' | 'topic';
}

export function FormulaGrid({ formulas, srs, actions, variant }: GridProps) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {formulas.map((f) => (
        <div key={f.id} className="ui-card min-w-0 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="ui-label">
                {variant === 'search'
                  ? f.topicTitle + ' · ' + f.grade + ' кл.'
                  : f.grade + ' клас · складність ×' + f.difficulty.toFixed(1)}
              </span>
              <h3 className="ui-heading mt-0.5 text-base">{f.title}</h3>
            </div>
            <span className="text-xs font-semibold text-ink-2 tabular-nums">
              {srs[f.id]?.mastery ?? 0}%
            </span>
          </div>
          <FormulaDetails formula={f} variant={variant} />
          <CardGraph card={f} />
          <FormulaLinks formula={f} actions={actions} />
          <Variables formula={f} variant={variant} />
        </div>
      ))}
    </div>
  );
}
