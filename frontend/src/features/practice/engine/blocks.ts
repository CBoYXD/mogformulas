import { answerKey } from '../../../engine/formulaContract';
import type { Rng } from '../../../engine/prng';
import type { FormulaItem } from '../../../types/curriculum';

const relation = /^(?:=|<|>|\\(?:ge|le|ne|iff|Rightarrow|parallel|perp)(?![A-Za-z]))$/;
const operation = /^(?:\+|-|\\pm|\\cdot)$/;
// Clause punctuation belongs to the line, never to an answer tile. Otherwise
// two visually identical statements can differ only by an invisible spacing command.
export const isSeparator = (part: string) => part.startsWith(',');

const isSign = (s: string) => relation.test(s) || operation.test(s);

/** Keep fractions, radicals, groups, systems and paired delimiters as independently
 * renderable tiles. The student's source is the complete displayed statement, not
 * lhs + "=" + rhsTokens (the catalogue also has inequalities and implications). */
export function formulaBlocks(latex: string): string[] {
  const cuts: { at: number; symbol: string }[] = [];
  const pattern =
    /\\(?:begin|end)\{[^{}]+\}|\\(?:left|right)(?![A-Za-z])|,\s*\\(?:;|q?quad(?![A-Za-z]))|\\[A-Za-z]+|\\.|[{}()[\]=<>+-]/g;
  let depth = 0;
  for (const match of latex.matchAll(pattern)) {
    const symbol = match[0];
    if (symbol.startsWith('\\begin') || symbol === '\\left' || '{(['.includes(symbol)) depth++;
    else if (symbol.startsWith('\\end') || symbol === '\\right' || '})]'.includes(symbol)) depth--;
    else if (!depth && (isSign(symbol) || symbol.startsWith(',')))
      cuts.push({ at: match.index, symbol });
  }

  // An implication's hypotheses form one meaningful piece. On long statements only
  // split the main relations, so the complete answer still fits a small screen.
  const links = cuts.filter(({ symbol }) => symbol === '\\Rightarrow' || symbol === '\\iff');
  const main = cuts.filter(
    ({ symbol }) =>
      symbol.startsWith(',') ||
      (links.length ? symbol === '\\Rightarrow' || symbol === '\\iff' : relation.test(symbol)),
  );
  const separators = links.length || cuts.length > 4 ? main : cuts;
  const parts: string[] = [];
  let start = 0;
  for (const { at, symbol } of separators) {
    const before = latex.slice(start, at).trim();
    if (!before || /(?:\^|_|\\not)$/.test(before)) continue;
    parts.push(before, symbol);
    start = at + symbol.length;
  }
  const tail = latex.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

export interface BlockTask {
  parts: string[];
  /** Ordered positions to reconstruct, using tile indices so repeated signs stay usable. */
  gaps: number[];
  tiles: string[];
}

function chooseGaps(parts: string[], count: number | 'all', rng: Rng) {
  const indices = parts.map((_, i) => i).filter((i) => !isSeparator(parts[i]));
  if (count === 'all') return indices;
  const meaningful = indices.filter((i) => !isSign(parts[i]));
  const first = rng.pick(meaningful);
  const second = rng.pick(indices.filter((i) => i !== first && !relation.test(parts[i])));
  return count === 1 ? [first] : [first, second].sort((a, b) => a - b);
}

export function makeBlocks(
  card: FormulaItem,
  mode: 'builder' | 'missing',
  holes: 1 | 2,
  rng: Rng,
  earlier: string[] = [],
  alternativesFrom: FormulaItem[] = [],
): BlockTask {
  const parts = formulaBlocks(card.latex);
  const gaps = chooseGaps(parts, mode === 'builder' ? 'all' : holes, rng);
  const correct = gaps.map((i) => parts[i]);
  const seen = new Set(parts.map(answerKey));
  const extras: string[] = [];
  // Previous answers are untrusted. They can reorder the authored distractors
  // but must never inject arbitrary text, user input or an equivalent answer.
  const preferences = new Set(
    earlier.flatMap((text) => [text, ...formulaBlocks(text)]).map(answerKey),
  );
  const plausible = (part: string) =>
    !isSeparator(part) &&
    !relation.test(part) &&
    (mode === 'builder' || correct.some((c) => isSign(c) === isSign(part)));
  const wrong = formulaBlocks(card.wrongLatex).filter(plausible);
  const related = alternativesFrom.flatMap((c) => {
    const tokens = formulaBlocks(c.latex);
    const samePositions = gaps
      .map((i) => tokens[i])
      .filter(Boolean)
      .filter(plausible);
    return [...samePositions, ...tokens.filter(plausible)];
  });
  const alternatives = [
    ...rng.shuffle(wrong),
    ...related,
    ...rng.shuffle(['+', '-', '\\cdot', '2', '3', '\\frac{1}{2}', '\\pi', 'x^2']),
  ].sort((a, b) => Number(preferences.has(answerKey(b))) - Number(preferences.has(answerKey(a))));
  for (const part of alternatives) {
    const key = answerKey(part);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    extras.push(part);
    if (extras.length === (mode === 'builder' ? 2 : 3)) break;
  }
  const tiles = rng.shuffle([...correct, ...extras]);
  // Never hand over a solved construction just by taking the first N tiles.
  const task = { parts, gaps, tiles };
  const first = assembled(
    task,
    gaps.map((_, i) => i),
  );
  if (first && correctBlocks(task, first)) tiles.unshift(tiles.pop()!);
  return task;
}

export function assembled(task: BlockTask, chosen: number[]): string[] | null {
  if (chosen.length !== task.gaps.length || new Set(chosen).size !== chosen.length) return null;
  const parts = [...task.parts];
  for (const [i, index] of chosen.entries()) {
    if (!Number.isInteger(index) || !task.tiles[index]) return null;
    parts[task.gaps[i]] = task.tiles[index];
  }
  return parts;
}

export function correctBlocks(task: BlockTask, assembledParts: string[]): boolean {
  if (assembledParts.length !== task.parts.length) return false;
  if (task.parts.every((part, i) => assembledParts[i] === part)) return true;
  if (task.gaps.length !== task.parts.filter((part) => !isSeparator(part)).length) return false;

  // A builder accepts reordered terms, equality chains and independent hypotheses.
  // Only use those transformations with the original multiset of pieces.
  const sorted = [...task.parts].sort();
  if ([...assembledParts].sort().some((part, i) => part !== sorted[i])) return false;
  if (
    assembledParts.some(
      (part, i) =>
        isSign(part) &&
        (i === 0 ||
          i === assembledParts.length - 1 ||
          isSign(assembledParts[i - 1]) ||
          isSeparator(assembledParts[i - 1]) ||
          isSeparator(assembledParts[i + 1])),
    )
  )
    return false;
  return statementKey(task.parts) === statementKey(assembledParts);
}

function splitParts(parts: string[], boundary: (part: string) => boolean) {
  const groups: string[][] = [[]];
  for (const part of parts) {
    if (boundary(part)) groups.push([]);
    else groups[groups.length - 1].push(part);
  }
  return groups;
}

// Keep the sign attached when moving a whole summand. Both a² − 2ab + b²
// and a² + b² − 2ab are standard expansions of the square of a difference.
function sumKey(parts: string[]) {
  const terms: string[] = [];
  let sign = '+';
  let start = 0;
  for (let i = 0; i <= parts.length; i++) {
    if (i !== parts.length && parts[i] !== '+' && parts[i] !== '-') continue;
    terms.push(sign + answerKey(parts.slice(start, i).join(' ')));
    sign = parts[i];
    start = i + 1;
  }
  return terms.sort().join('|');
}

function equalityKey(parts: string[]) {
  if (parts.some((part) => relation.test(part) && part !== '=')) return parts.join(' ');
  return splitParts(parts, (part) => part === '=')
    .map(sumKey)
    .sort()
    .join('=');
}

function statementKey(parts: string[]) {
  const isArrow = (part: string) => part === '\\Rightarrow' || part === '\\iff';
  const groups = splitParts(parts, isArrow).map((group) =>
    splitParts(group, isSeparator).map(equalityKey).sort(),
  );
  return JSON.stringify([parts.filter(isArrow), groups]);
}
