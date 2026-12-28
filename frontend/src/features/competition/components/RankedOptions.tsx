import { BookOpen, Gauge, Shield } from 'lucide-react';
import { MODE_DIFFICULTIES, type ModeDifficulty } from '../../../types/curriculum';
import type { DuelTopic } from '../../../types/battle';
import { DUEL_TOPICS_ORDER, DUEL_TOPIC_META, DIFFICULTY_META } from '../engine/formats';

interface Props {
  topic: DuelTopic;
  setTopic: (value: DuelTopic) => void;
  difficulty: ModeDifficulty;
  setDifficulty: (value: ModeDifficulty) => void;
  searching: boolean;
  eloPct: number;
  isBlitz?: boolean;
}

export function RankedOptions({
  topic,
  setTopic,
  difficulty,
  setDifficulty,
  searching,
  eloPct,
  isBlitz = false,
}: Props) {
  return (
    <>
      <div className="cp-block cp-setup-topics @container">
        <fieldset>
          <legend className="ui-heading mb-2.5 flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-ink-2" aria-hidden="true" />
            Тематика питань
          </legend>
          <div className="grid grid-cols-2 gap-2 @min-[52rem]:grid-cols-5">
            {DUEL_TOPICS_ORDER.map((t) => {
              const meta = DUEL_TOPIC_META[t];
              const active = topic === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={searching}
                  data-testid={`duel-topic-${t}`}
                  title={meta.label}
                  aria-pressed={active}
                  onClick={() => setTopic(t)}
                  className="ui-choice min-w-0 flex-col gap-0.5 px-1 @min-[20rem]:flex-row @min-[20rem]:justify-between @min-[20rem]:px-2"
                >
                  <span>{meta.shortLabel}</span>
                  <span className="ui-choice-detail">{Math.round(meta.weight * 100)}%</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <div className="cp-block cp-setup-level @container">
        <fieldset>
          <legend className="ui-heading mb-2.5 flex items-center gap-2 text-base">
            <Gauge className="h-4 w-4 text-ink-2" aria-hidden="true" />
            {isBlitz ? 'Складність завдань' : 'Складність раунду'}
          </legend>
          <div className="ui-segment-track grid @min-[15rem]:grid-cols-3">
            {MODE_DIFFICULTIES.map((diff) => {
              const meta = DIFFICULTY_META[diff];
              return (
                <button
                  key={diff}
                  type="button"
                  disabled={searching}
                  data-testid={`duel-diff-${diff}`}
                  aria-pressed={difficulty === diff}
                  onClick={() => setDifficulty(diff)}
                  className="ui-choice justify-between @min-[15rem]:flex-col @min-[15rem]:gap-0.5 @min-[15rem]:px-0.5 @min-[15rem]:py-2"
                >
                  <span>{meta.label}</span>
                  <span className="ui-choice-detail">
                    {!isBlitz && meta.roundSec + ' с · '}
                    {Math.round(meta.weight * 100)}%
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <div data-testid="elo-multiplier-badge" className="space-y-1 border-t border-hair pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="ui-heading flex items-center gap-2 text-base">
              <Shield className="h-4 w-4 shrink-0 text-ink-2" aria-hidden="true" />
              Множник ELO
            </span>
            <strong className="text-lg font-semibold text-ink tabular-nums">{eloPct}%</strong>
          </div>
          <p className="text-sm text-pretty text-ink-2">
            {topic === 'all'
              ? 'Множник залежить від теми й складності. На зміну рейтингу також впливають результат і сила суперника.'
              : 'Для цієї теми за рейтингу від 1400 приріст зменшується вдвічі.'}
          </p>
        </div>
      </div>
    </>
  );
}
