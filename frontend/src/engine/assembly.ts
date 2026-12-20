import { answerKey } from './formulaContract';

/** Accept reordering whole summands and the two factors of sin(2α).
 * Keep signs, argument boundaries and all supplied blocks intact. */
export function matchesAssembly(chosen: string[], expected: string[], ordered = true) {
  if (chosen.length !== expected.length) return false;
  if (chosen.every((part, i) => part === expected[i])) return true;
  const sorted = [...expected].sort();
  if (![...chosen].sort().every((part, i) => part === sorted[i])) return false;
  if (!ordered) return true;
  if (
    expected.length === 3 &&
    expected[0] === '2' &&
    expected[1] === '\\sin\\alpha' &&
    expected[2] === '\\cos\\alpha' &&
    chosen[0] === '2'
  )
    return true;
  return answerKey(chosen.join(' ')) === answerKey(expected.join(' '));
}
