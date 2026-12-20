import { STAGES, type Stage } from '../engine/mastery';
import { STAGE_GUIDES } from '../engine/report';

interface Props {
  counts: number[];
  selected?: Stage;
  onSelect?: (stage?: Stage) => void;
}
export function StageStrip({ counts, selected, onSelect }: Props) {
  return (
    <div className="mem-stages" aria-label="Рівні майстерності">
      {STAGES.map((name, i) => {
        const label = (
          <>
            <span className="mem-dot" aria-hidden="true" />
            <span>{name}</span>
            <b>{counts[i]}</b>
          </>
        );
        return onSelect ? (
          <button
            type="button"
            data-stage={i}
            key={name}
            title={STAGE_GUIDES[i]}
            aria-pressed={selected === i}
            onClick={() => onSelect(selected === i ? undefined : (i as Stage))}
          >
            {label}
          </button>
        ) : (
          <div data-stage={i} key={name} title={STAGE_GUIDES[i]}>
            {label}
          </div>
        );
      })}
    </div>
  );
}
