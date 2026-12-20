// Source-only tests. The behavior suite runs separately and Playwright uses production imports.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, normalize, join } from 'node:path';
import test from 'node:test';
import { parse } from '@babel/parser';
import { traverseFast } from '@babel/types';

const transport = new Set([
  'fetch',
  'WebSocket',
  'XMLHttpRequest',
  'localStorage',
  'sessionStorage',
  'indexedDB',
]);
const browser = new Set([
  'window',
  'document',
  'navigator',
  'location',
  'setInterval',
  'setTimeout',
  'requestAnimationFrame',
]);

function violations(path: string, source: string) {
  const failures: string[] = [];
  const engine = path.includes('/engine/');
  const service = path.includes('/services/');
  const report = (line: number | undefined, issue: string) =>
    failures.push(path + ':' + line + ' ' + issue);
  const visitImport = (target: string, line?: number) => {
    const dep = target.startsWith('.') ? normalize(join(dirname(path), target)) : target;
    if (
      (engine || service) &&
      (/^(react|react-dom)(\/|$)/.test(dep) || /\/(components|hooks|context)\//.test(dep))
    ) {
      report(line, 'UI import in engine or service: ' + dep);
    }
    if (engine && /\/services\//.test(dep)) report(line, 'service import in engine: ' + dep);
    if (!service && /^(axios|ky|ws|idb|localforage)(\/|$)/.test(dep))
      report(line, 'transport belongs in services: ' + dep);
  };
  const ast = parse(source, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx'],
    createImportExpressions: true,
  });
  traverseFast(ast, (node) => {
    const line = node.loc?.start.line;
    if (
      node.type === 'ImportDeclaration' ||
      node.type === 'ExportAllDeclaration' ||
      node.type === 'ExportNamedDeclaration'
    ) {
      if (node.source) visitImport(node.source.value, line);
    }
    if (node.type === 'ImportExpression' && node.source.type === 'StringLiteral')
      visitImport(node.source.value, line);
    if (node.type === 'Identifier') {
      if (!service && transport.has(node.name))
        report(line, 'transport or storage outside services: ' + node.name);
      if (engine && browser.has(node.name))
        report(line, 'browser dependency in rules: ' + node.name);
    }
    if (
      engine &&
      node.type === 'MemberExpression' &&
      node.object.type === 'Identifier' &&
      node.property.type === 'Identifier'
    ) {
      if (node.object.name === 'Math' && node.property.name === 'random')
        report(line, 'pass a seed or RNG to the engine');
      if (['Date', 'performance'].includes(node.object.name) && node.property.name === 'now')
        report(line, 'pass the current time to the engine');
    }
    if (
      engine &&
      (node.type === 'NewExpression' || node.type === 'CallExpression') &&
      node.callee.type === 'Identifier' &&
      node.callee.name === 'Date' &&
      (node.arguments.length === 0 || node.type === 'CallExpression')
    )
      report(line, 'pass the current time to the engine');
  });
  return failures;
}

test('product layers keep React, transports and persistence out of the rules', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
    (path) => /\.[jt]sx?$/.test(path) && !/\.(test|spec|d)\.[jt]sx?$/.test(path),
  );
  assert.ok(files.some((path) => path.startsWith('features/practice/engine/')));
  const issues = files.flatMap((file) => {
    const path = join('src', file);
    return violations(path, readFileSync(path, 'utf8'));
  });
  assert.deepEqual(issues, []);
});

test('architectural guard handles re-exports and qualified browser APIs', () => {
  const engine = 'src/features/cards/engine/draw.ts';
  for (const regression of [
    "import { useId } from 'react'",
    "export * from '../services/storage'",
    "void import('../../../components/TopNav')",
    "const a = window.localStorage.getItem('mine')",
    'const pick = () => Math.random()',
    'const next = (t = Date.now()) => t + 1',
    'const today = new Date()',
    'const start = performance.now()',
  ])
    assert.ok(violations(engine, regression).length, regression);
  assert.ok(violations('src/components/Room.tsx', "new WebSocket('/ws/team')").length);
  assert.ok(violations('src/hooks/useLobby.ts', "globalThis.fetch('/api/users/me')").length);
  assert.deepEqual(violations('src/services/client.ts', "fetch('/api/health')"), []);
  assert.deepEqual(violations(engine, 'const day = (now: number) => new Date(now)'), []);
  assert.deepEqual(violations(engine, "const description = 'window.fetch()';"), []);
});
