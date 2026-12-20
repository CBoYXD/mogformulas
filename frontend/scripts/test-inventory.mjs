// Audit a single successful Bun run. The same parser accepts an archived
// front-check log and a live, optionally instrumented run. No source scan,
// estimates from the number of test() calls, or Playwright scenarios.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs, stripVTControlCharacters } from 'node:util';
import { cases, suites } from './test-inventory-cases.mjs';

function classify(file, title) {
  const key = file.replace(/^src\//, '').replace(/\.test\.tsx?$/, '');
  const matches = Object.entries(suites)
    .filter(([, keys]) => keys.includes(key))
    .map(([kind]) => kind);
  for (const [kind, prefixes] of Object.entries(cases[key] ?? {})) {
    if (prefixes.some((prefix) => title.startsWith(prefix))) matches.push(kind);
  }
  if (matches.length !== 1)
    throw new Error('Review test-inventory-cases.mjs for ' + file + ' — ' + title);
  return matches[0];
}

function summarize(tests) {
  const totals = { source: 0, data: 0, ssr: 0, mixed: 0, behavior: 0 };
  const mixed = { dataAndBehavior: 0, ssrAndBehavior: 0 };
  for (const { category, kind } of tests) {
    if (!Object.hasOwn(totals, category)) throw new Error('Unknown test category: ' + category);
    totals[category]++;
    if (category === 'mixed') mixed[kind]++;
  }
  return { passed: tests.length, totals, mixed };
}

function inventory(log) {
  const files = new Set();
  const ids = new Set();
  const tests = [];
  let file;
  const text = stripVTControlCharacters(log).replaceAll('\r', '');
  for (const line of text.split('\n')) {
    const heading = /^(src\/.*\.test\.tsx?):$/.exec(line.replace(/^::group::/, ''));
    if (heading) {
      file = heading[1];
      files.add(file);
    }
    if (!line.startsWith('(pass) ')) continue;
    const title = line
      .slice(7)
      .replace(/ \[[\d.]+(?:[µmun]?s)\]$/, '')
      .trim();
    const id = file + '\n' + title;
    if (!file || !title || ids.has(id))
      throw new Error('Missing or duplicate test identity: ' + id);
    ids.add(id);
    const kind = classify(file, title);
    if (kind === 'dataAndBehavior' || kind === 'ssrAndBehavior')
      tests.push({ file, title, category: 'mixed', kind });
    else tests.push({ file, title, category: kind });
  }
  const summary = [...text.matchAll(/^Ran (\d+) tests? across (\d+) files?\./gm)];
  const passed = [...text.matchAll(/^\s*(\d+) pass$/gm)];
  if (
    !tests.length ||
    summary.length !== 1 ||
    passed.length !== 1 ||
    Number(passed[0][1]) !== tests.length ||
    Number(summary[0][1]) !== tests.length ||
    Number(summary[0][2]) !== files.size ||
    !/^\s*0 fail$/m.test(text) ||
    /^\s*(?:\((?:fail|skip|todo)\)|[1-9]\d* (?:fail|skip|todo))(?=\s|$)/m.test(text)
  ) {
    throw new Error('Expected one complete Bun run with matching counts and no skips or failures');
  }
  tests.sort((a, b) => a.file.localeCompare(b.file) || a.title.localeCompare(b.title));
  return { ...summarize(tests), files: files.size, tests };
}

// A rename appears as one removal and one addition. This compares identities,
// not whether the assertions behind an unchanged name became stronger.
function difference(left, right) {
  const id = ({ file, title }) => file + '\n' + title;
  const known = new Set(right.tests.map(id));
  const tests = left.tests.filter((test) => !known.has(id(test)));
  return { ...summarize(tests), tests };
}

async function run(preload) {
  const args = ['test'];
  if (preload) args.push('--preload', preload);
  const child = spawn('bun', args, { env: { ...process.env, NO_COLOR: '1' } });
  let log = '';
  for (const stream of ['stdout', 'stderr']) {
    child[stream].setEncoding('utf8').on('data', (chunk) => {
      process[stream].write(chunk);
      log += chunk;
    });
  }
  const [code] = await once(child, 'close');
  if (code !== 0) process.exit(code ?? 1);
  return log;
}

const { values } = parseArgs({
  options: {
    run: { type: 'boolean' },
    log: { type: 'string' },
    baseline: { type: 'string' },
    preload: { type: 'string' },
    json: { type: 'string' },
  },
});
if (!!values.run === !!values.log || (values.log && values.preload)) {
  throw new Error(
    'Use --run [--preload FILE] or --log FILE, optionally with --baseline LOG and --json FILE',
  );
}
const result = inventory(values.run ? await run(values.preload) : readFileSync(values.log, 'utf8'));
if (values.baseline) {
  const before = inventory(readFileSync(values.baseline, 'utf8'));
  result.added = difference(result, before);
  result.removed = difference(before, result);
  console.log('Baseline (' + before.passed + ' passing)', before.totals, before.mixed);
  console.log('Added (' + result.added.passed + ')', result.added.totals, result.added.mixed);
  console.log(
    'Removed (' + result.removed.passed + ')',
    result.removed.totals,
    result.removed.mixed,
  );
}
if (values.json) {
  mkdirSync(dirname(values.json), { recursive: true });
  writeFileSync(values.json, JSON.stringify(result, null, 2) + '\n');
}
console.log(
  'Bun inventory (' + result.passed + ' passing in ' + result.files + ' files)',
  result.totals,
);
console.log('Mixed tests counted once', result.mixed);
