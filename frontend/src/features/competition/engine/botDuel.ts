import { CORE_FORMULAS } from '../../../data/curatedCatalog';
import { createRng } from '../../../engine/prng';
import { quizCard } from '../../../engine/games/engine';
import type { BattleFormat, BattleView, DuelTopic } from '../../../types/battle';
import type { FormulaItem, ModeDifficulty } from '../../../types/curriculum';
import { DIFFICULTY_META } from './formats';

export type BotId = 'timi' | 'olenka' | 'maksym' | 'sofiia' | 'artem' | 'newton';

export interface BotProfile {
  id: BotId;
  name: string;
  initials: string;
  tier: string;
  elo: number;
  color: string;
  tagline: string;
  specialty: string;
  winQuote: string;
  loseQuote: string;
  difficulty: ModeDifficulty;
  accuracy: number;
  minMs: number;
  maxMs: number;
}

export const BOT_ROSTER: BotProfile[] = [
  {
    id: 'timi',
    name: 'Тимі',
    initials: 'Т',
    tier: 'Новачок',
    elo: 800,
    color: '#64748b',
    tagline: 'Тільки вчить базові формули',
    specialty: 'Базова алгебра',
    winQuote: 'Ого, я реально переміг? Реванш!',
    loseQuote: 'Класна гра! Піду повторю конспекти.',
    difficulty: 'easy',
    accuracy: 0.45,
    minMs: 5200,
    maxMs: 9800,
  },
  {
    id: 'olenka',
    name: 'Оленка',
    initials: 'О',
    tier: 'Учень',
    elo: 1000,
    color: '#38bdf8',
    tagline: 'Рівна гра, інколи плутає знаки',
    specialty: 'Геометрія',
    winQuote: 'Головне — не плутати мінуси!',
    loseQuote: 'Швидко ти! Наступного разу не відпущу.',
    difficulty: 'easy',
    accuracy: 0.6,
    minMs: 3900,
    maxMs: 7600,
  },
  {
    id: 'maksym',
    name: 'Максим',
    initials: 'М',
    tier: 'Знавець',
    elo: 1200,
    color: '#34d399',
    tagline: 'Впевнено тримає шкільний курс',
    specialty: 'Мікс НМТ',
    winQuote: 'Стабільність вирішує. Ще партію?',
    loseQuote: 'Чиста перемога. Тримай темп!',
    difficulty: 'medium',
    accuracy: 0.72,
    minMs: 2800,
    maxMs: 5900,
  },
  {
    id: 'sofiia',
    name: 'Софія',
    initials: 'С',
    tier: 'Експерт',
    elo: 1450,
    color: '#a78bfa',
    tagline: 'Швидка в алгебрі та фізиці',
    specialty: 'Тригонометрія',
    winQuote: 'Бачиш формулу — не вагайся.',
    loseQuote: 'Браво! У тригонометрії ти сильний.',
    difficulty: 'medium',
    accuracy: 0.83,
    minMs: 2100,
    maxMs: 4500,
  },
  {
    id: 'artem',
    name: 'Артем',
    initials: 'А',
    tier: 'Майстер',
    elo: 1700,
    color: '#f59e0b',
    tagline: 'Майже не помиляється, тисне темпом',
    specialty: 'Фізика',
    winQuote: 'Повільний темп — гарантований програш.',
    loseQuote: 'Повага! Не встиг навіть зреагувати.',
    difficulty: 'hard',
    accuracy: 0.91,
    minMs: 1400,
    maxMs: 3200,
  },
  {
    id: 'newton',
    name: 'Ньютон',
    initials: 'Н',
    tier: 'Гросмейстер',
    elo: 2000,
    color: '#fb7185',
    tagline: 'Миттєва реакція і жорсткий пресинг',
    specialty: 'Інтеграли й механіка',
    winQuote: 'Яблуко падає швидше, ніж ти рахуєш.',
    loseQuote: 'Непогано. Може, ти справді вивів закон?',
    difficulty: 'hard',
    accuracy: 0.96,
    minMs: 900,
    maxMs: 2100,
  },
];

export function getBotProfile(id?: BotId, fallbackDifficulty: ModeDifficulty = 'medium'): BotProfile {
  if (id) {
    const found = BOT_ROSTER.find((b) => b.id === id);
    if (found) return found;
  }
  if (fallbackDifficulty === 'easy') return BOT_ROSTER[1];
  if (fallbackDifficulty === 'hard') return BOT_ROSTER[4];
  return BOT_ROSTER[2];
}

export interface BotConfig {
  botId?: BotId;
  format: BattleFormat;
  topic: DuelTopic;
  difficulty: ModeDifficulty;
  playerName: string;
  playerRating: number;
}

export interface RecordedRound {
  index: number;
  stem: string;
  expected: string;
  formulaId: string | null;
  myChoice: string | null;
  myCorrect: boolean;
  myElapsedMs: number | null;
  theirChoice: string | null;
  theirCorrect: boolean | null;
  theirElapsedMs: number | null;
}

interface BotQuestion {
  id: string;
  formulaId: string;
  stem: string;
  choices: { id: string; label: string }[];
  correctId: string;
}

const BLITZ_MS = 60_000;
const REVEAL_MS = 2_000;
const BATTLE_HP = 5;

function poolForTopic(topic: DuelTopic): FormulaItem[] {
  const filtered = CORE_FORMULAS.filter((f) => {
    switch (topic) {
      case 'all':
      case 'formulas':
        return true;
      case 'math':
        return f.subject === 'math';
      case 'physics':
        return f.subject === 'physics';
      case 'trigonometry':
        return f.topicId.includes('trig');
      case 'integrals':
        return f.topicId.includes('integ') || f.topicId.includes('calc');
      case 'algebra':
        return f.topicId.startsWith('alg-');
      case 'geometry':
        return f.topicId.startsWith('geo-');
      case 'mechanics':
        return f.topicId.startsWith('phy-mech');
      case 'thermo_electro':
        return f.topicId.startsWith('phy-therm') || f.topicId.startsWith('phy-el');
    }
  });
  return filtered.length >= 6 ? filtered : CORE_FORMULAS;
}

function wrapMath(expr: string): string {
  const trimmed = expr.trim();
  if (!trimmed || trimmed.includes('$')) return trimmed;
  return `$${trimmed}$`;
}

export function buildBotDeck(seed: number, format: BattleFormat, topic: DuelTopic): BotQuestion[] {
  const count = format === 'blitz' ? 40 : format === 'battle' ? 12 : 8;
  const pool = poolForTopic(topic);
  return Array.from({ length: count }, (_, index) => {
    const card = quizCard(pool, seed, index, 'blitz');
    const stem = card.premise
      ? `${card.title}: ${wrapMath(card.premise + ' \\;\\dots')}`
      : card.title;
    const choices = card.options.map((opt, slot) => ({
      id: `q${index}-c${slot}`,
      label: wrapMath(opt),
    }));
    const correctSlot = card.options.indexOf(card.correct);
    return {
      id: `bot-${seed}-${index}`,
      formulaId: card.formula.id,
      stem,
      choices,
      correctId: choices[Math.max(0, correctSlot)].id,
    };
  });
}

export interface BotEngineState {
  config: BotConfig;
  bot: BotProfile;
  seed: number;
  deck: BotQuestion[];
  startedAt: number;
  roundStartedAt: number;
  deadlineAt: number;
  revealUntil: number | null;
  roundIndex: number;
  youScore: number;
  botScore: number;
  youStreak: number;
  botStreak: number;
  youChoiceId: string | null;
  youElapsedMs: number | null;
  botChoiceId: string | null;
  botElapsedMs: number | null;
  botAnswerAt: number;
  blitzYouIndex: number;
  blitzYouAnswered: number;
  blitzBotAnswered: number;
  blitzBotPicks: Record<number, { choice: string; correct: boolean; elapsedMs: number }>;
  blitzLast: { correct: boolean; given: string; expected: string; at: number } | null;
  finished: boolean;
  reviews: NonNullable<BattleView['reviews']>;
  historyRounds: RecordedRound[];
}

function nextBotDelay(rng: ReturnType<typeof createRng>, bot: BotProfile): number {
  return Math.round(bot.minMs + rng.next() * (bot.maxMs - bot.minMs));
}

function pickBotChoice(
  q: BotQuestion,
  rng: ReturnType<typeof createRng>,
  bot: BotProfile,
): string {
  if (rng.next() < bot.accuracy) return q.correctId;
  const wrong = q.choices.filter((c) => c.id !== q.correctId);
  return wrong[Math.floor(rng.next() * wrong.length)]?.id ?? q.correctId;
}

export function createBotState(config: BotConfig, now: number, seed: number): BotEngineState {
  const bot = getBotProfile(config.botId, config.difficulty);
  const deck = buildBotDeck(seed, config.format, config.topic);
  const rng = createRng(seed ^ 0x51a7);
  const roundMs =
    config.format === 'blitz' ? BLITZ_MS : DIFFICULTY_META[config.difficulty].roundSec * 1000;
  return {
    config: { ...config, botId: bot.id },
    bot,
    seed,
    deck,
    startedAt: now,
    roundStartedAt: now,
    deadlineAt: now + roundMs,
    revealUntil: null,
    roundIndex: 0,
    youScore: 0,
    botScore: 0,
    youStreak: 0,
    botStreak: 0,
    youChoiceId: null,
    youElapsedMs: null,
    botChoiceId: null,
    botElapsedMs: null,
    botAnswerAt: now + nextBotDelay(rng, bot),
    blitzYouIndex: 0,
    blitzYouAnswered: 0,
    blitzBotAnswered: 0,
    blitzBotPicks: {},
    blitzLast: null,
    finished: false,
    reviews: [],
    historyRounds: [],
  };
}

export function tickBotState(state: BotEngineState, now: number): BotEngineState {
  if (state.finished) return state;
  const rng = createRng(state.seed + state.roundIndex * 31 + state.blitzBotAnswered * 17 + 7);
  if (state.config.format === 'blitz') {
    let next = state;
    if (now >= next.deadlineAt) {
      return {
        ...next,
        finished: true,
        historyRounds: next.historyRounds.map((r) => {
          const bp = next.blitzBotPicks[r.index];
          return bp
            ? {
                ...r,
                theirChoice: bp.choice,
                theirCorrect: bp.correct,
                theirElapsedMs: bp.elapsedMs,
              }
            : r;
        }),
      };
    }
    if (now >= next.botAnswerAt) {
      const idx = next.blitzBotAnswered;
      const q = next.deck[idx % next.deck.length];
      const botId = pickBotChoice(q, rng, next.bot);
      const correct = botId === q.correctId;
      const label = q.choices.find((c) => c.id === botId)?.label ?? '';
      const elapsedMs = nextBotDelay(rng, next.bot);
      next = {
        ...next,
        blitzBotAnswered: idx + 1,
        botScore: next.botScore + (correct ? 1 : 0),
        botStreak: correct ? next.botStreak + 1 : 0,
        blitzBotPicks: { ...next.blitzBotPicks, [idx]: { choice: label, correct, elapsedMs } },
        botAnswerAt: now + elapsedMs,
      };
    }
    return next;
  }

  if (state.revealUntil !== null) {
    if (now < state.revealUntil) return state;
    const nextIdx = state.roundIndex + 1;
    const battleOver =
      state.config.format === 'battle' && Math.max(state.youScore, state.botScore) >= BATTLE_HP;
    if (battleOver || nextIdx >= state.deck.length) {
      return { ...state, finished: true, revealUntil: null };
    }
    const roundMs = DIFFICULTY_META[state.config.difficulty].roundSec * 1000;
    const nextRng = createRng(state.seed + nextIdx * 97);
    return {
      ...state,
      roundIndex: nextIdx,
      roundStartedAt: now,
      deadlineAt: now + roundMs,
      revealUntil: null,
      youChoiceId: null,
      youElapsedMs: null,
      botChoiceId: null,
      botElapsedMs: null,
      botAnswerAt: now + nextBotDelay(nextRng, state.bot),
    };
  }

  let next = state;
  if (next.botChoiceId === null && now >= next.botAnswerAt) {
    const q = next.deck[next.roundIndex];
    next = {
      ...next,
      botChoiceId: pickBotChoice(q, rng, next.bot),
      botElapsedMs: Math.max(0, now - next.roundStartedAt),
    };
  }

  if (next.botChoiceId !== null && next.youChoiceId !== null) {
    return closeBotRound(next, now);
  }
  if (now >= next.deadlineAt) {
    return closeBotRound(next, now);
  }
  return next;
}

export function answerBotState(state: BotEngineState, choiceId: string, now: number): BotEngineState {
  if (state.finished) return state;
  if (state.config.format === 'blitz') {
    if (now >= state.deadlineAt) return { ...state, finished: true };
    const idx = state.blitzYouIndex;
    const q = state.deck[idx % state.deck.length];
    const choice = q.choices.find((c) => c.id === choiceId);
    const expected = q.choices.find((c) => c.id === q.correctId);
    if (!choice || !expected) return state;
    const correct = choiceId === q.correctId;
    const elapsedMs = Math.max(0, now - state.roundStartedAt);
    const bp = state.blitzBotPicks[idx];
    return {
      ...state,
      roundStartedAt: now,
      blitzYouIndex: idx + 1,
      blitzYouAnswered: state.blitzYouAnswered + 1,
      youScore: state.youScore + (correct ? 1 : 0),
      youStreak: correct ? state.youStreak + 1 : 0,
      blitzLast: { correct, given: choice.label, expected: expected.label, at: now },
      reviews: [
        ...state.reviews,
        {
          stem: q.stem,
          given: choice.label,
          expected: expected.label,
          elapsedMs,
          formulaId: q.formulaId,
        },
      ],
      historyRounds: [
        ...state.historyRounds,
        {
          index: idx,
          stem: q.stem,
          expected: expected.label,
          formulaId: q.formulaId,
          myChoice: choice.label,
          myCorrect: correct,
          myElapsedMs: elapsedMs,
          theirChoice: bp?.choice ?? null,
          theirCorrect: bp?.correct ?? null,
          theirElapsedMs: bp?.elapsedMs ?? null,
        },
      ],
    };
  }

  if (state.revealUntil !== null || state.youChoiceId !== null || now >= state.deadlineAt) {
    return state;
  }
  const updated: BotEngineState = {
    ...state,
    youChoiceId: choiceId,
    youElapsedMs: Math.max(0, now - state.roundStartedAt),
  };
  if (updated.botChoiceId !== null) {
    return closeBotRound(updated, now);
  }
  return updated;
}

function closeBotRound(state: BotEngineState, now: number): BotEngineState {
  const q = state.deck[state.roundIndex];
  const youCorrect = state.youChoiceId === q.correctId;
  const botCorrect = state.botChoiceId === q.correctId;
  const youPts =
    state.config.format === 'battle'
      ? youCorrect
        ? state.youStreak % 3 === 2
          ? 2
          : 1
        : 0
      : youCorrect
        ? 100
        : 0;
  const botPts =
    state.config.format === 'battle'
      ? botCorrect
        ? state.botStreak % 3 === 2
          ? 2
          : 1
        : 0
      : botCorrect
        ? 100
        : 0;
  const givenLabel = q.choices.find((c) => c.id === state.youChoiceId)?.label ?? null;
  const botLabel = q.choices.find((c) => c.id === state.botChoiceId)?.label ?? null;
  const expectedLabel = q.choices.find((c) => c.id === q.correctId)?.label ?? '';
  const roundMs = DIFFICULTY_META[state.config.difficulty].roundSec * 1000;
  return {
    ...state,
    youScore: state.youScore + youPts,
    botScore: state.botScore + botPts,
    youStreak: youCorrect ? state.youStreak + 1 : 0,
    botStreak: botCorrect ? state.botStreak + 1 : 0,
    revealUntil: now + REVEAL_MS,
    reviews: [
      ...state.reviews,
      {
        stem: q.stem,
        given: givenLabel,
        expected: expectedLabel,
        elapsedMs: state.youElapsedMs ?? roundMs,
        formulaId: q.formulaId,
      },
    ],
    historyRounds: [
      ...state.historyRounds,
      {
        index: state.roundIndex,
        stem: q.stem,
        expected: expectedLabel,
        formulaId: q.formulaId,
        myChoice: givenLabel,
        myCorrect: youCorrect,
        myElapsedMs: state.youElapsedMs ?? roundMs,
        theirChoice: botLabel,
        theirCorrect: state.botChoiceId !== null ? botCorrect : false,
        theirElapsedMs: state.botElapsedMs ?? roundMs,
      },
    ],
  };
}

export function botBattleView(state: BotEngineState, now: number): BattleView {
  const { bot } = state;
  const isBlitz = state.config.format === 'blitz';
  const q = state.deck[(isBlitz ? state.blitzYouIndex : state.roundIndex) % state.deck.length];
  const revealed = !isBlitz && state.revealUntil !== null;
  const winner =
    state.youScore === state.botScore ? null : state.youScore > state.botScore ? 'alpha' : 'omega';
  const seats = [
    {
      seatIndex: 0,
      callsign: state.config.playerName,
      teamId: 'alpha' as const,
      tierKey: 'scholar',
      tierName: 'Гравець',
      ratingPoints: state.config.playerRating,
      ready: true,
      connected: true,
      isHost: true,
      isYou: true,
      score: state.youScore,
      streak: state.youStreak,
      answered: isBlitz ? state.blitzYouAnswered : 0,
    },
    {
      seatIndex: 1,
      callsign: `${bot.name} (${bot.elo})`,
      teamId: 'omega' as const,
      tierKey: bot.id,
      tierName: bot.tier,
      ratingPoints: bot.elo,
      ready: true,
      connected: true,
      isHost: false,
      isYou: false,
      score: state.botScore,
      streak: state.botStreak,
      answered: isBlitz ? state.blitzBotAnswered : 0,
    },
  ];
  return {
    roomCode: 'BOT',
    seed: state.seed,
    format: state.config.format,
    mode: 'classic',
    topic: state.config.topic,
    difficulty: state.config.difficulty,
    settings: {
      kind: 'bot',
      seconds: isBlitz ? 60 : DIFFICULTY_META[state.config.difficulty].roundSec,
      rounds: isBlitz ? 40 : state.deck.length,
      formulaIds: [],
      ranked: false,
    },
    eloMultiplier: 0,
    origin: 'friend',
    status: state.finished ? 'finished' : 'playing',
    cancelReason: null,
    seats,
    teams: [
      { id: 'alpha', name: 'Ви', colorHex: '#f59e0b', bgClass: 'bg-amber-500', score: state.youScore, seatCount: 1 },
      { id: 'omega', name: bot.name, colorHex: bot.color, bgClass: 'bg-slate-500', score: state.botScore, seatCount: 1 },
    ],
    round: state.finished
      ? null
      : {
          index: isBlitz ? state.blitzYouIndex : state.roundIndex,
          total: state.deck.length,
          id: q.id,
          stem: q.stem,
          choices: q.choices,
          deadlineInMs: Math.max(0, (revealed ? state.revealUntil! : state.deadlineAt) - now),
          revealed,
          correctChoiceId: revealed ? q.correctId : null,
          myChoiceId: isBlitz ? null : state.youChoiceId,
          seatAnswers: isBlitz
            ? []
            : [
                {
                  seatIndex: 0,
                  answered: state.youChoiceId !== null,
                  correct: revealed ? state.youChoiceId === q.correctId : null,
                  points: revealed
                    ? state.youChoiceId === q.correctId
                      ? state.config.format === 'battle'
                        ? 1
                        : 100
                      : 0
                    : null,
                  elapsedMs: revealed ? state.youElapsedMs : null,
                },
                {
                  seatIndex: 1,
                  answered: state.botChoiceId !== null,
                  correct: revealed ? state.botChoiceId === q.correctId : null,
                  points: revealed
                    ? state.botChoiceId === q.correctId
                      ? state.config.format === 'battle'
                        ? 1
                        : 100
                      : 0
                    : null,
                  elapsedMs: revealed ? state.botElapsedMs : null,
                },
              ],
        },
    blitz:
      isBlitz && !state.finished
        ? {
            deadlineInMs: Math.max(0, state.deadlineAt - now),
            answered: state.blitzYouAnswered,
            correct: state.youScore,
            last: state.blitzLast
              ? {
                  correct: state.blitzLast.correct,
                  given: state.blitzLast.given,
                  expected: state.blitzLast.expected,
                  ageMs: Math.max(0, now - state.blitzLast.at),
                }
              : null,
          }
        : null,
    result: state.finished
      ? {
          winnerTeamId: winner,
          seats: seats.map((s) => ({
            seatIndex: s.seatIndex,
            teamId: s.teamId,
            score: s.score,
            ratingDelta: 0,
            ratingAfter: s.ratingPoints,
          })),
        }
      : null,
    reviews: state.finished ? state.reviews : [],
    deadlineInMs: null,
    settleRetryable: false,
    youSeatIndex: 0,
    serverNow: now,
  };
}
