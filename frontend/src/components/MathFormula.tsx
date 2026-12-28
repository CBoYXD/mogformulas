import React, { useMemo } from 'react';
import katex from 'katex';
import { splitConditionLatex, splitDisplayLatex } from '../engine/conditionLatex';

export { splitConditionLatex } from '../engine/conditionLatex';

interface MathFormulaProps {
  latex: string;
  visualLatex?: string;
  displayMode?: boolean;
  className?: string;
}

const UK_TRIG_MACROS: Record<string, string> = {
  '\\tan': '\\operatorname{tg}',
  '\\cot': '\\operatorname{ctg}',
  '\\arctan': '\\operatorname{arctg}',
  '\\arccot': '\\operatorname{arcctg}',
};

/** Segments that open with a relation sign continue the previous one: `a` + `=b`. */
const STARTS_WITH_RELATION =
  /^\s*(?:[=<>]|\\(?:ne|neq|le|leq|ge|geq|approx|equiv|sim|to|in|iff|perp|parallel|(?:Long)?(?:left)?rightarrow|(?:Long)?(?:Left)?[Rr]ightarrow|Longleftrightarrow|Leftrightarrow)(?![a-zA-Z]))/;

export const MathFormula: React.FC<MathFormulaProps> = React.memo(
  ({ latex, visualLatex, displayMode = false, className = '' }) => {
    const parts = useMemo(() => {
      const shown = visualLatex ?? latex;
      return displayMode ? splitDisplayLatex(shown) : [shown];
    }, [latex, visualLatex, displayMode]);

    const htmlParts = useMemo(() => {
      return parts.map(part => {
        try {
          return katex.renderToString(part, {
            displayMode,
            throwOnError: false,
            strict: false,
            trust: false,
            macros: UK_TRIG_MACROS,
          });
        } catch {
          return part;
        }
      });
    }, [parts, displayMode]);

    const fullMathml = useMemo(() => {
      if (htmlParts.length <= 1 && (!visualLatex || visualLatex === latex)) return '';
      try {
        return katex.renderToString(latex, {
          displayMode: true,
          output: 'mathml',
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch {
        return '';
      }
    }, [latex, visualLatex, htmlParts]);

    if (htmlParts.length > 1 || (visualLatex && visualLatex !== latex)) {
      return (
        <span className={`inline-flex max-w-full flex-wrap items-center justify-center gap-y-1 ${className}`}>
          <span className="sr-only" dangerouslySetInnerHTML={{ __html: fullMathml }} />
          <span aria-hidden="true" className="contents">
            {htmlParts.map((html, index) => (
              <span
                key={index}
                data-formula-segment
                data-display-formula={displayMode ? 'true' : undefined}
                // The side padding is 6px; the rest completes the space KaTeX puts after the sign.
                className={`max-w-full overflow-x-auto overflow-y-hidden px-[3px] py-[0.2em] ${
                  index === 0
                    ? ''
                    : STARTS_WITH_RELATION.test(parts[index])
                      ? 'ml-[max(0px,calc(0.336em-6px))]'
                      : 'ml-[0.75em]'
                }`}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ))}
          </span>
        </span>
      );
    }

    return (
      <span
        data-formula-segment
        data-display-formula={displayMode ? 'true' : undefined}
        className={`inline-block align-middle max-w-full overflow-x-auto overflow-y-hidden pr-[3px] ${
          displayMode ? 'py-[0.2em]' : ''
        } ${className}`}
        dangerouslySetInnerHTML={{ __html: htmlParts[0] ?? '' }}
      />
    );
  },
);

MathFormula.displayName = 'MathFormula';

export function MathConditions({ latex }: { latex: string }) {
  return (
    <span>
      {splitConditionLatex(latex).map((part, index) => (
        <React.Fragment key={`${index}-${part}`}>
          <MathFormula latex={part} />{' '}
        </React.Fragment>
      ))}
    </span>
  );
}
