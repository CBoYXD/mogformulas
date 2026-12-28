import { Flame, Swords, Zap } from 'lucide-react';
import type { BattleFormat } from '../../../types/battle';
import { FORMAT_LABELS, FORMAT_TAGLINES } from '../engine/formats';

export const FORMAT_ORDER: BattleFormat[] = ['blitz', 'duel', 'battle'];

export const FORMAT_ICONS = {
  blitz: Zap,
  duel: Swords,
  battle: Flame,
} as const;

export interface FormatSelection {
  format: BattleFormat;
  setFormat: (value: BattleFormat) => void;
}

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
    <div className={compact ? 'cp-formats grid gap-2.5' : 'cp-formats grid gap-3'}>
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
            className="cp-card flex flex-col items-start gap-1.5 p-4 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="flex items-center gap-2 text-base font-semibold text-ink">
              <Icon
                size={18}
                className={'shrink-0 ' + (active ? 'text-mark' : 'text-ink-2')}
                aria-hidden="true"
              />
              {FORMAT_LABELS[key]}
            </span>
            <span className="cp-card-note">{FORMAT_TAGLINES[key]}</span>
          </button>
        );
      })}
    </div>
  );
}
