import { createContext, useContext, useCallback, type ReactNode } from 'react';
import { useAppearance } from '../features/profile/hooks/useAppearance';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePlayerProfile } from '../hooks/usePlayerProfile';
import {
  useStudyPreferences,
  useDevicePreferences,
} from '../features/profile/hooks/usePreferences';
import { resetGameProgress } from '../services/gameProgress';
import { resetCourseProgress } from '../services/courseProgress';
import { clearVisits } from '../features/memory/services/visits';
import { clearNotes } from '../features/memory/services/notes';
import { resetPlan } from '../services/learningPlan';

type PlayerSession = ReturnType<typeof usePlayerProfile>;
type Device = ReturnType<typeof useDevicePreferences>;

function usePlayerState(session: PlayerSession, device: Device) {
  const { profile, rename, flushOfflineQueue, refreshAccount, signIn, signOut, learning } = session;
  const playerId = profile.uid ?? 'guest';
  const study = useStudyPreferences(playerId, profile.preferredWorld);
  const { srs, recordResult: recordFormulaResult, reset: resetSrs } = learning;
  const style = useAppearance(playerId, srs);
  const flushQueueQuietly = useCallback(() => void flushOfflineQueue(), [flushOfflineQueue]);
  const isOnline = useOnlineStatus(flushQueueQuietly);

  function resetLearning() {
    resetSrs();
    style.changeAppearance({
      showcase: [],
      frame: style.appearance.frame === 'laurel' ? 'plain' : style.appearance.frame,
    });
    void clearNotes(playerId);
    void clearVisits(playerId);
    resetPlan(playerId);
    resetCourseProgress(playerId);
    resetGameProgress(playerId);
  }

  return {
    ...style,
    profile,
    rename,
    refreshAccount,
    signIn,
    signOut,
    playerId,
    srs,
    recordFormulaResult,
    resetLearning,
    ...device,
    ...study,
    isOnline,
  };
}

const PlayerContext = createContext<ReturnType<typeof usePlayerState> | null>(null);

/** Rebuild open dialogs, active exercises and sockets when the account changes. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const session = usePlayerProfile();
  const device = useDevicePreferences();
  return (
    <PlayerScope key={session.profile.uid ?? 'guest'} session={session} device={device}>
      {children}
    </PlayerScope>
  );
}

function PlayerScope({
  session,
  device,
  children,
}: {
  session: PlayerSession;
  device: Device;
  children: ReactNode;
}) {
  const player = usePlayerState(session, device);
  return <PlayerContext.Provider value={player}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('A player must be provided before opening a screen.');
  return player;
}
