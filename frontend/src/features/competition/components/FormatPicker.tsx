import { Flame, Swords, Zap } from 'lucide-react';
import type { BattleFormat } from '../../../types/battle';
import { FORMAT_LABELS, FORMAT_TAGLINES } from '../engine/formats';

export const FORMAT_ORDER: BattleFormat[] = ['blitz', 'duel', 'battle'];

export const FORMAT_ICONS = {
  blitz: Zap,
  duel: Swords,
  battle: Flame,
} as const;

const FORMAT_ICON_TONE: Record<BattleFormat, string> = {
  blitz: 'text-mark',
  duel: 'text-ink',
  battle: 'text-bad',
};

interface FormatPickerProps {
  value: BattleFormat;
  onChange: (format: BattleFormat) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function FormatPicker({
  value,
  onChange,
  disabled = false,
  compact = false,
}: FormatPickerProps) {
  return (
    <div className={compact ? 'grid gap-2.5 sm:grid-cols-3' : 'grid gap-3 sm:grid-cols-3'}>
      {FORMAT_ORDER.map((key) => {
        const Icon = FORMAT_ICONS[key];
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            data-testid={`duel-format-${key}`}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(key)}
            className={
              'flex flex-col items-start gap-1.5 rounded-[var(--ui-radius)] border text-left transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ' +
              (compact ? 'p-3.5 ' : 'p-4 ') +
              (active
                ? 'border-mark bg-sheet-2 shadow-[0_0_0_1px_var(--ui-mark)]'
                : 'border-hair bg-sheet hover:border-line hover:bg-sheet-2/60')
            }
          >
            <span className="flex items-center gap-2 text-base font-semibold text-ink">
              <span
                className={
                  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--ui-radius-sm)] border border-hair bg-well ' +
                  FORMAT_ICON_TONE[key]
                }
              >
                <Icon size={16} aria-hidden="true" />
              </span>
              {FORMAT_LABELS[key]}
            </span>
            <span className="text-xs leading-snug text-ink-2">{FORMAT_TAGLINES[key]}</span>
          </button>
        );
      })}
    </div>
  );
}
