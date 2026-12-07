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
import { readMeOnce, authCheck, sessionChange, keysWatcher } from '../pages/signin/model.js';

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
  /* Dec 7 2026: a client login opens here too (a swap, and app.js boots again for its look); only setup goes away */
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, me: { email: 'pat@example.com', role: 'client' } }), 'swap');
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, me: { email: 'pat@example.com', role: 'client', client: { onboarding: { gated: true, all_gated: true, slug: 'x' } } } }), 'gate');
  assert.equal(sessionChange({ hadEmail: ME.email, hasToken: true, me: { email: 'v@example.com', role: 'viewer' } }), 'gate');
});

await ok('2. app.js: the storage listener swaps in place, no reload of a drawn app', () => {
  const at = app.indexOf("addEventListener('storage'");
  assert.ok(at > 0);
  const handler = app.slice(at, app.indexOf('\n});', at));
  assert.ok(!handler.includes('location.reload'), 'the listener itself never reloads');
  const fn = app.slice(app.indexOf('async function keysChanged'), app.indexOf('\n}\n', app.indexOf('async function keysChanged')));
  /* the only reload here: the sign in page from boot (nothing drawn yet) after a sign in in the other tab */
  assert.equal((fn.match(/location\.reload\(\)/g) || []).length, 1);
  assert.match(fn, /if \(!started\) \{ if \(signinShown && token\(\)\) location\.reload\(\); else keysDirty = true; return; \}/);
  assert.match(fn, /return watchKeys\(\);/);
});

/* a fake set of hooks for keysWatcher: everything it did, in order */
function hooks(o = {}) {
  const did = [];
  let tok = o.token || 'new', built = o.builtOn || 'old';
  const d = {
    did, setToken: t => { tok = t; },
    token: () => tok, drop: () => false, hadEmail: () => 'cole@example.com',
    builtOn: () => built, setBuiltOn: t => { built = t; did.push('built:' + t); },
    readMe: o.readMe || (async () => ({ email: 'ahsan@example.com', role: 'team' })),
    readBrands: o.readBrands || (async () => [{ id: 'b1' }]),
    readSettings: o.readSettings || (async () => ({ features: { x: true } })),
    forget: me => did.push('forget:' + me.email),
    onSignin: () => did.push('signin'), onGate: () => did.push('gate'), onReload: () => did.push('reload'),
    onSame: me => did.push('same:' + me.email),
    onSwap: ({ me, brands, settings }) => did.push('swap:' + me.email + ':' + brands.length + ':' + JSON.stringify(settings.features)),
  };
  return d;
}

await ok('2. could not ask /api/me on a key the session was not built on: reload, never keep the old person', async () => {
  const a = hooks({ token: 'new', builtOn: 'old', readMe: async () => { throw e500(); } });
  assert.equal(await keysWatcher(a)(), 'reload'); assert.deepEqual(a.did, ['reload']);
  const b = hooks({ token: 'same', builtOn: 'same', readMe: async () => { throw e500(); } });
  assert.equal(await keysWatcher(b)(), 'keep'); assert.deepEqual(b.did, [], 'the same key: keep the page');
});

await ok('2. a swap forgets the person before first (cache, Ask threads, panels), reads brands and settings fresh', async () => {
  const d = hooks();
  assert.equal(await keysWatcher(d)(), 'swap');
  assert.deepEqual(d.did, ['forget:ahsan@example.com', 'swap:ahsan@example.com:1:{"x":true}', 'built:new']);
  /* a failed brands read is tried once more */
  let n = 0;
  const r = hooks({ readBrands: async () => { if (++n === 1) throw e500(); return [{ id: 'b1' }, { id: 'b2' }]; } });
  assert.equal(await keysWatcher(r)(), 'swap'); assert.equal(n, 2);
  assert.ok(r.did.includes('swap:ahsan@example.com:2:{"x":true}'));
  /* twice: reload, never a session with no brands for the new person */
  const f = hooks({ readBrands: async () => { throw e500(); } });
  assert.equal(await keysWatcher(f)(), 'reload'); assert.deepEqual(f.did, ['forget:ahsan@example.com', 'reload']);
  /* app.js: forget clears the cache, closes sheets and panels, and forgets the Ask threads */
  const forget = app.slice(app.indexOf('forget: me =>'), app.indexOf('onSignin:'));
  for (const k of ['resetCache()', 'setUser(', 'closeSheet()', 'closePanel()', 'forgetThreads()']) assert.ok(forget.includes(k), k);
  const panel = fs.readFileSync(path.join(ROOT, 'pages/ask/panel.js'), 'utf8');
  const ft = panel.slice(panel.indexOf('export function forgetThreads'), panel.indexOf('\n}\n', panel.indexOf('export function forgetThreads')));
  assert.ok(ft.includes('THREADS.clear()') && ft.includes('closeAsk()') && !ft.includes('saveSetting'), 'clears memory, closes, keeps the saved copies');
  assert.match(fs.readFileSync(path.join(ROOT, 'kit/overlay.js'), 'utf8'), /export function closeSheet\(\) \{ if \(OPEN\) OPEN\.api\.close\(true\); \}/);
});

await ok('3a. a key change during boot (after /api/me, before the app is up) is acted on once the app is up', () => {
  assert.match(app, /builtOn = token\(\);\s+if \(signinShown\) return;/);
  assert.match(app, /started = true;\r?\n[^\n]*\n\s+if \(!SAMPLE && \(keysDirty \|\| token\(\) !== builtOn\)\) \{ keysDirty = false; keysChanged\(\)\.catch\(\(\) => \{\}\); \}/);
});

await ok('3b. overlapping key changes finish in order: the older run stops, only the newest swaps', async () => {
  const tick = ms => new Promise(r => setTimeout(r, ms));
  let n = 0;
  const d = hooks({ readMe: async () => { const i = ++n; await tick(i === 1 ? 60 : 10); return { email: i === 1 ? 'first@example.com' : 'second@example.com', role: 'team' }; } });
  const watch = keysWatcher(d);
  const a = watch(); await tick(5); const b = watch();
  assert.deepEqual(await Promise.all([a, b]), ['stale', 'swap']);
  assert.ok(!d.did.some(x => x.includes('first@')), d.did.join(','));
  assert.equal(d.did.filter(x => x.startsWith('swap:')).length, 1);
  /* an older run that outlives a newer one mid swap (on the brands read) stops too */
  let m = 0;
  const e = hooks({ readBrands: async () => { const i = ++m; await tick(i === 1 ? 60 : 5); return [{ id: 'b' + i }]; } });
  const w2 = keysWatcher(e);
  const c = w2(); await tick(15); const f = w2();
  assert.deepEqual(await Promise.all([c, f]), ['stale', 'swap']);
  assert.equal(e.did.filter(x => x.startsWith('swap:')).length, 1);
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

await ok('A -> B -> A while B\'s brands are read: the cache owner ends back on A', async () => {
  const tick = ms => new Promise(r => setTimeout(r, ms));
  let n = 0, user = 'cole@example.com';
  const d = hooks({
    readMe: async () => (++n === 1 ? { email: 'ahsan@example.com', role: 'team' } : { email: 'cole@example.com', role: 'owner' }),
    readBrands: async () => { await tick(50); return [{ id: 'b1' }]; },
  });
  d.forget = me => { user = me.email; d.did.push('forget:' + me.email); };      // app.js: setUser(me) in forget
  d.onSame = me => { user = me.email; d.did.push('same:' + me.email); };        // app.js: setUser(me) on 'same'
  const watch = keysWatcher(d);
  const toB = watch(); await tick(10);
  const backToA = watch();
  assert.deepEqual(await Promise.all([toB, backToA]), ['stale', 'same']);
  assert.equal(user, 'cole@example.com', d.did.join(','));
  assert.ok(!d.did.some(x => x.startsWith('swap:')), 'B never swapped in');
  assert.match(app, /onSame: me => setUser\(me\.email/);
});

done('boot.mjs');
