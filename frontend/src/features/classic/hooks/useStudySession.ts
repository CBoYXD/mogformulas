import { useCallback, useState } from 'react';
import { usePlayer } from '../../../context/PlayerContext';
import { generateSessionTasks } from '../engine/session';
import type { GameTask, SessionType, WorldMode } from '../../../types/curriculum';

interface ActiveSession {
  world: WorldMode;
  sessionType: SessionType;
  topicIds: string[];
  tasks: GameTask[];
  reviewIds?: string[];
  assembleOnly?: boolean;
  seed: number;
}

const RANDOM_SEED_RANGE = 1_000_000_000;

export function useStudySession(startClassic?: boolean) {
  const { srs, selectedTopicIds } = usePlayer();
  const buildSession = useCallback(
    (
      topicIds: string[],
      sessionType: SessionType = 'training',
      reviewIds?: string[],
      assembleOnly?: boolean,
    ): ActiveSession => {
      const seed = Math.floor(Math.random() * RANDOM_SEED_RANGE) + 1;
      const world = 'classic';
      const tasks = generateSessionTasks({
        now: Date.now(),
        world,
        sessionType,
        topicIds,
        srs,
        seed,
        reviewIds,
        assembleOnly,
      });
      return { world, sessionType, topicIds, tasks, seed, reviewIds, assembleOnly };
    },
    [srs],
  );
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(() =>
    startClassic ? buildSession(selectedTopicIds) : null,
  );
  const launchSession = (
    topicIds: string[],
    sessionType: SessionType = 'training',
    reviewIds?: string[],
    assembleOnly?: boolean,
  ) => {
    const session = buildSession(topicIds, sessionType, reviewIds, assembleOnly);
    if (session.tasks.length) setActiveSession(session);
  };
  const launchReview = (ids: string[], assembleOnly?: boolean) =>
    launchSession([], 'training', ids, assembleOnly);

  const clearSession = useCallback(() => setActiveSession(null), []);
  function leaveSession() {
    clearSession();
    window.scrollTo(0, 0);
  }
  function repeatSession() {
    if (!activeSession) return;
    const { topicIds, sessionType, reviewIds, assembleOnly } = activeSession;
    launchSession(topicIds, sessionType, reviewIds, assembleOnly);
  }
  return { activeSession, launchSession, launchReview, leaveSession, clearSession, repeatSession };
}
