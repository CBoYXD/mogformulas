import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { TaskKind } from '../../types/curriculum';
import { FitFormula } from '../FitFormula';
import type { WorldTheme } from './worldThemes';

interface TokenAssemblerProps {
  theme: WorldTheme;
  kind: TaskKind;
  tokens: string[];
  /** Indices into `tokens` in the order the player picked them. */
  selectedTokens: number[];
  locked: boolean;
  onAdd: (tokenIndex: number) => void;
  onRemove: (position: number) => void;
  onMove?: (from: number, to: number) => void;
  onClear: () => void;
  onSubmit: () => void;
}

/** Assemble-a-formula mechanic (also the alchemist crucible). */
export const TokenAssembler: React.FC<TokenAssemblerProps> = ({
  theme,
  kind,
  tokens,
  selectedTokens,
  locked,
  onAdd,
  onRemove,
  onMove,
  onClear,
  onSubmit,
}) => {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; from: number; x: number; y: number; moved: boolean } | null>(
    null,
  );
  const skipClick = useRef(false);
  const [target, setTarget] = useState(-1);
  const movable = Boolean(onMove && !locked && selectedTokens.length > 1 && kind === 'assemble');
  const over = (x: number, y: number) => {
    const button = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-token-position]');
    if (!button || !track.current?.contains(button)) return -1;
    return Number(button.dataset.tokenPosition);
  };
  const cancel = () => {
    drag.current = null;
    setTarget(-1);
  };
  return (
    <div className="mt-4 space-y-4">
      <div className="ui-notice min-h-[78px] p-3.5">
        <div className={`ui-label mb-2 ${theme.textMuted}`}>
          {kind === 'alchemist_crucible'
            ? 'Вміст тигля (натисніть, щоб прибрати):'
            : 'Зібрана формула'}
        </div>
        {selectedTokens.length === 0 ? (
          <div className={`py-2 text-sm ${theme.textMuted}`}>Оберіть складники нижче</div>
        ) : (
          <div ref={track} className="flex flex-wrap items-center gap-2" aria-live="polite">
            {selectedTokens.map((tokIdx, pos) => (
              <button
                key={tokIdx}
                data-token-position={pos}
                aria-label={'Складник ' + (pos + 1) + ' · ' + tokens[tokIdx] + ' · вилучити'}
                aria-keyshortcuts={movable ? 'ArrowLeft ArrowRight' : undefined}
                style={
                  movable
                    ? {
                        touchAction: 'none',
                        userSelect: 'none',
                        cursor: target === pos ? 'grabbing' : 'grab',
                        outline: target === pos ? '2px solid var(--ui-mark)' : undefined,
                        outlineOffset: '3px',
                      }
                    : undefined
                }
                onPointerDown={(e) => {
                  skipClick.current = false;
                  if (!movable || !e.isPrimary || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = {
                    id: e.pointerId,
                    from: pos,
                    x: e.clientX,
                    y: e.clientY,
                    moved: false,
                  };
                }}
                onPointerMove={(e) => {
                  const current = drag.current;
                  if (!current || current.id !== e.pointerId) return;
                  if (
                    !current.moved &&
                    Math.hypot(e.clientX - current.x, e.clientY - current.y) < 6
                  )
                    return;
                  current.moved = true;
                  setTarget(over(e.clientX, e.clientY));
                }}
                onPointerUp={(e) => {
                  const current = drag.current;
                  if (!current || current.id !== e.pointerId) return;
                  if (current.moved) {
                    skipClick.current = true;
                    const to = over(e.clientX, e.clientY);
                    if (to >= 0) onMove?.(current.from, to);
                  }
                  cancel();
                }}
                onPointerCancel={cancel}
                onLostPointerCapture={cancel}
                onKeyDown={(e) => {
                  if (!movable || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
                    return;
                  e.preventDefault();
                  const to =
                    e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? selectedTokens.length - 1
                        : pos + (e.key === 'ArrowLeft' ? -1 : 1);
                  if (to >= 0 && to < selectedTokens.length) onMove?.(pos, to);
                }}
                type="button"
                disabled={locked}
                onClick={(e) => {
                  if (!skipClick.current || !e.detail) onRemove(pos);
                  skipClick.current = false;
                }}
                className="ui-mark flex min-h-11 min-w-0 max-w-full cursor-pointer items-center gap-1.5 border-2 border-ink !px-3 text-base font-bold"
              >
                <span className="min-w-0">
                  <FitFormula latex={tokens[tokIdx]} />
                </span>
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {movable && (
          <p className="mt-3 text-sm text-ink-2">
            Перетягуйте складники або рухайте їх стрілками ← →. Натисніть, щоб вилучити.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2.5">
        {tokens.map((tok, i) => {
          const used = selectedTokens.includes(i);
          return (
            <button
              key={i}
              data-token-index={i}
              type="button"
              disabled={used || locked}
              onClick={() => onAdd(i)}
              className={`${theme.optionIdle} min-w-11 !px-4 !text-base ${
                used ? 'border-dotted opacity-40' : ''
              }`}
            >
              <FitFormula latex={tok} />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <button
          type="button"
          disabled={selectedTokens.length === 0 || locked}
          onClick={onSubmit}
          className={theme.accentBg}
        >
          Перевірити формулу
        </button>
        <button
          type="button"
          disabled={selectedTokens.length === 0 || locked}
          onClick={onClear}
          className="ui-btn ui-btn-secondary"
        >
          Очистити
        </button>
      </div>
    </div>
  );
};
