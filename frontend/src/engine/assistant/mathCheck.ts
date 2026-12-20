/** A small local expression grammar, independent of model replies. Each operation carries
 * both its value and its derivative, so we can test F'(x) = f(x) without finite differences.
 * A sample match is evidence, never a proof. No dynamic code or general-purpose evaluator. */

export type CheckKind = 'identity' | 'derivative' | 'integral';
type Dual = [value: number, slope: number];
type Compute = (x: number) => Dual;

const functions: Record<string, (a: Dual) => Dual> = {
  sin: ([a, d]) => [Math.sin(a), Math.cos(a) * d],
  cos: ([a, d]) => [Math.cos(a), -Math.sin(a) * d],
  tan: ([a, d]) =>
    Math.abs(Math.cos(a)) < 1e-12 ? [NaN, NaN] : [Math.tan(a), d / Math.cos(a) ** 2],
  cot: ([a, d]) =>
    Math.abs(Math.sin(a)) < 1e-12 ? [NaN, NaN] : [1 / Math.tan(a), -d / Math.sin(a) ** 2],
  ln: ([a, d]) => (a > 0 ? [Math.log(a), d / a] : [NaN, NaN]),
  exp: ([a, d]) => [Math.exp(a), Math.exp(a) * d],
  sqrt: ([a, d]) => [Math.sqrt(a), d / (2 * Math.sqrt(a))],
  abs: ([a, d]) => [Math.abs(a), a === 0 ? NaN : Math.sign(a) * d],
};

function combine(op: string, [a, d]: Dual, [b, e]: Dual): Dual {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return [NaN, NaN];
  if (op === '+') return [a + b, d + e];
  if (op === '-') return [a - b, d - e];
  if (op === '*') return [a * b, d * b + a * e];
  if (op === '/') return b === 0 ? [NaN, NaN] : [a / b, (d * b - a * e) / b ** 2];
  if (a === 0 && b <= 0) return [NaN, NaN];
  const value = a ** b;
  if (e === 0) return [value, b === 0 ? 0 : b * a ** (b - 1) * d];
  return [value, value * (e * Math.log(a) + (b * d) / a)];
}

function parse(expression: string): Compute {
  if (!expression.trim() || expression.length > 160)
    throw new Error('Введіть два вирази до 160 символів кожен.');
  const input = expression
    .toLowerCase()
    .replace(/\s+/g, '')
    .replaceAll('−', '-')
    .replace(/[×·]/g, '*')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
    .replace(/[хα]/g, 'x')
    .replaceAll('π', 'pi')
    .replaceAll('√', 'sqrt')
    .replaceAll('ctg', 'cot')
    .replaceAll('tg', 'tan')
    .replaceAll(',', '.')
    .replaceAll('ln|x|', 'ln(abs(x))')
    // Also accept familiar school notation such as cos²α and sin 2x.
    .replace(
      /(sin|cos|tan|cot)(\^[23])?(\d*x|\([^()]+\))/g,
      (_, fn: string, power: string | undefined, arg: string) =>
        fn + (arg.startsWith('(') ? arg : '(' + arg + ')') + (power ?? ''),
    );
  const tokens = input.match(/\d+(?:\.\d+)?|sin|cos|tan|cot|sqrt|exp|abs|ln|pi|[xe()+*/^-]/g) ?? [];
  if (tokens.join('') !== input || tokens.length > 120)
    throw new Error('Перевірте запис. Використовуйте x та функції в дужках, наприклад sin(2x).');
  let cursor = 0;
  const peek = () => tokens[cursor];
  const eat = (s: string) => (peek() === s ? (cursor++, true) : false);
  const priority: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };

  function read(min: number): Compute {
    const token = tokens[cursor++];
    let calc: Compute;
    if (token === '+' || token === '-') {
      const inner = read(3);
      calc = (x) => combine('*', [token === '-' ? -1 : 1, 0], inner(x));
    } else if (token === 'x') {
      calc = (x) => [x, 1];
    } else if (token === 'pi' || token === 'e' || !Number.isNaN(Number(token))) {
      const n = token === 'pi' ? Math.PI : token === 'e' ? Math.E : Number(token);
      calc = () => [n, 0];
    } else if (token === '(' || Object.hasOwn(functions, token)) {
      if (token !== '(' && !eat('('))
        throw new Error('Вкажіть аргумент у дужках, наприклад cos(x)^2.');
      const inner = read(1);
      if (!eat(')')) throw new Error('Перевірте кількість дужок.');
      calc = token === '(' ? inner : (x) => functions[token](inner(x));
    } else throw new Error('Бракує числа, функції або змінної x.');

    while (peek() && peek() !== ')') {
      const implicit = !Object.hasOwn(priority, peek());
      if (implicit && /^\d/.test(peek())) throw new Error('Поставте знак множення * перед числом.');
      const op = implicit ? '*' : peek();
      const level = priority[op];
      if (level < min) break;
      if (!implicit) cursor++;
      const left: Compute = calc;
      const right = read(level + (op === '^' ? 0 : 1));
      calc = (x) => combine(op, left(x), right(x));
    }
    return calc;
  }
  const result = read(1);
  if (cursor !== tokens.length) throw new Error('Зайва дужка у виразі.');
  return result;
}

const points = [
  0,
  1,
  -1,
  2,
  -2,
  0.5,
  -0.5,
  0.1,
  -0.1,
  Math.PI / 6,
  Math.PI / 4,
  Math.PI / 2,
  Math.PI,
  0.236,
  -0.872,
  1.234,
  -1.651,
  2.83,
  -2.75,
  3.75,
  -3.75,
  5.341,
  -5.08,
  7.3,
  10,
];
export interface Sample {
  x: number;
  left: number;
  right: number;
}

export function checkExpressions(kind: CheckKind, left: string, right: string) {
  const f = parse(left);
  const g = parse(kind === 'integral' ? right.replace(/[+\-−]\s*[cс]\s*$/i, '') : right);
  const samples: Sample[] = [];
  let mismatch: Sample | undefined;
  let domainDifferences = 0;
  for (const x of points) {
    const a = f(x)[kind === 'derivative' ? 1 : 0];
    const b = g(x)[kind === 'integral' ? 1 : 0];
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      if (Number.isFinite(a) !== Number.isFinite(b)) domainDifferences++;
      continue;
    }
    if (Math.max(Math.abs(a), Math.abs(b)) > 1e12) continue;
    const row = { x, left: a, right: b };
    samples.push(row);
    if (Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))) mismatch ??= row;
  }
  return { samples, mismatch, domainDifferences };
}
