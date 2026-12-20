import type { BattleActions } from '../engine/commands';
import type { BotId } from '../engine/botDuel';
import type { QueueNotice } from '../engine/lobby';
import type { BattleFormat, BattleQueue, ConnectionState, DuelTopic } from '../../../types/battle';
import type { ModeDifficulty, WorldMode, PlayerProfile } from '../../../types/curriculum';

export interface RankedProps {
  selectedWorld: WorldMode;
  onSelectWorld: (world: WorldMode) => void;
  onOpenTutorial: (world: WorldMode) => void;
  onPlayBot?: (
    format: BattleFormat,
    topic: DuelTopic,
    difficulty: ModeDifficulty,
    botId?: BotId,
  ) => void;
  profile: PlayerProfile;
  connection: ConnectionState;
  queue: BattleQueue | null;
  queueNotice: QueueNotice | null;
  syncedAt: number;
  error: string | null;
  actions: BattleActions;
  onSignIn: () => void;
}
