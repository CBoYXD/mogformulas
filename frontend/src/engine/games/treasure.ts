import type { FormulaItem, SrsMap } from '../../types/curriculum';
import { answerKey } from '../formulaContract';
import { createRng } from '../prng';
import { quizCard, type QuizCard } from './engine';
import { CATCH_MS, collectLoot, createDrops, type LootDrop, type LootState } from './loot';

export const TREASURE_MS = 120_000;
export const TREASURE_GOAL = 3;
const HIT_MS = 450;
const MISS_MS = 1_100;
const RETRY_GAP = 3;

interface Retry {
  formula: FormulaItem;
  after: number;
  slot: number;
}

export interface TreasureReplay {
  waiting: string[];
  lastId?: string;
}

interface Miss {
  card: QuizCard;
  picks: string[];
  fixed: boolean;
}

export type TreasureState = {
  misses: Miss[];
  seed: number;
  deck: FormulaItem[];
  history?: SrsMap;
  cursor: number;
  lastId?: string;
  retries: Retry[];
  retryAfter: number;
  retry: boolean;
  selected?: string;
  progress: number;
  answered: number;
  correct: number;
  waves: number;
  loot: LootState;
  drops: LootDrop[];
  /** Absolute times. Only collectLoot receives milliseconds relative to a wave. */
  phaseAt: number;
  phaseEnd: number;
  end: number;
} & ({ phase: 'question' | 'feedback'; card: QuizCard } | { phase: 'catch' | 'done'; card: null });

function uniqueCards(cards: FormulaItem[]) {
  const ids = new Set<string>();
  const statements = new Set<string>();
  // Related identities in one answer family can still be distinct lessons.
  return cards.filter((card) => {
    const key = answerKey(card.latex);
    if (ids.has(card.id) || statements.has(key)) return false;
    ids.add(card.id);
    statements.add(key);
    return true;
  });
}

export function treasureDeckSize(cards: FormulaItem[]): number {
  return uniqueCards(cards).length;
}

export function treasureReplay({ deck, cursor, lastId }: TreasureState): TreasureReplay {
  return { waiting: deck.slice(cursor).map((card) => card.id), lastId };
}

function buildDeck(cards: FormulaItem[], seed: number, replay?: TreasureReplay) {
  const rng = createRng(seed);
  const deck = rng.shuffle(uniqueCards(cards));
  if (!replay) return deck;
  // Preserve the unseen queue across consecutive games. Previously shown cards
  // stay shuffled behind it, even when an entire topic fits in one game.
  const waiting = new Map(replay.waiting.map((id, index) => [id, index]));
  const rank = (card: FormulaItem) => waiting.get(card.id) ?? waiting.size;
  deck.sort((a, b) => rank(a) - rank(b));
  if (deck.length > 1 && deck[0].id === replay.lastId) {
    const other = rng.int(1, deck.length - 1);
    [deck[0], deck[other]] = [deck[other], deck[0]];
  }
  return deck;
}

function finish(state: TreasureState, at: number): TreasureState {
  return {
    ...state,
    phase: 'done',
    phaseAt: at,
    phaseEnd: at,
    progress: state.phase === 'catch' ? 0 : state.progress,
    card: null,
    selected: undefined,
    retry: false,
    drops: [],
  };
}

function nextQuestion(state: TreasureState, at: number, now = at): TreasureState {
  const first = state.retries[0];
  const repeat =
    first && first.after <= state.answered && state.retryAfter <= state.answered
      ? first
      : undefined;
  const formula = repeat?.formula ?? state.deck[state.cursor];
  // Never pad a short deck with solved cards or back-to-back retries.
  if (!formula) return finish(state, at);
  // Waking after the deadline must not consume an unseen question from the next game.
  if (now >= state.end) return finish(state, state.end);

  const card = quizCard(
    state.deck,
    state.seed,
    state.answered,
    'treasure',
    false,
    formula,
    state.history,
  );
  // Keep fresh questions independent. Only a retry must differ from its own first slot.
  if (repeat && card.options[repeat.slot] === card.correct) {
    const rng = createRng(state.seed ^ Math.imul(state.answered + 1, 0x85ebca6b));
    const next = (repeat.slot + rng.int(1, card.options.length - 1)) % card.options.length;
    [card.options[repeat.slot], card.options[next]] = [
      card.options[next],
      card.options[repeat.slot],
    ];
  }

  return {
    ...state,
    phase: 'question',
    phaseAt: at,
    phaseEnd: state.end,
    card,
    selected: undefined,
    progress: state.phase === 'catch' ? 0 : state.progress,
    cursor: state.cursor + (repeat ? 0 : 1),
    lastId: formula.id,
    retry: Boolean(repeat),
    retries: repeat ? state.retries.slice(1) : state.retries,
    // At least one fresh question must be answered after a retry, even across waves.
    retryAfter: repeat ? state.answered + 2 : state.retryAfter,
  };
}

export function startTreasure(
  cards: FormulaItem[],
  seed: number,
  now: number,
  replay?: TreasureReplay,
  history?: SrsMap,
): TreasureState {
  const initial: TreasureState = {
    seed,
    history,
    deck: buildDeck(cards, seed, replay),
    cursor: 0,
    retries: [],
    misses: [],
    retryAfter: 0,
    retry: false,
    phase: 'done',
    card: null,
    progress: 0,
    answered: 0,
    correct: 0,
    waves: 0,
    loot: { score: 0, taken: [], boostUntilMs: 0 },
    drops: [],
    phaseAt: now,
    phaseEnd: now,
    end: now + TREASURE_MS,
  };
  return nextQuestion(initial, now);
}

function active(state: TreasureState, now: number) {
  return now >= state.phaseAt && now < state.phaseEnd;
}

function reviewedMisses(
  { card, retry, misses }: Extract<TreasureState, { card: QuizCard }>,
  option: string,
  hit: boolean,
): Miss[] {
  if (!retry) return hit ? misses : [...misses, { card, picks: [option], fixed: false }];
  return misses.map((miss) =>
    miss.card.formula.id === card.formula.id
      ? { ...miss, fixed: hit, picks: hit ? miss.picks : [...miss.picks, option] }
      : miss,
  );
}

export function treasureAnswer(state: TreasureState, option: string, now: number): TreasureState {
  if (state.phase !== 'question' || !active(state, now) || !state.card.options.includes(option))
    return state;

  const hit = option === state.card.correct;
  const answered = state.answered + 1;
  const retries =
    !hit && !state.retry
      ? [
          ...state.retries,
          {
            formula: state.card.formula,
            after: answered + RETRY_GAP,
            slot: state.card.options.indexOf(state.card.correct),
          },
        ]
      : state.retries;
  return {
    ...state,
    phase: 'feedback',
    phaseAt: now,
    phaseEnd: Math.min(state.end, now + (hit ? HIT_MS : MISS_MS)),
    selected: option,
    misses: reviewedMisses(state, option, hit),
    answered,
    correct: state.correct + Number(hit),
    progress: state.progress + Number(hit),
    retries,
  };
}

function startWave(state: TreasureState, at: number): TreasureState {
  return {
    ...state,
    phase: 'catch',
    phaseAt: at,
    phaseEnd: Math.min(state.end, at + CATCH_MS),
    waves: state.waves + 1,
    loot: { score: state.loot.score, taken: [], boostUntilMs: 0 },
    drops: createDrops(state.seed + Math.imul(state.waves + 1, 0x9e3779b1)),
    card: null,
    selected: undefined,
    retry: false,
  };
}

export function treasureTick(state: TreasureState, now: number): TreasureState {
  if (!Number.isFinite(now)) return state;
  // A tab may sleep through both feedback and a whole wave. Advance using
  // scheduled boundaries so a late callback can never grant extra catch time.
  while (state.phase !== 'done' && now >= state.phaseEnd) {
    const at = state.phaseEnd;
    if (at >= state.end) return finish(state, state.end);
    state =
      state.phase === 'feedback' && state.progress === TREASURE_GOAL
        ? startWave(state, at)
        : nextQuestion(state, at, now);
  }
  return state;
}

export function treasureCollect(state: TreasureState, id: string, now: number): TreasureState {
  if (state.phase !== 'catch' || !active(state, now)) return state;
  const loot = collectLoot(state.loot, state.drops, id, now - state.phaseAt);
  return loot === state.loot ? state : { ...state, loot };
}
