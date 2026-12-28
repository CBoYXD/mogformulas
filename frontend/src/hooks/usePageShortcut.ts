import { useEffect, useEffectEvent, useRef } from 'react';

/** Reserve keys only while the page is active and the user isn't editing a field. */
export function usePageShortcut(onKey: (key: string) => boolean) {
  const handle = useEffectEvent(onKey);
  useEffect(() => {
    function listener(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        document.querySelector('dialog[open]') ||
        (event.target instanceof Element &&
          event.target.closest('input, textarea, select, [contenteditable]'))
      )
        return;
      if (handle(event.key)) event.preventDefault();
    }
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}

export function useSearchShortcut() {
  const input = useRef<HTMLInputElement>(null);
  usePageShortcut((key) => {
    if (key !== '/' || !input.current) return false;
    input.current.focus();
    return true;
  });
  return input;
}
