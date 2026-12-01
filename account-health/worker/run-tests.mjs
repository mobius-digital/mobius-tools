/* Runs every account-health test file, one node process each, with ./stubwasm.mjs loaded first (so worker.js, which
 * imports resvg's .wasm the Workers way, loads in plain node). Exits 1 when any file fails.
 *   node run-tests.mjs                 every test-*.mjs (from account-health/worker)
 *   node run-tests.mjs clients leaks   only the files whose name holds one of the words
 * Each file runs with a 5 minute limit; a file that hangs counts as failed. */
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const STUB = pathToFileURL(join(HERE, 'stubwasm.mjs')).href;
const words = process.argv.slice(2);
const files = readdirSync(HERE).filter(f => /^test-.*\.mjs$/.test(f) && (!words.length || words.some(w => f.includes(w)))).sort();
const LIMIT = 5 * 60e3, AT_ONCE = 4;

function run(file) {
  return new Promise(done => {
    const child = spawn(process.execPath, ['--no-warnings', '--import', STUB, file], { cwd: HERE, env: { ...process.env } });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    const timer = setTimeout(() => { out += '\n(timed out after 5 minutes)'; child.kill(); }, LIMIT);
    child.on('close', code => { clearTimeout(timer); done({ file, ok: code === 0, out }); });
  });
}

const results = [];
const queue = [...files];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) results.push(await run(queue.shift())); }));
results.sort((a, b) => a.file.localeCompare(b.file));
for (const r of results) {
  const last = r.out.trim().split('\n').filter(Boolean).pop() || '';
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.file}  ${last.slice(0, 120)}`);
  if (!r.ok) console.log(r.out.split('\n').filter(l => /FAIL|Error|assert/i.test(l)).slice(0, 8).map(l => '       ' + l.slice(0, 200)).join('\n'));
}
const bad = results.filter(r => !r.ok).length;
console.log(`\n${results.length - bad} of ${results.length} test files passed`);
process.exit(bad ? 1 : 0);
