import type { BattleQueue } from '../../../types/battle';
import { describeQueue } from '../engine/screen';
import { remainingForQueue } from '../engine/timing';
import { useElapsed } from '../hooks/useElapsed';
export function QueueStatus({ queue, syncedAt }: { queue: BattleQueue; syncedAt: number }) {
  const elapsed = useElapsed(syncedAt);
  const status = describeQueue(queue, remainingForQueue(queue, elapsed));
  return (
    <>
      <p role="status" className="ui-heading text-base">
        {status.title}
      </p>
      <p className="text-ink-2">{status.subtitle}</p>
    </>
  );
}
