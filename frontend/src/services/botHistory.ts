import type { BattleFormat, DuelTopic } from '../types/battle';
import type { ModeDifficulty } from '../types/curriculum';
import type { BotEngineState, BotId, RecordedRound } from '../features/competition/engine/botDuel';
import { notifyProgressChanged } from './progressSync';

export interface SavedBotMatch {
  id: string;
  playedAt: string;
  botId: BotId;
  botName: string;
  botRating: number;
  format: BattleFormat;
  topic: DuelTopic;
  difficulty: ModeDifficulty;
  myScore: number;
  theirScore: number;
  outcome: 'win' | 'loss' | 'draw';
  answered: number;
  mistakes: number;
  rounds: RecordedRound[];
}

const MAX_MATCHES = 50;
const storageKey = (playerId?: string | null) =>
  `mogformulas.botHistory.v1.${playerId || 'guest'}`;

export function loadBotHistory(playerId?: string | null): SavedBotMatch[] {
  try {
    const raw = localStorage.getItem(storageKey(playerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedBotMatch[]) : [];
  } catch {
    return [];
  }
}

export function saveBotMatch(
  state: BotEngineState,
  playedAtMs: number,
  playerId?: string | null,
): SavedBotMatch | null {
  if (!state.finished || state.historyRounds.length === 0) return null;
  const outcome =
    state.youScore > state.botScore ? 'win' : state.youScore < state.botScore ? 'loss' : 'draw';
  const entry: SavedBotMatch = {
    id: `bot-${state.seed}-${playedAtMs}`,
    playedAt: new Date(playedAtMs).toISOString(),
    botId: state.bot.id,
    botName: state.bot.name,
    botRating: state.bot.elo,
    format: state.config.format,
    topic: state.config.topic,
    difficulty: state.config.difficulty,
    myScore: state.youScore,
    theirScore: state.botScore,
    outcome,
    answered: state.historyRounds.length,
    mistakes: state.historyRounds.filter((r) => !r.myCorrect).length,
    rounds: state.historyRounds,
  };
  try {
    const existing = loadBotHistory(playerId).filter((m) => m.id !== entry.id);
    localStorage.setItem(storageKey(playerId), JSON.stringify([entry, ...existing].slice(0, MAX_MATCHES)));
    notifyProgressChanged(playerId);
  } catch {
    // Ignore private-mode storage errors.
  }
  return entry;
}

export function replaceBotHistory(history: SavedBotMatch[], playerId?: string | null): void {
  try {
    localStorage.setItem(storageKey(playerId), JSON.stringify(history.slice(0, MAX_MATCHES)));
  } catch {
    // Ignore private-mode storage errors.
  }
}

export function clearBotHistory(playerId?: string | null): void {
  try {
    localStorage.removeItem(storageKey(playerId));
  } catch {
    // Ignore private-mode storage errors.
  }
}

export function botRecordMap(history: SavedBotMatch[]): Record<string, { wins: number; losses: number; draws: number }> {
  const stats: Record<string, { wins: number; losses: number; draws: number }> = {};
  for (const match of history) {
    const row = (stats[match.botId] ??= { wins: 0, losses: 0, draws: 0 });
    if (match.outcome === 'win') row.wins += 1;
    else if (match.outcome === 'loss') row.losses += 1;
    else row.draws += 1;
  }
  return stats;
}
