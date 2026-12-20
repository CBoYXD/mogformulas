import { useState, type FormEvent } from 'react';
import { updateAccount } from '../../../services/api';
import type { PlayerProfile, SrsMap, WorldMode } from '../../../types/curriculum';
import { countsForUpdate, studyCounts } from '../engine/account';

export function useProfileForm(
  profile: PlayerProfile,
  selectedWorld: WorldMode,
  srs: SrsMap,
  onRename: (callsign: string) => void,
  onResetProgress: () => void,
) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [callsign, setCallsign] = useState(profile.callsign);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(Date.now);
  const counts = studyCounts(srs, openedAt);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const name = callsign.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 24) {
      setErrorMsg('Позивний має містити від 2 до 24 символів.');
      return;
    }
    if (!profile.isAuthenticated || !profile.uid) {
      onRename(name);
      setStatusMsg('Позивний збережено локально. Увійдіть, щоб грати в дуелях на рейтинг.');
      return;
    }
    setBusy(true);
    try {
      const account = await updateAccount(
        {
          callsign: name,
          preferredWorld: selectedWorld,
          ...countsForUpdate(counts, profile.syncedCounts),
        },
        profile.uid,
      );
      onRename(account.callsign);
      setStatusMsg('Позивний збережено.');
    } catch {
      setErrorMsg('Не вдалося зберегти профіль. Перевірте з’єднання.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = () => {
    onResetProgress();
    setConfirmReset(false);
    setErrorMsg(null);
    setStatusMsg('Локальний прогрес скинуто.');
  };

  return {
    confirmReset,
    setConfirmReset,
    handleReset,
    callsign,
    setCallsign,
    statusMsg,
    errorMsg,
    busy,
    handleSave,
    masteredCount: counts.masteredCount,
  };
}
