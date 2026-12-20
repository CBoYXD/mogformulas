import { useCallback, useEffect, useRef, useState } from 'react';
import { countsForUpdate, studyCounts } from '../features/profile/engine/account';
import { fetchAccount, logoutAccount, updateAccount } from '../services/api';
import {
  createDefaultProfile,
  loadProfileSync,
  loadSrsSync,
  saveProfile,
} from '../services/storage';
import type { PlayerAccount, PlayerProfile } from '../types/curriculum';
import { accountPatch } from '../features/profile/engine/offline';
import { useOfflineResults } from '../features/profile/hooks/useOfflineResults';
import { useSrsProgress } from './useSrsProgress';

export type { SoloSessionResult } from '../features/profile/engine/offline';

export function usePlayerProfile() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfileSync());
  const learning = useSrsProgress(profile.uid ?? 'guest');
  const results = useOfflineResults(profile, setProfile);
  const revision = useRef(0);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  // A delayed cookie lookup or a previous duel's rating refresh must not restore a signed-out player.
  const restore = useCallback((initial: boolean) => {
    const current = ++revision.current;
    return fetchAccount()
      .then((account) => {
        if (current !== revision.current) return;
        if (account) {
          setProfile((prev) => {
            const sameOwner = prev.uid === account.uid;
            if (!initial && !sameOwner) return prev;
            // Restoring a cookie is not an explicit mode selection. The API's
            // legacy default is sapper, while a fresh duel screen starts in classic.
            return {
              ...prev,
              ...accountPatch(account),
              preferredWorld: sameOwner ? prev.preferredWorld : undefined,
            };
          });
        } else if (initial)
          setProfile((prev) => (prev.isAuthenticated ? createDefaultProfile() : prev));
      })
      .catch(() => {
        // The profile on this device remains usable offline.
      });
  }, []);
  useEffect(() => {
    void restore(true);
  }, [restore]);

  const refreshAccount = useCallback(() => restore(false), [restore]);
  const signIn = useCallback((account: PlayerAccount, mode: 'register' | 'login') => {
    revision.current++;
    // A new profile starts in classic. A returning player keeps their local choice or
    // the one saved on the server, even when this browser previously had another owner.
    const registration = mode === 'register';
    const patch = accountPatch(registration ? { ...account, preferredWorld: 'classic' } : account);
    setProfile((prev) => ({ ...prev, ...patch }));
    if (registration) {
      void updateAccount({ preferredWorld: 'classic' }, account.uid).catch(() => {});
      return;
    }
    const counts = countsForUpdate(studyCounts(loadSrsSync(account.uid), Date.now()), account);
    if (counts) void updateAccount(counts, account.uid).catch(() => {});
  }, []);

  // A late save cannot undo a sign-out or overwrite a newer rating refresh.
  const rename = useCallback(
    (callsign: string) => {
      setProfile((current) => (current.id === profile.id ? { ...current, callsign } : current));
    },
    [profile.id],
  );

  const signOut = useCallback(async () => {
    revision.current++;
    try {
      await logoutAccount(profile.uid);
    } catch {
      // Drop local sign-in state even if there is no connection.
    }
    revision.current++;
    setProfile(createDefaultProfile());
  }, [profile.uid]);

  return { learning, profile, rename, ...results, refreshAccount, signIn, signOut };
}
