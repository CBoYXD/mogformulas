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
    <section className="ui-panel p-5">
      <div className="flex justify-between gap-2 text-sm text-ink-2">
        <span>Запитання {state.answered + 1}</span>
        <strong className="font-semibold">Правильно · {state.score}</strong>
      </div>
      <progress
        aria-label="Час до завершення"
        max={60000}
        value={left}
        className="mt-2 mb-5 block h-1 w-full appearance-none overflow-hidden rounded-full border-0 bg-hair [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:bg-hair [&::-webkit-progress-value]:bg-brand"
      />
      <h2 className="ui-heading mb-5 text-lg">
        <BattleMath text={state.prompt.text} />
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {state.prompt.choices.map((choice, i) => (
          <button
            type="button"
            key={state.answered + '-' + i}
            className="ui-choice !min-h-16 !justify-start gap-3 bg-well px-4 !text-lg text-ink hover:bg-sheet-2"
            disabled={!left || busy}
            onClick={() => pick(i)}
          >
            <span className="ui-answer-key mt-0 ml-0">{i + 1}</span>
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
