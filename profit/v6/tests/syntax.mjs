// node tests/syntax.mjs (from profit/v6). Every .js and .mjs file under profit/v6 parses as an ES module. One file
// that fails to parse (a straight apostrophe inside a single quoted string) takes its whole page down: the router
// imports it, the import fails and the line opens the "not built yet" placeholder for every role.
// `node --check file.js` does not catch it here (no package.json, so a .js file is not checked as a module). One
// child process parses every file as a module source text (vm.SourceTextModule parses without linking or running).
import { readdirSync, statSync } from 'node:fs';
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
const CHECK = `
const { readFileSync } = require('node:fs'); const vm = require('node:vm');
const bad = [];
for (const f of JSON.parse(readFileSync(0, 'utf8'))) {
  try { new vm.SourceTextModule(readFileSync(f, 'utf8'), { identifier: f }); }
  catch (e) { bad.push(f + ': ' + (e && e.name) + ': ' + (e && e.message)); }
}
process.stdout.write(JSON.stringify(bad));`;

await ok('every v6 script parses as a module', () => {
  const files = walk(ROOT);
  assert.ok(files.length > 50, 'found the v6 files');
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '-e', CHECK], { input: JSON.stringify(files), encoding: 'utf8', timeout: 120000 });
  assert.equal(r.error, undefined, 'the check ran');
  assert.equal(r.status, 0, r.stderr);
  const bad = JSON.parse(r.stdout).map(x => relative(ROOT, x.split(': ')[0]) + ': ' + x.split(': ').slice(1).join(': '));
  assert.deepEqual(bad, []);
});
await ok('the check catches a straight apostrophe in a single quoted string', () => {
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '-e', `const vm = require('node:vm'); try { new vm.SourceTextModule("const A = 'the store's new customers';"); process.stdout.write('parsed'); } catch (e) { process.stdout.write(e.name); }`], { encoding: 'utf8' });
  assert.equal(r.stdout, 'SyntaxError');
});

done('syntax');
