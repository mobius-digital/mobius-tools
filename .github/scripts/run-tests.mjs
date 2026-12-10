/* One test runner for CI (Back office step 2, 2026-12-10): runs every test file in a folder, one node process each,
 * four at a time, five minutes each, and tries a failed file once more (some tests time a drag or a frame and can
 * miss once on a busy runner). Exits 1 only when a file fails that is NOT on the known list.
 *
 *   node .github/scripts/run-tests.mjs <folder> <file pattern> [--import <module>] [--known <file>]
 *
 * The known list (one file name per line, # comments) is debt that already failed on main when the gate went in:
 * those files still run and are printed, they just do not block a release. Fix one, then take it off the list; a
 * known file that passes is printed as "now passes, take it off the list". */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const imp = opt('--import'), knownFile = opt('--known');
const [dir, pattern] = args;
if (!dir || !pattern) { console.error('usage: run-tests.mjs <folder> <pattern> [--import m] [--known f]'); process.exit(2); }
const DIR = resolve(dir), RE = new RegExp(pattern);
const known = new Set(knownFile && existsSync(knownFile)
  ? readFileSync(knownFile, 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean) : []);
const files = readdirSync(DIR).filter(f => RE.test(f)).sort();
const LIMIT = 5 * 60e3, AT_ONCE = 4;
const pre = imp ? ['--import', pathToFileURL(resolve(imp)).href] : [];

const once = file => new Promise(done => {
  const child = spawn(process.execPath, ['--no-warnings', ...pre, join(DIR, file)], { cwd: DIR, env: { ...process.env, CI: '1' } });
  let out = '';
  child.stdout.on('data', d => { out += d; });
  child.stderr.on('data', d => { out += d; });
  const timer = setTimeout(() => { out += '\n(timed out after 5 minutes)'; child.kill(); }, LIMIT);
  child.on('close', code => { clearTimeout(timer); done({ file, ok: code === 0, out }); });
});
const run = async file => { const a = await once(file); if (a.ok) return a; const b = await once(file); return { ...b, retried: true }; };

const results = [], queue = [...files];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) results.push(await run(queue.shift())); }));
results.sort((a, b) => a.file.localeCompare(b.file));
let blocking = 0;
for (const r of results) {
  const k = known.has(r.file);
  const tag = r.ok ? (k ? 'ok*' : 'ok  ') : (k ? 'known' : 'FAIL');
  console.log(`${tag.padEnd(5)} ${r.file}${r.ok && r.retried ? '  (passed on the second try)' : ''}${r.ok && k ? '  now passes, take it off the known list' : ''}`);
  if (!r.ok) {
    console.log(r.out.trim().split('\n').filter(l => /FAIL|Error|assert|not ok/i.test(l)).slice(0, 8).map(l => '       ' + l.slice(0, 200)).join('\n'));
    if (!k) { blocking++; if (process.env.GITHUB_ACTIONS) console.log(`::error file=${join(dir, r.file)}::${r.file} failed`); }
  }
}
console.log(`\n${results.filter(r => r.ok).length} of ${results.length} passed in ${dir}; ${blocking} blocking`);
process.exit(blocking ? 1 : 0);
