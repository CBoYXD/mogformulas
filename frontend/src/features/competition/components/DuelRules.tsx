import { Compass, Swords } from 'lucide-react';
import { formatRules } from '../engine/formats';
import type { RankedProps } from './RankedProps';
import { FormatPicker, type FormatSelection } from './FormatPicker';

interface Props extends FormatSelection {
  title: string;
  onOpenTutorial?: RankedProps['onOpenTutorial'];
  searching?: boolean;
}

export function DuelRules({ title, onOpenTutorial, searching, format, setFormat }: Props) {
  return (
    <section className="cp-block cp-setup-format">
      <h2 className="ui-heading flex items-center gap-2 text-base">
        <Swords size={17} aria-hidden="true" /> {title}
      </h2>
      <FormatPicker compact value={format} onChange={setFormat} disabled={searching} />
      <p className="cp-note" aria-live="polite">
        {formatRules(format)}
      </p>
      {onOpenTutorial && (
        <button
          type="button"
          data-testid="open-tutorial-btn"
          onClick={() => onOpenTutorial('classic')}
          className="ui-link self-start text-sm"
        >
          <Compass size={16} aria-hidden="true" />
          Повторити формули
        </button>
      )}
    </section>
  );
}
