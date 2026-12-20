import { useGameHotkeys } from '../../../components/useGameHotkeys';

export function usePracticeKeys(press: (key: string) => boolean) {
  useGameHotkeys((event) => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.repeat)
      return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.closest('textarea,input,select') ||
        (event.key === 'Enter' && target.closest('button:not(:disabled),a,summary')))
    )
      return;
    if (press(event.key)) event.preventDefault();
  });
}
