import { useEffect, useRef, useState } from 'react';
import { positionFor, resolvePosition } from '../../../data/courses/curriculum';
import { editProgress, loadProgress, watchCourseProgress } from '../../../services/courseProgress';
import { PROGRESS_SYNCED_EVENT } from '../../../services/progressSync';
import {
  completeLesson,
  type CourseProgress,
  type Position,
} from '../../../engine/progress/lessons';

export interface CourseRoute {
  formulaId?: string;
  topicId?: string;
  playerId?: string;
  position?: Position;
  onPosition?: (next?: Position) => void;
}

export function useCourseReader({
  formulaId,
  topicId,
  playerId,
  position,
  onPosition,
}: CourseRoute) {
  const [place, setPlace] = useState(() =>
    resolvePosition(position) ? position : positionFor(topicId, formulaId),
  );
  const [progress, setProgress] = useState(() => loadProgress(playerId));
  const [limited, setLimited] = useState(false);
  const [level, changeLevel] = useState(1);
  const view = useRef<HTMLElement>(null);
  const revision = useRef(0);

  useEffect(
    () =>
      watchCourseProgress(playerId, setProgress, () => {
        revision.current++;
        setProgress({ reviews: {} });
        setPlace(undefined);
      }),
    [playerId],
  );

  useEffect(() => {
    const owner = playerId || 'guest';
    const onSynced = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== owner) return;
      setProgress(loadProgress(playerId));
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, onSynced);
  }, [playerId]);

  function save(edit: (before: CourseProgress) => CourseProgress) {
    const token = ++revision.current;
    setProgress(edit);
    void editProgress(edit, playerId).then((saved) => {
      if (token !== revision.current) return;
      if (saved) setProgress(saved);
      setLimited(!saved);
    });
  }

  function show(next?: Position, keepPosition = false) {
    // Restore a saved card position in the catalog layout effect, if available.
    if (!next) window.scrollTo(0, 0);
    onPosition?.(next);
    setPlace(next);
    if (next) save((before) => ({ ...before, last: next }));
    if (!next || keepPosition) return;
    requestAnimationFrame(() => {
      view.current?.focus({ preventScroll: true });
      view.current?.scrollIntoView({ block: 'start' });
    });
  }

  function onComplete(withoutHelp: boolean) {
    if (!place) return;
    const now = Date.now();
    save((before) => completeLesson(before, place, withoutHelp, now));
  }

  return {
    current: resolvePosition(place),
    place,
    progress,
    show,
    onComplete,
    limited,
    view,
    level,
    changeLevel,
  };
}
