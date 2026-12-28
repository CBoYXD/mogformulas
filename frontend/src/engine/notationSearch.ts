// For substring searches only. Mathematical equivalence is a separate concern.
const aliases: Record<string, string> = {
  α: 'alpha',
  β: 'beta',
  γ: 'gamma',
  δ: 'delta',
  ε: 'epsilon',
  θ: 'theta',
  λ: 'lambda',
  μ: 'mu',
  ν: 'nu',
  π: 'pi',
  ρ: 'rho',
  σ: 'sigma',
  τ: 'tau',
  φ: 'phi',
  ω: 'omega',
  '√': 'sqrt',
  '∫': 'int',
  '∞': 'infty',
  '≈': 'approx',
  '±': 'pm',
  '−': '-',
  '·': '*',
  '×': '*',
};
function compact(input: string) {
  return input
    .toLowerCase()
    .replace(/[αβγδεθλμνπρστφω√∫∞≈±−·×]/g, (symbol) => aliases[symbol])
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (digits) => '^' + digits.normalize('NFKC'))
    .replace(/\\(?:left|right|quad|,|!|;|:)/g, '')
    .replace(/\\(?:cdot|times)/g, '*')
    .replace(/\\(?:varphi)/g, 'phi')
    .replace(/\\[dt]?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1/$2')
    .replace(/[\s{}\\]/g, '');
}

export function notationMatcher(query: string) {
  const key = compact(query);
  return (latex: string) => key.length > 0 && compact(latex).includes(key);
}
