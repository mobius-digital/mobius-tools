// node tests/syntax.mjs (from profit/v6). Every .js and .mjs file under profit/v6 parses as an ES module. One file
// that fails to parse (a straight apostrophe inside a single quoted string) takes its whole page down: the router
// imports it, the import fails and the line opens the "not built yet" placeholder for every role.
// `node --check file.js` does not catch it here (no package.json, so a .js file is not checked as a module): the
// source goes through stdin with --input-type=module instead.
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { ok, done } from './_fixtures.mjs';
import assert from 'node:assert/strict';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const walk = d => readdirSync(d).flatMap(n => {
  const p = join(d, n);
  if (statSync(p).isDirectory()) return n === 'node_modules' ? [] : walk(p);
  return /\.m?js$/.test(n) ? [p] : [];
});

await ok('every v6 script parses as a module', () => {
  const files = walk(ROOT);
  assert.ok(files.length > 50, 'found the v6 files');
  const bad = [];
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(f), encoding: 'utf8' });
    if (r.status !== 0) bad.push(relative(ROOT, f) + ': ' + (r.stderr.split('\n').find(l => /Error/.test(l)) || 'does not parse'));
  }
  assert.deepEqual(bad, []);
});

done('syntax');
