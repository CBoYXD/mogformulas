import type { GameTask } from '../../types/curriculum';
import { useGameHotkeys } from '../useGameHotkeys';
import { OPTION_HOTKEYS } from './constants';

interface Props {
  paused: boolean;
  answered: boolean;
  task: GameTask;
  onExit: () => void;
  onNext: () => void;
  onSelectOption: (optionId: string) => void;
}

export function useSessionKeyboard({
  paused,
  answered,
  task,
  onExit,
  onNext,
  onSelectOption,
}: Props) {
  useGameHotkeys((e) => {
    if (paused || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      onExit();
      return;
    }
    if (
      e.target instanceof HTMLElement &&
      e.target.closest('input:not(:disabled),textarea,select,[contenteditable="true"]')
    )
      return;
    if (answered && (e.key === 'Enter' || e.key === ' ')) {
      if (e.target instanceof HTMLButtonElement && !e.target.disabled) return;
      e.preventDefault();
      onNext();
      return;
    }
    if (!answered && task.options && OPTION_HOTKEYS.includes(e.key)) {
      const option = task.options[Number(e.key) - 1];
      if (option) onSelectOption(option.id);
    }
  });
}
