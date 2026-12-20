import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { reviewRecord, type RecordReview } from '../engine/progress/review';
import { openReviews } from '../features/memory/services/reviews';
import { notifyProgressChanged } from '../services/progressSync';

export function useSrsProgress(playerId = 'guest') {
  const store = useMemo(() => openReviews(playerId), [playerId]);
  const srs = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  const recordResult = useCallback<RecordReview>(
    (
      formulaId,
      correct,
      responseTimeMs,
      answer,
      expected,
      question,
      kind = 'game',
      explanation,
      promptLatex,
      templateId,
      evidence,
    ) => {
      const now = Date.now();
      const details = { kind, answer, expected, question, explanation, promptLatex, templateId };
      store.edit((records) => ({
        ...records,
        [formulaId]: reviewRecord(
          records[formulaId],
          formulaId,
          correct,
          responseTimeMs,
          details,
          now,
          evidence,
        ),
      }));
      notifyProgressChanged(playerId);
    },
    [store, playerId],
  );
  return { srs, recordResult, mergeRemote: store.mergeRemote, reset: store.reset };
}
