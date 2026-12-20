import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bot, Check, Clock3, RotateCcw, Sparkles, Swords, Target, X } from 'lucide-react';
import { BattleMath } from '../../../components/battle/BattleMath';
import type { BattleFormat, DuelTopic } from '../../../types/battle';
import type { ModeDifficulty } from '../../../types/curriculum';
import type { DuelHistoryDetail, DuelHistoryItem } from '../../../types/competition';
import { DUEL_TOPIC_META, FORMAT_LABELS } from '../engine/formats';
import type { BotId } from '../engine/botDuel';
import type { SavedBotMatch } from '../../../services/botHistory';
import { useBotHistory } from '../hooks/useBotHistory';
import { useCompetition } from '../hooks/useCompetition';

type HistoryFilter = 'all' | 'mistakes' | 'bot' | 'online';

type UnifiedMatch = {
  id: string;
  source: 'bot' | 'online';
  playedAt: string;
  format: string;
  topic: string | null;
  opponentName: string;
  opponentRating: number | null;
  myScore: number;
  theirScore: number;
  delta: number | null;
  outcome: 'win' | 'loss' | 'draw';
  answered: number;
  mistakes: number;
  botMatch?: SavedBotMatch;
};

const OUTCOME_META = {
  win: { label: 'Перемога', cls: 'text-good border-good/40 bg-good/10' },
  loss: { label: 'Поразка', cls: 'text-bad border-bad/40 bg-bad/10' },
  draw: { label: 'Нічия', cls: 'text-ink-2 border-hair bg-well' },
} as const;

function fmtTime(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '—';
  return `${(ms / 1000).toFixed(1).replace('.', ',')} с`;
}

function fmtDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

function labelFormat(f: string): string {
  return (FORMAT_LABELS as Record<string, string>)[f] ?? f;
}

function labelTopic(t: string | null): string {
  if (!t) return 'Повний курс';
  return (DUEL_TOPIC_META as Record<string, { shortLabel: string }>)[t]?.shortLabel ?? t;
}

export function HistoryPage({
  playerId,
  authenticated,
  onRematchBot,
  onPracticeMistakes,
}: {
  playerId?: string | null;
  authenticated: boolean;
  onRematchBot?: (
    format: BattleFormat,
    topic: DuelTopic,
    difficulty: ModeDifficulty,
    botId: BotId,
  ) => void;
  onPracticeMistakes?: (formulaIds: string[]) => void;
}) {
  const client = useCompetition();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [online, setOnline] = useState<DuelHistoryItem[]>([]);
  const [selected, setSelected] = useState<UnifiedMatch | null>(null);
  const [detail, setDetail] = useState<DuelHistoryDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [onlyMistakes, setOnlyMistakes] = useState(false);
  const botMatches = useBotHistory(playerId);

  useEffect(() => {
    if (!authenticated) return;
    const ctrl = new AbortController();
    client
      .history(ctrl.signal)
      .then((res) => setOnline(res.matches))
      .catch(() => setOnline([]));
    return () => ctrl.abort();
  }, [authenticated, client]);

  useEffect(() => {
    if (!selected || selected.source !== 'online') return;
    const ctrl = new AbortController();
    let active = true;
    client
      .historyDetail(ctrl.signal, selected.id)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        if (active) setDetail(null);
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
      ctrl.abort();
    };
  }, [selected, client]);

  const allMatches = useMemo<UnifiedMatch[]>(() => {
    const bots: UnifiedMatch[] = botMatches.map((m) => ({
      id: m.id,
      source: 'bot',
      playedAt: m.playedAt,
      format: m.format,
      topic: m.topic,
      opponentName: m.botName,
      opponentRating: m.botRating,
      myScore: m.myScore,
      theirScore: m.theirScore,
      delta: null,
      outcome: m.outcome,
      answered: m.answered,
      mistakes: m.mistakes,
      botMatch: m,
    }));
    const live: UnifiedMatch[] = online.map((m) => ({
      id: m.id,
      source: 'online',
      playedAt: m.playedAt,
      format: m.format,
      topic: m.topic,
      opponentName: m.opponentName,
      opponentRating: m.opponentRating,
      myScore: m.myScore,
      theirScore: m.theirScore,
      delta: m.delta,
      outcome: m.outcome,
      answered: m.answered,
      mistakes: m.mistakes,
    }));
    return [...bots, ...live].sort(
      (a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime(),
    );
  }, [botMatches, online]);

  const filtered = allMatches.filter((m) => {
    if (filter === 'mistakes') return m.mistakes > 0;
    if (filter === 'bot') return m.source === 'bot';
    if (filter === 'online') return m.source === 'online';
    return true;
  });

  if (selected) {
    const rounds =
      selected.source === 'bot' ? selected.botMatch?.rounds ?? [] : detail?.rounds ?? [];
    const shown = onlyMistakes ? rounds.filter((r) => !r.myCorrect) : rounds;
    const outcome = OUTCOME_META[selected.outcome];
    const correctCount = rounds.filter((r) => r.myCorrect).length;
    const accuracyPct = rounds.length > 0 ? Math.round((correctCount / rounds.length) * 100) : null;
    const timedMs = rounds
      .map((r) => r.myElapsedMs)
      .filter((ms): ms is number => typeof ms === 'number' && Number.isFinite(ms));
    const avgMs = timedMs.length > 0 ? timedMs.reduce((a, b) => a + b, 0) / timedMs.length : null;
    const mistakeIds = [...new Set(
      rounds
        .filter((r) => !r.myCorrect && typeof r.formulaId === 'string' && r.formulaId)
        .map((r) => r.formulaId as string),
    )];
    const roundBadge = (r: (typeof rounds)[number]) => {
      if (r.myCorrect && typeof r.myElapsedMs === 'number' && r.myElapsedMs > 0 && r.myElapsedMs <= 2500) {
        return { label: 'Блискуче', cls: 'border-mark/50 bg-mark/15 text-mark', brilliant: true };
      }
      if (r.myCorrect) {
        return { label: 'Правильно', cls: 'border-good/40 bg-good/10 text-good', brilliant: false };
      }
      if (!r.myChoice) {
        return { label: 'Час вийшов', cls: 'border-warn/40 bg-warn/10 text-warn', brilliant: false };
      }
      return { label: 'Помилка', cls: 'border-bad/40 bg-bad/10 text-bad', brilliant: false };
    };

    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            className="ui-btn ui-btn-secondary text-sm"
            onClick={() => {
              setSelected(null);
              setOnlyMistakes(false);
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            До списку матчів
          </button>
          {selected.botMatch && onRematchBot && (
            <button
              type="button"
              className="ui-btn ui-btn-gold text-sm"
              onClick={() => {
                const m = selected.botMatch!;
                onRematchBot(m.format, m.topic, m.difficulty, m.botId);
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Реванш · {selected.opponentName}
            </button>
          )}
        </div>

        <header className="ui-panel flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
              <span className="ui-tag">{labelFormat(selected.format)}</span>
              <span className="ui-tag">{labelTopic(selected.topic)}</span>
              <span className="ui-tag">
                {selected.source === 'bot' ? 'Бот' : 'Онлайн'}
                {selected.opponentRating ? ` · ${selected.opponentRating}` : ''}
              </span>
              <span>{fmtDate(selected.playedAt)}</span>
            </div>
            <h2 className="ui-title mt-2 text-2xl">
              Ви проти {selected.opponentName}
            </h2>
          </div>
          <div className="text-right">
            <span className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${outcome.cls}`}>
              {outcome.label}
            </span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {selected.myScore} : {selected.theirScore}
            </p>
            {selected.delta !== null && (
              <p className="font-mono text-xs text-mark tabular-nums">
                Elo {selected.delta > 0 ? `+${selected.delta}` : selected.delta}
              </p>
            )}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="ui-choice"
              aria-pressed={!onlyMistakes}
              onClick={() => setOnlyMistakes(false)}
            >
              Усі питання · {rounds.length}
            </button>
            <button
              type="button"
              className="ui-choice"
              aria-pressed={onlyMistakes}
              onClick={() => setOnlyMistakes(true)}
            >
              Де я помилився · {rounds.filter((r) => !r.myCorrect).length}
            </button>
          </div>
          {mistakeIds.length > 0 && onPracticeMistakes && (
            <button
              type="button"
              data-testid="practice-mistakes-btn"
              className="ui-btn ui-btn-gold text-sm"
              onClick={() => onPracticeMistakes(mistakeIds)}
            >
              <Target size={15} aria-hidden="true" />
              Відпрацювати помилки · {mistakeIds.length}
            </button>
          )}
        </div>

        {rounds.length > 0 && (
          <dl className="grid grid-cols-3 gap-2.5">
            <div className="ui-panel p-3 text-center">
              <dt className="ui-label">Точність матчу</dt>
              <dd className="mt-0.5 text-xl font-bold text-mark tabular-nums">
                {accuracyPct === null ? '—' : `${accuracyPct}%`}
              </dd>
            </div>
            <div className="ui-panel p-3 text-center">
              <dt className="ui-label">Сер. час</dt>
              <dd className="mt-0.5 text-xl font-bold tabular-nums">{fmtTime(avgMs)}</dd>
            </div>
            <div className="ui-panel p-3 text-center">
              <dt className="ui-label">Помилок</dt>
              <dd className="mt-0.5 text-xl font-bold text-bad tabular-nums">
                {rounds.length - correctCount}
              </dd>
            </div>
          </dl>
        )}

        {loadingDetail ? (
          <p className="ui-panel p-6 text-center text-sm text-ink-2">Завантажуємо розбір матчу…</p>
        ) : shown.length === 0 ? (
          <p className="ui-panel p-6 text-center text-sm text-ink-2">
            {onlyMistakes ? 'У цьому матчі немає жодної помилки!' : 'Детальні відповіді для цього матчу не збереглися.'}
          </p>
        ) : (
          <ol className="space-y-3">
            {shown.map((r) => (
              <li key={r.index} className="ui-panel space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="font-mono text-xs text-ink-3">Питання {r.index + 1}</span>
                    <div className="mt-0.5 text-base font-semibold">
                      <BattleMath text={r.stem} />
                    </div>
                  </div>
                  {(() => {
                    const badge = roundBadge(r);
                    return (
                      <span
                        className={
                          'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ' +
                          badge.cls
                        }
                      >
                        {badge.brilliant ? (
                          <Sparkles size={12} />
                        ) : r.myCorrect ? (
                          <Check size={13} />
                        ) : (
                          <X size={13} />
                        )}
                        {badge.label}
                      </span>
                    );
                  })()}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div
                    className={
                      'rounded-lg border p-3 text-sm ' +
                      (r.myCorrect
                        ? 'border-good/35 bg-good/5'
                        : 'border-bad/35 bg-bad/5')
                    }
                  >
                    <div className="mb-1 flex items-center justify-between gap-1 text-xs text-ink-2">
                      <span>Ваша відповідь</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock3 size={11} />
                        {fmtTime(r.myElapsedMs)}
                      </span>
                    </div>
                    <div className="font-medium [overflow-wrap:anywhere]">
                      <BattleMath text={r.myChoice ?? 'Час вичерпано'} />
                    </div>
                  </div>

                  <div
                    className={
                      'rounded-lg border p-3 text-sm ' +
                      (r.theirCorrect === null
                        ? 'border-hair bg-well'
                        : r.theirCorrect
                          ? 'border-good/25 bg-well'
                          : 'border-bad/25 bg-well')
                    }
                  >
                    <div className="mb-1 flex items-center justify-between gap-1 text-xs text-ink-2">
                      <span className="truncate">{selected.opponentName}</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock3 size={11} />
                        {fmtTime(r.theirElapsedMs)}
                      </span>
                    </div>
                    <div className="font-medium [overflow-wrap:anywhere]">
                      {r.theirChoice ? (
                        <BattleMath text={r.theirChoice} />
                      ) : r.theirCorrect === null ? (
                        <span className="text-ink-3">Не встиг</span>
                      ) : (
                        <span className="text-ink-3">Час вичерпано</span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-good/30 bg-sheet-2 p-3 text-sm">
                    <div className="mb-1 text-xs text-good">Правильна відповідь</div>
                    <div className="font-medium [overflow-wrap:anywhere]">
                      <BattleMath text={r.expected} />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['all', 'Усі'],
            ['mistakes', 'З помилками'],
            ['bot', 'Боти'],
            ['online', 'Онлайн'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            data-testid={`history-filter-${key}`}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className="ui-choice text-sm"
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="ui-panel p-8 text-center text-sm text-ink-2">
          Поки що тут порожньо. Зіграйте дуель із ботом або онлайн — тут з’явиться повний розбір ваших помилок і відповідей суперника.
        </div>
      ) : (
        <ul className="divide-y divide-hair overflow-hidden rounded-2xl border border-hair bg-sheet">
          {filtered.map((m) => {
            const outcome = OUTCOME_META[m.outcome];
            return (
              <li key={m.id}>
                <button
                  type="button"
                  data-testid="history-row"
                  onClick={() => {
                    setDetail(null);
                    setLoadingDetail(m.source === 'online');
                    setSelected(m);
                  }}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-sheet-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hair bg-well text-ink-2"
                      aria-hidden="true"
                    >
                      {m.source === 'bot' ? <Bot size={18} /> : <Swords size={18} />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold text-ink">
                          {m.opponentName}
                        </span>
                        {m.opponentRating && (
                          <span className="font-mono text-xs text-mark tabular-nums">
                            {m.opponentRating}
                          </span>
                        )}
                        <span className="text-xs text-ink-3">
                          {labelFormat(m.format)} · {labelTopic(m.topic)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-ink-2">
                        {fmtDate(m.playedAt)} · помилок: {m.mistakes} з {m.answered}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${outcome.cls}`}>
                      {outcome.label}
                    </span>
                    <span className="font-mono text-base font-bold tabular-nums">
                      {m.myScore}:{m.theirScore}
                    </span>
                    {m.delta !== null && (
                      <span className="min-w-[3.2rem] text-right font-mono text-xs text-mark tabular-nums">
                        {m.delta > 0 ? `+${m.delta}` : m.delta}
                      </span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
