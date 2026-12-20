import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import type { BattleView } from '../../types/battle';
import {
  matchRules,
  PRACTICE_LABELS,
  DIFFICULTY_META,
  DUEL_TOPIC_META,
  FORMAT_LABELS,
  type BattleScreen,
} from './battlePresenter';

function InvitationCode({ code }: { code: string }) {
  const [copied, setCopied] = useState<boolean>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <button type="button" className="ui-link text-mark" onClick={copy}>
        {copied ? <Check size={16} /> : <Copy size={16} />}
        {copied ? 'Код скопійовано' : 'Скопіювати код'}
      </button>
      {copied === false && (
        <p role="status" className="text-ink-2">
          Скопіюйте вручну <b className="select-all font-mono">{code}</b>
        </p>
      )}
    </div>
  );
}

export function BattleHeading({ battle, screen }: { battle: BattleView; screen: BattleScreen }) {
  const you = battle.youSeatIndex === null ? undefined : battle.seats[battle.youSeatIndex];
  const topicMeta = battle.topic ? DUEL_TOPIC_META[battle.topic] : undefined;
  const diffMeta =
    !battle.settings && battle.difficulty ? DIFFICULTY_META[battle.difficulty] : undefined;

  return (
    <header className="ui-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="ui-label">
          {battle.settings?.kind === 'bot' ? 'Тренувальний матч' : `Кімната ${battle.roomCode}`}
          {battle.format ? ` · ${FORMAT_LABELS[battle.format]}` : ''}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {battle.settings && (
            <span className="ui-tag text-mark">
              {PRACTICE_LABELS[battle.settings.kind]} · Без ELO
            </span>
          )}
          {topicMeta && <span className="ui-tag text-ink-2">{topicMeta.shortLabel}</span>}
          {diffMeta && <span className="ui-tag text-ink-2">{diffMeta.label}</span>}
          {!battle.settings && topicMeta && diffMeta && typeof battle.eloMultiplier === 'number' && (
            <span className="ui-tag text-mark">ELO {Math.round(battle.eloMultiplier * 100)}%</span>
          )}
        </div>
      </div>
      <h2 id="battle-title" className="ui-title mt-2 text-2xl sm:text-3xl">
        {screen.title}
      </h2>
      <p role="status" className="mt-1.5 text-sm text-ink-2">
        {screen.subtitle}
      </p>
      {battle.status === 'waiting' && battle.origin === 'friend' && you?.isHost && (
        <InvitationCode code={battle.roomCode} />
      )}
      {battle.format && battle.status === 'waiting' && (
        <p className="mt-2 text-sm">{matchRules(battle)}</p>
      )}
      {screen.timerSeconds !== null && (
        <p className="mt-2 font-mono text-sm font-semibold text-mark tabular-nums" aria-live="off">
          {screen.timerSeconds} с
        </p>
      )}
    </header>
  );
}
