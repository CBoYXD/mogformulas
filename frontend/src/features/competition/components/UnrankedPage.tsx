import { useMemo, useState } from 'react';
import { Check, Crown, Play, SlidersHorizontal } from 'lucide-react';
import type { BattleFormat, DuelTopic } from '../../../types/battle';
import type { ModeDifficulty } from '../../../types/curriculum';
import { BOT_ROSTER, getBotProfile, type BotId } from '../engine/botDuel';
import { botRecordMap } from '../../../services/botHistory';
import { useBotHistory } from '../hooks/useBotHistory';
import { DUEL_TOPICS_ORDER, DUEL_TOPIC_META, FORMAT_LABELS, formatRules } from '../engine/formats';
import { BotPortrait } from './BotPortrait';
import { FormatPicker, type FormatSelection } from './FormatPicker';

const BOT_INSTRUMENTAL: Record<BotId, string> = {
  timi: 'Тимі',
  olenka: 'Оленкою',
  maksym: 'Максимом',
  sofiia: 'Софією',
  artem: 'Артемом',
  newton: 'Ньютоном',
};

export function UnrankedPage({
  format,
  setFormat,
  playerId,
  onPlayBot,
  onCustomRoom,
}: FormatSelection & {
  playerId?: string | null;
  onPlayBot?: (
    format: BattleFormat,
    topic: DuelTopic,
    difficulty: ModeDifficulty,
    botId?: BotId,
  ) => void;
  onCustomRoom?: () => void;
}) {
  const [topic, setTopic] = useState<DuelTopic>('all');
  const [selectedBot, setSelectedBot] = useState<BotId>('maksym');
  const bot = getBotProfile(selectedBot);
  const botHistory = useBotHistory(playerId);
  const records = useMemo(() => botRecordMap(botHistory), [botHistory]);
  const beatenCount = BOT_ROSTER.filter((b) => (records[b.id]?.wins ?? 0) > 0).length;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12">
      <div className="space-y-7 lg:col-span-7">
        <section aria-labelledby="unranked-format-heading">
          <h2 id="unranked-format-heading" className="ui-heading mb-3 text-lg">
            Формат гри
          </h2>
          <FormatPicker value={format} onChange={setFormat} />
          <p className="mt-3 text-sm text-ink-2" aria-live="polite">
            {formatRules(format)}
          </p>
        </section>

        <section aria-labelledby="unranked-bots-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="unranked-bots-heading" className="ui-heading text-lg">
              Боти за рейтингом
            </h2>
            <span className="ui-label tabular-nums">
              Переможено: {beatenCount} / {BOT_ROSTER.length}
            </span>
          </div>
          <div className="cp-roster mt-3 grid gap-2.5">
            {BOT_ROSTER.map((candidate) => {
              const active = selectedBot === candidate.id;
              const rec = records[candidate.id];
              const beaten = Boolean(rec && rec.wins > 0);
              return (
                <button
                  key={candidate.id}
                  type="button"
                  data-testid={`bot-card-${candidate.id}`}
                  aria-pressed={active}
                  onClick={() => setSelectedBot(candidate.id)}
                  className="cp-card relative flex flex-col gap-2 p-4"
                >
                  <div className="cp-rival flex w-full items-center gap-2.5">
                    <BotPortrait bot={candidate} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-ink">{candidate.name}</span>
                        {beaten && (
                          <Crown size={13} className="shrink-0 text-mark" aria-label="Переможено" />
                        )}
                      </div>
                      <div className="text-xs font-semibold text-ink tabular-nums">
                        {candidate.elo}{' '}
                        <span className="cp-card-note font-normal">· {candidate.tier}</span>
                      </div>
                    </div>
                    {active && (
                      <Check
                        size={16}
                        className="cp-checked shrink-0 text-mark"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="cp-card-note">{candidate.tagline}</p>
                  <div className="cp-card-note mt-auto flex items-center justify-between gap-2">
                    <span>{candidate.specialty}</span>
                    {rec && (
                      <span className="tabular-nums">
                        {rec.wins}–{rec.losses}
                        {rec.draws > 0 ? `–${rec.draws}` : ''}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="ui-panel @container min-w-0 space-y-5 p-4 text-sm sm:p-5 lg:sticky lg:top-6 lg:col-span-5">
        <fieldset>
          <legend className="ui-heading mb-2.5 text-base">Тематика питань</legend>
          <div className="grid grid-cols-2 gap-2">
            {DUEL_TOPICS_ORDER.map((t) => {
              const meta = DUEL_TOPIC_META[t];
              return (
                <button
                  key={t}
                  type="button"
                  data-testid={`unranked-topic-${t}`}
                  aria-pressed={topic === t}
                  onClick={() => setTopic(t)}
                  className="ui-choice justify-between px-2.5"
                >
                  <span className="truncate">{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-3 border-t border-hair pt-4">
          <div className="flex items-center gap-3">
            <BotPortrait key={bot.id} bot={bot} size={50} />
            <div className="min-w-0 flex-1">
              <div className="text-base font-semibold text-ink">
                {bot.name} <span className="text-xs text-ink-2 tabular-nums">{bot.elo}</span>
              </div>
              <div className="text-xs text-ink-2">{bot.tagline}</div>
            </div>
          </div>

          {onPlayBot && (
            <button
              type="button"
              data-testid="play-bot-btn"
              onClick={() => onPlayBot(format, topic, bot.difficulty, bot.id)}
              className="ui-btn ui-btn-gold w-full min-h-12 flex-col gap-0.5"
            >
              <span className="flex items-center gap-2">
                <Play size={15} fill="currentColor" aria-hidden="true" />
                Зіграти з {BOT_INSTRUMENTAL[bot.id]}
              </span>
              <span className="text-xs font-medium">
                {FORMAT_LABELS[format]} · {DUEL_TOPIC_META[topic].shortLabel} · без Elo
              </span>
            </button>
          )}

          {onCustomRoom && (
            <button type="button" onClick={onCustomRoom} className="ui-btn ui-btn-secondary w-full">
              <SlidersHorizontal size={15} aria-hidden="true" />
              Власна кімната з другом (без Elo)
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
