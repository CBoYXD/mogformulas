import { Compass } from 'lucide-react';
import { formatRules } from '../engine/formats';
import type { BattleFormat } from '../../../types/battle';
import type { RankedProps } from './RankedProps';
import { FormatPicker } from './FormatPicker';

interface Props extends Pick<RankedProps, 'onOpenTutorial'> {
  searching: boolean;
  format: BattleFormat;
  setFormat: (key: BattleFormat) => void;
}

export function DuelRules({ onOpenTutorial, searching, format, setFormat }: Props) {
  return (
    <div className="space-y-6 lg:col-span-7">
      <section aria-labelledby="duels-format-heading">
        <h2 id="duels-format-heading" className="ui-heading mb-3 text-xl">
          Формат рейтингової дуелі
        </h2>
        <FormatPicker value={format} onChange={setFormat} disabled={searching} />
        <p className="mt-3.5 text-sm text-ink-2" aria-live="polite">
          {formatRules(format)}
        </p>
      </section>

      <section className="flex flex-wrap items-center gap-3 border-t border-hair pt-4">
        <span className="text-sm text-ink-2">Самостійне тренування</span>
        <button
          type="button"
          data-testid="open-tutorial-btn"
          onClick={() => onOpenTutorial('classic')}
          className="ui-btn ui-btn-secondary text-sm"
        >
          <Compass className="h-3.5 w-3.5 text-mark" aria-hidden="true" />
          Повторити формули
        </button>
      </section>
    </div>
  );
}
