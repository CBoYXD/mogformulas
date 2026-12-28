import { createContext, useContext, useCallback, type Context, type ReactNode } from 'react';
import { MotionContext } from '../hooks/useMotion';
import { useAppearance } from '../features/profile/hooks/useAppearance';
import { useProgressSync } from '../features/profile/hooks/useProgressSync';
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
  const { srs, recordResult: recordFormulaResult, mergeRemote, reset: resetSrs } = learning;
  const style = useAppearance(playerId, srs);
  const flushQueueQuietly = useCallback(() => void flushOfflineQueue(), [flushOfflineQueue]);
  const isOnline = useOnlineStatus(flushQueueQuietly);
  const progressSync = useProgressSync(
    profile.isAuthenticated ? (profile.uid ?? null) : null,
    isOnline,
    mergeRemote,
  );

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
    if (profile.isAuthenticated) void progressSync.resetRemote();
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
    progressSync,
    ...device,
    ...study,
    isOnline,
  };
}

type PlayerContextValue = ReturnType<typeof usePlayerState> | null;

const PlayerContext: Context<PlayerContextValue> =
  (import.meta.hot?.data.playerContext as Context<PlayerContextValue> | undefined) ??
  createContext<PlayerContextValue>(null);

if (import.meta.hot) {
  import.meta.hot.data.playerContext = PlayerContext;
}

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
  return (
    <PlayerContext.Provider value={player}>
      <MotionContext value={player.appearance.animated}>{children}</MotionContext>
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('A player must be provided before opening a screen.');
  return player;
}
