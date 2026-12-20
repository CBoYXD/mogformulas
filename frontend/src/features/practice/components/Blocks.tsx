import { Check, Eraser, Lightbulb } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import { useAssembly } from '../hooks/useAssembly';
import { isSeparator } from '../engine/blocks';
import type { BuildTask } from '../engine/tasks';
import { Prompt } from './Prompt';

export function Blocks({
  task,
  locked,
  hinted,
  correct,
  submit,
  hint,
}: {
  task: BuildTask;
  locked: boolean;
  hinted: boolean;
  correct?: boolean;
  submit: (selected: number[]) => void;
  hint: () => void;
}) {
  const { cursor, selected, ready, select, edit, reset, check } = useAssembly(task, locked, submit);
  return (
    <>
      <Prompt card={task.card} />
      <p className="pp-instruction">
        {task.mode === 'builder'
          ? 'Складіть усю формулу. Два блоки зайві.'
          : 'Відновіть приховані частини. Натисніть на пропуск, щоб вибрати його.'}
      </p>
      <div className="pp-assembly" aria-label="Ваша формула">
        {task.parts.map((part, i) => {
          if (isSeparator(part))
            return (
              <span key={i} className="pp-comma">
                ,
              </span>
            );
          const slot = task.gaps.indexOf(i);
          if (slot < 0)
            return (
              <span key={i} className="pp-fixed">
                <FitFormula latex={part} />
              </span>
            );
          const value = task.tiles[selected[slot]];
          return (
            <button
              key={i}
              className="pp-slot"
              type="button"
              disabled={locked}
              data-active={cursor === slot}
              data-filled={!!value}
              data-result={locked && !correct && value !== part ? 'miss' : undefined}
              aria-label={
                'Місце ' + (slot + 1) + (value ? ' · ' + value + ' · прибрати' : ' · вибрати')
              }
              onClick={() => edit(slot)}
            >
              {value ? <FitFormula latex={value} /> : slot + 1}
            </button>
          );
        })}
      </div>
      {!locked && (
        <>
          <div className="pp-tiles" aria-label="Складники">
            {task.tiles.map((value, i) => (
              <button
                key={i}
                className="pp-tile"
                type="button"
                disabled={selected.includes(i) || ready}
                data-used={selected.includes(i)}
                onClick={() => select(i)}
                aria-keyshortcuts={i < 10 ? String((i + 1) % 10) : undefined}
                aria-label={'Складник ' + (i + 1) + ' · ' + value}
              >
                {i < 10 && <span aria-hidden="true">{(i + 1) % 10}</span>}
                <FitFormula latex={value} />
              </button>
            ))}
          </div>
          {hinted && (
            <div className="pp-hint" role="status">
              <span>Перший блок</span>
              <FitFormula latex={task.parts[task.gaps[0]]} />
            </div>
          )}
          <div className="pp-controls">
            <button
              type="button"
              className="ui-btn ui-btn-secondary"
              onClick={reset}
              disabled={selected.every((i) => i < 0)}
            >
              <Eraser size={16} />
              Очистити
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-secondary"
              onClick={hint}
              disabled={hinted}
            >
              <Lightbulb size={16} />
              Підказка
            </button>
            <button type="button" className="ui-btn ui-btn-gold" onClick={check} disabled={!ready}>
              <Check size={17} />
              Перевірити
            </button>
          </div>
        </>
      )}
    </>
  );
}
