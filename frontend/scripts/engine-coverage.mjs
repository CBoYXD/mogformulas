// Instrument the TypeScript itself, before Bun transpiles it. Unimported
// modules contribute zeroes. No test source, JSX rendering or browser code.
import { plugin, Glob } from 'bun';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { relative, dirname } from 'node:path';
import instrument from 'istanbul-lib-instrument';
import coverage from 'istanbul-lib-coverage';

const files = new Map();
const engine = instrument.createInstrumenter({
  esModules: true,
  compact: false,
  parserPlugins: ['typescript', 'jsx'],
});
for (const pattern of ['src/engine/**/*.ts', 'src/features/*/engine/**/*.ts']) {
  for (const id of new Glob(pattern).scanSync('.')) {
    if (/\.(test|spec|d)\.ts$/.test(id)) continue;
    const contents = engine.instrumentSync(readFileSync(id, 'utf8'), id);
    files.set(id, { contents, initial: engine.lastFileCoverage() });
  }
}

plugin({
  name: 'engine-coverage',
  setup(build) {
    build.onLoad({ filter: /\/engine\/.*\.ts$/ }, ({ path }) => {
      const file = files.get(relative(process.cwd(), path));
      return { contents: file?.contents ?? readFileSync(path, 'utf8'), loader: 'ts' };
    });
  },
});

process.on('exit', () => {
  const map = coverage.createCoverageMap({});
  for (const [id, { initial }] of files) {
    map.addFileCoverage(Reflect.get(globalThis, '__coverage__')?.[id] ?? initial);
  }
  const totals = map.getCoverageSummary().toJSON();
  if (!totals.branches.covered) throw new Error('Instrumentation did not run');
  const output = process.env.COVERAGE_FILE || 'coverage/engine.json';
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, JSON.stringify({ totals, files: map }, null, 2));
  console.log('Engine coverage', totals.lines, totals.branches);
});
