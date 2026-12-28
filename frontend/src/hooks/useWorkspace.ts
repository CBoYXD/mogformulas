import { useCallback, useState, useEffect, useRef, useOptimistic, useTransition } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { parseRoute, lessonHash, type ActiveTab, type Route } from '../navigation';
import type { Position } from '../engine/progress/lessons';
import { useStudySession } from '../features/classic/hooks/useStudySession';
import { useDuel } from './useDuel';
import { clearAssistantSession } from '../services/tutor';

type AssistantRequest = {
  question?: string;
  formulaId?: string;
  context?: string;
  settings?: boolean;
};
function getRoute() {
  return parseRoute(location.hash, location.search);
}

type Dialog = 'auth' | 'tutor-login' | 'profile' | AssistantRequest | null;

export function useWorkspace() {
  const { resetLearning } = usePlayer();
  // The provider remounts the workspace when a different account signs in.
  useEffect(() => clearAssistantSession, []);
  const returnHash = useRef<string | null>(null);
  const [route, setRoute] = useState(getRoute);
  const [switching, startTransition] = useTransition();
  const [selection, select] = useOptimistic(route);
  const [navigationId, setNavigationId] = useState(0);
  const [revision, setRevision] = useState(0);
  const [dialog, showDialog] = useState<Dialog>(null);
  const study = useStudySession(route.startClassic);
  const { clearSession } = study;
  const activeTab = route.tab;
  const isMinute = activeTab === 'leaderboard' && route.topicId === 'minute';

  const updateLesson = useCallback((next?: Position) => {
    const hash = lessonHash(next);
    if (location.hash !== hash) history.pushState(null, '', hash);
    setRoute((prev) => ({ ...prev, position: next }));
  }, []);

  const readLocation = useCallback(() => {
    setRoute(getRoute());
    setNavigationId((id) => id + 1);
    clearSession();
    returnHash.current = null;
    showDialog(null);
  }, [clearSession]);

  function navigate(tab: ActiveTab, topicId?: string, formulaId?: string) {
    const hash = '#' + [tab, topicId, formulaId].filter(Boolean).join('/');
    if (location.hash !== hash) history.pushState(null, '', hash);
    readLocation();
    window.scrollTo(0, 0);
  }

  // Respond to a tap immediately. Keep the current page painted while the new bundle loads.
  function selectTab(tab: ActiveTab, topicId?: string) {
    startTransition(() => {
      select({ tab, topicId });
      navigate(tab, topicId);
    });
  }

  useEffect(() => {
    const initial = getRoute();
    if (!location.hash && initial.tab === 'games')
      history.replaceState(null, '', initial.mode ? '#games/' + initial.mode : '#games');
    window.addEventListener('popstate', readLocation);
    return () => window.removeEventListener('popstate', readLocation);
  }, [readLocation]);

  // Accepting a duel temporarily hides any solo practice. It remains resumable.
  const enterRoom = useCallback(() => {
    showDialog(null);
    if (location.hash !== '#duels') returnHash.current = location.hash;
    history.replaceState(null, '', '#duels');
    setRoute({ tab: 'duels' });
    window.scrollTo(0, 0);
  }, []);
  const duel = useDuel(enterRoom);
  const { battle, inMatch } = duel;
  const battleVisible = Boolean(battle && activeTab === 'duels');

  function changeMode(mode?: Route['mode']) {
    history.replaceState(null, '', mode ? '#games/' + mode : '#games');
    setRoute(getRoute());
  }
  function resumeStudy() {
    history.replaceState(null, '', returnHash.current || '#curriculum');
    setRoute(getRoute());
  }
  function ask(question: string, formulaId?: string, context?: string) {
    if (!inMatch) showDialog({ question, formulaId, context });
  }
  function resetProgress() {
    resetLearning();
    setRevision((v) => v + 1);
    if (activeTab === 'courses') {
      history.replaceState(null, '', '#courses');
      setRoute({ tab: 'courses' });
    }
    clearSession();
  }

  return {
    ...study,
    ...duel,
    route,
    switching,
    selection,
    selectTab,
    activeTab,
    navigationId,
    revision,
    isMinute,
    battleVisible,
    dialog,
    showDialog,
    closeDialog: () => showDialog(null),
    assistant: typeof dialog === 'object' ? dialog : null,
    showTutor: !inMatch && !isMinute,
    navigate,
    changeMode,
    updateLesson,
    enterRoom,
    resumeStudy,
    resetProgress,
    ask,
    openCourse: (topicId: string, formulaId?: string) => navigate('courses', topicId, formulaId),
    openMinute: () => navigate('leaderboard', 'minute'),
    openDuels: () => navigate('duels'),
    openSignIn: () => showDialog('auth'),
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
