import { useCallback, useRef } from 'react';

/** Keep an item's screen position even if the list gains a "continue" section while away. */
export function useListReturn(attribute: 'data-topic' | 'data-card-id') {
  const anchor = useRef<{ id: string; top: number } | null>(null);

  function remember(item: HTMLButtonElement) {
    const id = item.getAttribute(attribute);
    if (id) anchor.current = { id, top: item.getBoundingClientRect().top };
  }

  const restore = useCallback(
    (list: HTMLDivElement | null) => {
      const saved = anchor.current;
      if (!list || !saved) return;
      anchor.current = null;
      const item = list.querySelector<HTMLButtonElement>(
        `[${attribute}="${CSS.escape(saved.id)}"]`,
      );
      if (!item) return;
      item.focus({ preventScroll: true });
      window.scrollBy(0, item.getBoundingClientRect().top - saved.top);
    },
    [attribute],
  );

  return { remember, restore };
}
