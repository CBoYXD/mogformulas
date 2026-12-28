import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { FitFormula } from '../../../components/FitFormula';
import type { FormulaItem, SrsMap } from '../../../types/curriculum';
import { stageOf, STAGES } from '../engine/mastery';

interface Props {
  topic: string;
  cards: readonly FormulaItem[];
  srs: SrsMap;
  labelled: boolean;
  onOpen: (item: HTMLButtonElement, id: string) => void;
}

type Preview = {
  card: FormulaItem;
  above: boolean;
  top: number;
  left: number;
  width: number;
};

// Keep one tab stop per topic. The arrow keys explore its formulas in reading order.
export function MemoryCells({ topic, cards, srs, labelled, onOpen }: Props) {
  const tooltip = useId();
  const [selected, select] = useState<string>();
  const [preview, show] = useState<Preview>();
  const active = cards.find((item) => item.id === selected) ?? cards[0];
  const visible = preview && cards.includes(preview.card);
  useEffect(() => {
    if (!visible) return;
    const close = () => show(undefined);
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('resize', close);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', escape);
    };
  }, [visible]);

  function inspect(button: HTMLButtonElement, card: FormulaItem) {
    const rect = button.getBoundingClientRect();
    const width = Math.min(300, document.documentElement.clientWidth - 32);
    const left = Math.max(
      16,
      Math.min(
        rect.left + (rect.width - width) / 2,
        document.documentElement.clientWidth - width - 16,
      ),
    );
    const above = rect.top > Math.min(260, window.innerHeight / 2);
    show({
      card,
      above,
      width,
      left: button.offsetLeft + left - rect.left,
      top: button.offsetTop + (above ? -8 : button.offsetHeight + 8),
    });
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const positions: Record<string, number> = {
      ArrowLeft: (index + cards.length - 1) % cards.length,
      ArrowRight: (index + 1) % cards.length,
      Home: 0,
      End: cards.length - 1,
    };
    const next = positions[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const item = event.currentTarget.parentElement?.children[next];
    if (item instanceof HTMLButtonElement) item.focus();
  }

  return (
    <div className="mem-cells" role="toolbar" aria-label={topic}>
      {cards.map((card, index) => {
        const level = stageOf(srs[card.id]);
        return (
          <button
            type="button"
            key={card.id}
            data-card-id={card.id}
            data-stage={level}
            tabIndex={card === active ? 0 : -1}
            aria-label={card.title + ' · ' + STAGES[level]}
            aria-describedby={preview?.card === card ? tooltip : undefined}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') inspect(e.currentTarget, card);
            }}
            onPointerLeave={() => show(undefined)}
            onFocus={(e) => {
              select(card.id);
              if (e.currentTarget.matches(':focus-visible')) inspect(e.currentTarget, card);
            }}
            onBlur={() => show(undefined)}
            onKeyDown={(e) => move(e, index)}
            onClick={(e) => onOpen(e.currentTarget, card.id)}
          >
            <span className="mem-square" aria-hidden="true">
              {level || '·'}
            </span>
            {labelled && <span>{card.title}</span>}
          </button>
        );
      })}
      {visible && (
        <div
          role="tooltip"
          className="mem-preview"
          id={tooltip}
          data-above={preview.above}
          data-stage={stageOf(srs[preview.card.id])}
          style={{ left: preview.left, top: preview.top, width: preview.width }}
        >
          <strong>{preview.card.title}</strong>
          <FitFormula latex={preview.card.latex} displayMode />
          <small>
            <span className="mem-dot" />
            {STAGES[stageOf(srs[preview.card.id])]} · {preview.card.grade} клас
          </small>
        </div>
      )}
    </div>
  );
}
