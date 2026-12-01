// node tests/boot.mjs (from profit/v6). Boot stability (speed audit 12-01): nothing blanks a drawn page in real mode
// unless the person really is signed out.
//   1. one 401 on a data read asks the session itself; only a 401 on /api/me signs out (one check for a burst)
//   2. the session keys changing in another tab swap the session in place, never a reload
//   3. an older own key next to a good shared session is dropped and /api/me asked once more, in place
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { ApiError } from '../data.js';
import { readMeOnce, authCheck, sessionChange } from '../pages/signin/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const ME = { email: 'cole@example.com', role: 'owner' };
const e401 = () => new ApiError('HTTP 401', 401), e500 = () => new ApiError('HTTP 500', 500);

await ok('1. a 401 on a data read signs out only when /api/me says so too', async () => {
  let outs = 0;
  const fine = authCheck({ readMe: async () => ME, drop: () => false, onSignedOut: () => outs++ });
  assert.equal(await fine(), 'in'); assert.equal(outs, 0, 'the session is good: stay, the read shows its own error');
  const down = authCheck({ readMe: async () => { throw e500(); }, drop: () => false, onSignedOut: () => outs++ });
  assert.equal(await down(), 'unknown'); assert.equal(outs, 0, 'could not ask: stay');
  const gone = authCheck({ readMe: async () => { throw e401(); }, drop: () => false, onSignedOut: () => outs++ });
  assert.equal(await gone(), 'out'); assert.equal(outs, 1);
});

await ok('1. a burst of 401s shares one session check (the check\'s own 401 included)', async () => {
  let asks = 0, outs = 0;
  const check = authCheck({ readMe: async () => { asks++; await new Promise(r => setTimeout(r, 20)); throw e401(); }, drop: () => false, onSignedOut: () => outs++ });
  const all = await Promise.all([check(), check(), check()]);
  assert.deepEqual(all, ['out', 'out', 'out']);
  assert.equal(asks, 1); assert.equal(outs, 1);
});

await ok('1. app.js: lx:unauthorized runs the check, never empties the app itself', () => {
  const line = app.split('\n').find(l => l.includes("addEventListener('lx:unauthorized'"));
  assert.ok(line && line.includes('checkAuth()'), line);
  assert.ok(!line.includes('replaceChildren'), 'no blank on a single 401');
  assert.match(app, /authCheck\(\{ readMe, onSignedOut: \(\) => \{ if \(!signinShown\) \{ app\.replaceChildren\(\); showSignin\(RAN_OUT\); \} \} \}\)/);
});

await ok('2. session keys changed in another tab: what this tab does', () => {
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: false }), 'signin', 'signed out there');
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, error: e401() }), 'signin');
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, error: e500() }), 'keep', 'could not ask: keep the page');
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, me: { ...ME, email: 'COLE@example.com' } }), 'same', 'a refreshed key');
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, me: { email: 'ahsan@example.com', role: 'team' } }), 'swap');
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, me: { email: 'pat@example.com', role: 'client' } }), 'gate');
});

await ok('2. app.js: the storage listener swaps in place, no reload of a drawn app', () => {
  const at = app.indexOf("addEventListener('storage'");
  assert.ok(at > 0);
  const handler = app.slice(at, app.indexOf('\n});', at));
  assert.ok(!handler.includes('location.reload'), 'the listener itself never reloads');
  const fn = app.slice(app.indexOf('async function keysChanged'), app.indexOf('\n}\n', app.indexOf('async function keysChanged')));
  /* the only reload left: the sign in page from boot (nothing drawn yet) after a sign in in the other tab */
  const reloads = fn.match(/location\.reload\(\)/g) || [];
  assert.equal(reloads.length, 1);
  assert.match(fn, /if \(!started\) \{ if \(signinShown && token\(\)\) location\.reload\(\); return; \}/);
  assert.match(fn, /case 'swap':[\s\S]*resetCache\(\)[\s\S]*setSession\(/);
});

await ok('3. an older own key: dropped once and /api/me asked again in place', async () => {
  let asks = 0, drops = 0;
  const me = await readMeOnce(async () => { asks++; if (asks === 1) throw e401(); return ME; }, () => { drops++; return true; });
  assert.deepEqual(me, ME); assert.equal(asks, 2); assert.equal(drops, 1);
  /* nothing to drop: the 401 stands */
  asks = 0;
  await assert.rejects(readMeOnce(async () => { asks++; throw e401(); }, () => false), e => e.status === 401);
  assert.equal(asks, 1);
  /* a second 401 after the drop: no third ask */
  asks = 0;
  await assert.rejects(readMeOnce(async () => { asks++; throw e401(); }, () => true), e => e.status === 401);
  assert.equal(asks, 2, 'at most once more');
  /* not a 401: no drop */
  drops = 0;
  await assert.rejects(readMeOnce(async () => { throw e500(); }, () => { drops++; return true; }));
  assert.equal(drops, 0);
});

done('boot.mjs');
