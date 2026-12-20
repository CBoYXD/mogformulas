import { useMemo, useState } from 'react';
import { Check, Crown, Play, SlidersHorizontal } from 'lucide-react';
import type { BattleFormat, DuelTopic } from '../../../types/battle';
import type { ModeDifficulty } from '../../../types/curriculum';
import { BOT_ROSTER, getBotProfile, type BotId } from '../engine/botDuel';
import { botRecordMap } from '../../../services/botHistory';
import { useBotHistory } from '../hooks/useBotHistory';
import { DUEL_TOPICS_ORDER, DUEL_TOPIC_META, FORMAT_LABELS, formatRules } from '../engine/formats';
import { FormatPicker } from './FormatPicker';

const BOT_INSTRUMENTAL: Record<BotId, string> = {
  timi: 'Тимі',
  olenka: 'Оленкою',
  maksym: 'Максимом',
  sofiia: 'Софією',
  artem: 'Артемом',
  newton: 'Ньютоном',
};

export function UnrankedPage({
  playerId,
  onPlayBot,
  onCustomRoom,
}: {
  playerId?: string | null;
  onPlayBot?: (
    format: BattleFormat,
    topic: DuelTopic,
    difficulty: ModeDifficulty,
    botId?: BotId,
  ) => void;
  onCustomRoom?: () => void;
}) {
  const [format, setFormat] = useState<BattleFormat>('duel');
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
          <h2 id="unranked-format-heading" className="ui-heading mb-3 text-xl">
            Формат гри
          </h2>
          <FormatPicker value={format} onChange={setFormat} />
          <p className="mt-3 text-sm text-ink-2" aria-live="polite">
            {formatRules(format)}
          </p>
        </section>

        <section aria-labelledby="unranked-bots-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="unranked-bots-heading" className="ui-heading text-xl">
              Боти за рейтингом
            </h2>
            <span className="font-mono text-xs text-ink-2 tabular-nums">
              Переможено: {beatenCount} / {BOT_ROSTER.length}
            </span>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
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
                  className={
                    'relative flex cursor-pointer flex-col gap-2 rounded-[var(--ui-radius)] border p-3.5 text-left transition ' +
                    (active
                      ? 'border-mark bg-sheet-2 shadow-[0_0_0_1px_var(--ui-mark)]'
                      : 'border-hair bg-sheet hover:border-line hover:bg-sheet-2/50')
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--ui-radius-sm)] font-mono text-sm font-bold text-ink"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${candidate.color} 18%, var(--ui-well))`,
                        border: `1px solid color-mix(in srgb, ${candidate.color} 45%, var(--ui-hair))`,
                      }}
                      aria-hidden="true"
                    >
                      {candidate.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-ink">{candidate.name}</span>
                        {beaten && (
                          <Crown
                            size={13}
                            className="shrink-0 text-mark"
                            aria-label="Переможено"
                          />
                        )}
                      </div>
                      <div className="font-mono text-xs font-semibold text-mark tabular-nums">
                        {candidate.elo}{' '}
                        <span className="font-sans font-normal text-ink-2">· {candidate.tier}</span>
                      </div>
                    </div>
                    {active && <Check size={15} className="shrink-0 text-mark" aria-hidden="true" />}
                  </div>
                  <p className="text-xs leading-snug text-ink-2">{candidate.tagline}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 text-xs text-ink-3">
                    <span>{candidate.specialty}</span>
                    {rec && (
                      <span className="font-mono tabular-nums">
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
          <div className="flex items-center gap-3 rounded-[var(--ui-radius)] border border-hair bg-well p-3">
            <span
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ui-radius-sm)] font-mono text-base font-bold text-ink"
              style={{
                backgroundColor: `color-mix(in srgb, ${bot.color} 18%, var(--ui-sheet))`,
                border: `1px solid color-mix(in srgb, ${bot.color} 45%, var(--ui-hair))`,
              }}
              aria-hidden="true"
            >
              {bot.initials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink">
                {bot.name}{' '}
                <span className="font-mono text-xs text-mark tabular-nums">{bot.elo}</span>
              </div>
              <div className="truncate text-xs text-ink-2">{bot.tagline}</div>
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
            <button
              type="button"
              onClick={onCustomRoom}
              className="ui-btn ui-btn-secondary w-full"
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              Власна кімната з другом (без Elo)
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
