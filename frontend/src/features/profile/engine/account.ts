import { ALL_FORMULAS } from '../../../data/formulas';
import { getOverallMastery } from '../../../engine/srs';
import type { PlayerAccount, SrsMap } from '../../../types/curriculum';

type Counts = Pick<PlayerAccount, 'studiedCount' | 'masteredCount'>;

// Ignore stale ids and placeholder records with no review. The same threshold
// and catalogue drive the profile display and the numbers published on save.
export function studyCounts(srs: SrsMap, now: number): Counts {
  const { studiedCount, masteredCount } = getOverallMastery(ALL_FORMULAS, srs, now);
  return { studiedCount, masteredCount };
}

// An empty or partial local copy (new device, pending IndexedDB read, local
// reset) cannot establish that the player lost their existing account progress.
export function countsForUpdate(local: Counts, known?: Counts): Counts | undefined {
  if (!local.studiedCount) return;
  if (
    known &&
    (local.studiedCount < known.studiedCount || local.masteredCount < known.masteredCount)
  )
    return;
  return local;
}
