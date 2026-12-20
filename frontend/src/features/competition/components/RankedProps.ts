import type { BattleActions } from '../engine/commands';
import type { QueueNotice } from '../engine/lobby';
import type { BattleQueue, ConnectionState } from '../../../types/battle';
import type { WorldMode, PlayerProfile } from '../../../types/curriculum';
export interface RankedProps {
  selectedWorld: WorldMode;
  onSelectWorld: (world: WorldMode) => void;
  onOpenTutorial: (world: WorldMode) => void;
  profile: PlayerProfile;
  connection: ConnectionState;
  queue: BattleQueue | null;
  queueNotice: QueueNotice | null;
  syncedAt: number;
  error: string | null;
  actions: BattleActions;
  onSignIn: () => void;
}
