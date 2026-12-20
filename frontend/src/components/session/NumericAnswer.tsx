import React, { type FormEvent, type RefObject } from 'react';
import { Delete } from 'lucide-react';
import { parseNumericAnswer } from '../../engine/mentalMath';
import { FitFormula } from '../FitFormula';
import { KEYPAD_KEYS } from './constants';
import type { WorldTheme } from './worldThemes';

interface NumericAnswerProps {
  theme: WorldTheme;
  promptLatex?: string;
  showKeypad: boolean;
  value: string;
  locked: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onKeyPress: (key: string) => void;
  onErase: () => void;
  onSubmit: (e: FormEvent) => void;
}

/** Numeric mental-math mechanic; the sapper variant adds an on-screen keypad. */
export const NumericAnswer: React.FC<NumericAnswerProps> = ({
  theme,
  promptLatex,
  showKeypad,
  value,
  locked,
  inputRef,
  onChange,
  onKeyPress,
  onErase,
  onSubmit,
}) => {
  const valid = Number.isFinite(parseNumericAnswer(value));
  const submitDisabled = locked || !valid;

  return (
    <div className="mt-4 space-y-4">
      {promptLatex && (
        <div className="ui-formula ui-formula-wrap px-4 py-4 text-center text-2xl sm:text-3xl">
          <FitFormula latex={promptLatex} displayMode />
        </div>
      )}

      <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            inputMode="decimal"
            aria-invalid={value.trim().length > 0 && !valid}
            maxLength={60}
            value={value}
            disabled={locked}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Числова відповідь"
            aria-label="Числова відповідь"
            className="ui-input min-w-0 flex-1 font-mono !text-xl font-bold placeholder:font-sans placeholder:text-sm"
          />
          <button type="submit" disabled={submitDisabled} className={theme.accentBg}>
            Ввести
          </button>
        </div>

        {!showKeypad && !locked && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              className="ui-choice"
              aria-label="Змінити знак"
              onClick={() => {
                const text = value.trim();
                onChange(/^[−-]/.test(text) ? text.slice(1) : '-' + text.replace(/^\+/, ''));
                inputRef.current?.focus({ preventScroll: true });
              }}
            >
              ±
            </button>
            <button
              type="button"
              className="ui-choice"
              aria-label="Ввести дріб"
              disabled={!value || value.includes('/')}
              onClick={() => {
                onKeyPress('/');
                inputRef.current?.focus({ preventScroll: true });
              }}
            >
              /
            </button>
            <span className="text-sm text-ink-2" role="note">
              {value.trim() && !valid && /[/]\s*[+-]?0+\s*$/.test(value)
                ? 'Знаменник не може бути нулем'
                : 'Число або дріб, наприклад 1/2'}
            </span>
          </div>
        )}
        {showKeypad && (
          <div className="ui-card grid grid-cols-3 gap-2 p-3">
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                disabled={locked}
                onClick={() => onKeyPress(key)}
                className="ui-choice !text-lg font-mono"
              >
                {key}
              </button>
            ))}
            <button
              type="button"
              disabled={locked}
              onClick={onErase}
              aria-label="Стерти символ"
              className="ui-choice"
            >
              <Delete className="h-5 w-5" />
            </button>
            <button
              type="submit"
              disabled={submitDisabled}
              className="ui-btn ui-btn-primary col-span-2"
            >
              Підтвердити код
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
