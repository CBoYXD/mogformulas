import { useRef, useEffect } from 'react';

export function useLessonFocus(lessonId: string) {
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = selected.current;
    const panel = button?.parentElement;
    if (button?.dataset.lesson === lessonId && panel && panel.scrollHeight > panel.clientHeight) {
      panel.scrollTop =
        button.offsetTop - Math.max(0, (panel.clientHeight - button.clientHeight) / 2);
    }
  }, [lessonId]);
  return selected;
}
