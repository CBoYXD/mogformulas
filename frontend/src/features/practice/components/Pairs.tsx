import { Check, Eraser } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import type { PairBoard } from '../engine/pairs';
import { titleOf } from '../engine/neighbours';
import type { PairTask } from '../engine/tasks';
import { usePairBoard } from '../hooks/usePairBoard';

export function Pairs({
  task,
  startedAt,
  locked,
  submit,
}: {
  task: PairTask;
  startedAt: number;
  locked: boolean;
  submit: (board: PairBoard) => void;
}) {
  const size = task.names.length;
  const { board, links, selected, linked, choose, preview, reset } = usePairBoard(
    size,
    startedAt,
    locked,
    submit,
  );
  const result = (i: number) =>
    !locked || i < 0
      ? undefined
      : task.names[i].id === task.expressions[links[i]].id
        ? 'hit'
        : 'miss';
  function column(side: 'title' | 'formula') {
    const left = side === 'title';
    return (
      <div className="pp-column">
        {(left ? task.names : task.expressions).map((card, i) => {
          const owner = left ? (links[i] === -1 ? -1 : i) : links.indexOf(i);
          const hotkey = String(i + 1 + (left ? 0 : size));
          return (
            <button
              key={card.id}
              type="button"
              disabled={locked}
              aria-keyshortcuts={hotkey}
              aria-pressed={selected?.side === side && selected.index === i}
              aria-label={
                (left ? 'Назва ' : 'Формула ') +
                hotkey +
                ' · ' +
                (left ? titleOf(card) : card.latex) +
                (owner >= 0 ? ' · пара ' + (owner + 1) : '')
              }
              data-link={owner}
              data-result={result(owner)}
              onClick={() => choose(side, i)}
            >
              <span className="pp-pair-number" aria-hidden="true">
                {hotkey}
              </span>
              {!left && owner >= 0 && (
                <span className="pp-pair-label" aria-hidden="true">
                  ↔ {owner + 1}
                </span>
              )}
              {left ? <span>{titleOf(card)}</span> : <FitFormula latex={card.latex} displayMode />}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <>
      <h2 className="ui-title">З’єднайте назви й формули</h2>
      <p className="pp-instruction">
        Оберіть плитку з кожного боку. Щоб збільшити формулу, оберіть її першою.
      </p>
      <div className="pp-pairs">
        {column('title')}
        <svg viewBox={'0 0 100 ' + 100 * size} preserveAspectRatio="none" aria-hidden="true">
          {links.map(
            (to, from) =>
              to >= 0 && (
                <path
                  key={from}
                  data-link={from}
                  data-result={result(from)}
                  vectorEffect="non-scaling-stroke"
                  d={
                    'M0 ' +
                    (from * 100 + 50) +
                    ' C50 ' +
                    (from * 100 + 50) +
                    ' 50 ' +
                    (to * 100 + 50) +
                    ' 100 ' +
                    (to * 100 + 50)
                  }
                />
              ),
          )}
        </svg>
        {column('formula')}
      </div>
      {selected?.side === 'formula' && (
        <div className="pp-pair-inspect" ref={preview}>
          <FitFormula latex={task.expressions[selected.index].latex} displayMode />
        </div>
      )}
      {!locked && (
        <div className="pp-controls">
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            disabled={!linked && !selected}
            onClick={reset}
          >
            <Eraser size={16} />
            Очистити
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-gold"
            disabled={linked !== size}
            onClick={() => submit(board)}
          >
            <Check size={17} />
            Перевірити · {linked}/{size}
          </button>
        </div>
      )}
    </>
  );
}
