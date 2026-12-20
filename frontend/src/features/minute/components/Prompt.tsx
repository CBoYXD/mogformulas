import { BattleMath } from '../../../components/battle/BattleMath';
import type { MinuteState } from '../types';

interface Props {
  state: MinuteState;
  left: number;
  busy: boolean;
  pick: (i: number) => void;
}
export function Prompt({ state, left, busy, pick }: Props) {
  if (!state.prompt) return null;
  return (
    <section className="ui-panel p-5 sm:p-7">
      <div className="flex justify-between gap-2 text-sm text-ink-2">
        <span>Запитання {state.answered + 1}</span>
        <strong>Правильно · {state.score}</strong>
      </div>
      <progress
        aria-label="Час до завершення"
        max={60000}
        value={left}
        className="w-full h-1 accent-mark mb-5"
      />
      <h2 className="ui-heading text-xl mb-5">
        <BattleMath text={state.prompt.text} />
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {state.prompt.choices.map((choice, i) => (
          <button
            type="button"
            key={state.answered + '-' + i}
            className="ui-choice !min-h-16 !text-lg"
            disabled={!left || busy}
            onClick={() => pick(i)}
          >
            <span className="ui-answer-key">{i + 1}</span>
            {choice}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-ink-2">
        Клавіші 1–4 або дотик. Час спливає, навіть якщо закрити сторінку.
      </p>
    </section>
  );
}
