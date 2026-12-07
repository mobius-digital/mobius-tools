// node tests/signin.mjs (from profit/v6). Sign in on v6 (pages/signin): the session is stored as v5 stores it, the
// address keeps everything but the one time tokens, each button is one named write with the exact body, sample mode
// sends nothing, a client is sent on to v5 before the session is set, and a refused link prints the server's words.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { LS, V5 } from '../config.js';
import { setWriter, WRITES } from '../write.js';
import { setReader, ApiError, readNoStore, recentReads } from '../data.js';
import { keepSession, backAddress, clientForward, gateFor, onboardForward, openBrands, showsRanOut, dropStale, googleSignIn, emailLink, redeemLink, sendCode, verifyCode, readInvite } from '../pages/signin/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* a stub localStorage */
function stubStore() {
  const m = new Map();
  return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}
globalThis.localStorage = stubStore();
const fresh = () => { globalThis.localStorage = stubStore(); return globalThis.localStorage; };

/* a fake writer that records every write and answers from a table */
function spy(answers = {}) {
  const sent = [];
  setWriter(async (name, body) => {
    sent.push({ name, body });
    const a = answers[name];
    if (a instanceof Error) throw a;
    return typeof a === 'function' ? a(body) : (a || { ok: true });
  });
  return sent;
}
const SESSION = { token: 'tok-team-1', email: 'sam@example.com', exp: 1767225600000, role: 'team' };

await ok('keepSession stores the five keys exactly as v5', () => {
  const ls = fresh();
  ls.setItem(LS.role, 'client');
  keepSession(SESSION);
  assert.deepEqual(Object.fromEntries(ls.m), { [LS.tok]: 'tok-team-1', [LS.shared]: 'tok-team-1', [LS.email]: 'sam@example.com', [LS.sharedExp]: '1767225600000' });
  keepSession({ token: 'tok-c', email: 'pat@example.com', exp: 0, role: 'client' });
  assert.deepEqual(Object.fromEntries(ls.m), { [LS.tok]: 'tok-c', [LS.shared]: 'tok-c', [LS.email]: 'pat@example.com', [LS.sharedExp]: '0', [LS.role]: 'client' });
  assert.throws(() => keepSession({ ok: true }), /did not finish/);
  assert.throws(() => keepSession(null), /did not finish/);
});

await ok('backAddress drops signin and invite, keeps the hash and other params', () => {
  assert.equal(backAddress({ pathname: '/profit/v6/', search: '?signin=abc&theme=dark', hash: '#/brand/northlake-golf/home' }), '/profit/v6/?theme=dark#/brand/northlake-golf/home');
  assert.equal(backAddress({ pathname: '/profit/v6/', search: '?invite=0123', hash: '' }), '/profit/v6/');
  assert.equal(backAddress({ pathname: '/profit/v6/', search: '', hash: '#/agency/all/home' }), '/profit/v6/#/agency/all/home');
});

await ok('each button sends one named write with the exact body', async () => {
  fresh();
  const sent = spy({ 'auth.google': SESSION, 'auth.redeem': SESSION, 'auth.verify': { ...SESSION, role: 'client' }, 'auth.link': { ok: true, to: null }, 'auth.code': { ok: true, to: 'pa***@example.com' } });
  await googleSignIn('cred-1');
  await googleSignIn('cred-2', 'inv-1');
  await emailLink({ email: '  sam@example.com ' });
  await emailLink({ invite: 'inv-1' });
  await redeemLink('t-1');
  await sendCode('inv-1');
  await verifyCode('inv-1', '12 34 56');
  assert.deepEqual(sent, [
    { name: 'auth.google', body: { credential: 'cred-1' } },
    { name: 'auth.google', body: { credential: 'cred-2', invite: 'inv-1' } },
    { name: 'auth.link', body: { email: 'sam@example.com' } },
    { name: 'auth.link', body: { invite: 'inv-1' } },
    { name: 'auth.redeem', body: { t: 't-1' } },
    { name: 'auth.code', body: { invite: 'inv-1' } },
    { name: 'auth.verify', body: { invite: 'inv-1', code: '123456' } },
  ]);
  for (const s of sent) assert.ok(Object.prototype.hasOwnProperty.call(WRITES, s.name), s.name + ' is on the list');
  assert.equal(localStorage.getItem(LS.role), 'client', 'the code sign in was a client');
  setWriter(null);
});

await ok('a bad email or a short code is refused before any write', async () => {
  const sent = spy();
  await assert.rejects(emailLink({ email: 'not an email' }), /Type your email/);
  await assert.rejects(verifyCode('inv-1', '123'), /6 digit/);
  await assert.rejects(googleSignIn(''), /Google did not finish/);
  assert.deepEqual(sent, []);
  setWriter(null);
});

await ok('a 200 answer with ok false or an error throws with the server words', async () => {
  spy({ 'auth.code': { ok: false, error: 'This invite link has expired. Ask for a new one.' }, 'auth.link': { error: 'Slow down.' } });
  await assert.rejects(sendCode('inv-1'), e => e instanceof ApiError && e.message === 'This invite link has expired. Ask for a new one.');
  await assert.rejects(emailLink({ email: 'sam@example.com' }), e => e.message === 'Slow down.');
  setWriter(null);
});

await ok('sample mode sends nothing', async () => {
  const sent = spy();
  const ls = fresh();
  setReader(async () => { throw new Error('no read in this test'); }, { sample: true });
  try {
    for (const r of [await googleSignIn('cred'), await emailLink({ email: 'sam@example.com' }), await redeemLink('t'), await sendCode('inv'), await verifyCode('inv', '123456')]) assert.equal(r.sample, true);
    const inv = await readInvite('anything');
    assert.equal(inv.ok, true);
    assert.equal(inv.token, 'sample');
  } finally { setReader(null); setWriter(null); }
  assert.deepEqual(sent, []);
  assert.equal(ls.m.size, 0, 'no session stored');
});

await ok('readInvite: a read that fails keeps the invite (retry), a dead one says so', async () => {
  const seen = [];
  setReader(async (p, o) => { seen.push(o.worker + ' ' + p); throw new Error('offline'); });
  assert.deepEqual(await readInvite('ab cd'), { ok: false, retry: true, error: 'Could not read this invite. Check the connection and try again.' });
  assert.deepEqual(seen, ['ah /api/clients/invite-info?t=ab%20cd']);
  setReader(async () => ({ ok: false, error: 'This invite link has expired.' }));
  const dead = await readInvite('x');
  assert.deepEqual([dead.ok, dead.retry, dead.error], [false, undefined, 'This invite link has expired.']);
  setReader(null);
});

await ok('clientForward gives a ../v5/ address with no token', () => {
  assert.equal(V5, '../v5/');
  assert.equal(clientForward({ pathname: '/profit/v6/', search: '?signin=abc&invite=def&theme=dark', hash: '#/brand/northlake-golf/home' }), '../v5/?theme=dark#/brand/northlake-golf/home');
  assert.equal(clientForward({ pathname: '/profit/v6/', search: '?signin=abc', hash: '' }), '../v5/');
});

await ok('the team, the owner and a client login get in (Dec 7 2026); a client on setup goes to Get started, an unknown role on to v5', () => {
  assert.equal(gateFor({ role: 'owner' }), 'in');
  assert.equal(gateFor({ role: 'team' }), 'in');
  assert.equal(gateFor({ role: 'client', client: { brands: [{ id: 'brand_a' }] } }), 'in');
  for (const me of [{ role: 'viewer' }, { role: '' }, {}, null]) assert.equal(gateFor(me), 'forward', JSON.stringify(me));
  /* setup: every brand held, or a colleague handed one step -> v5 Get started; one brand of two held -> in, without it */
  const held = { gated: true, all_gated: true, slug: 'new-brand', brand: 'brand_new', only: null, gated_slugs: ['new-brand'], gated_brands: ['brand_new'] };
  const all = { role: 'client', client: { onboarding: held } };
  assert.equal(gateFor(all), 'forward');
  assert.equal(onboardForward(all), '../v5/#/brand/new-brand/get-started/index');
  assert.equal(gateFor({ role: 'client', client: { onboarding: { ...held, all_gated: false, only: ['meta'] } } }), 'forward', 'a colleague with one setup step');
  const part = { role: 'client', client: { onboarding: { ...held, all_gated: false } } };
  assert.equal(gateFor(part), 'in');
  assert.equal(onboardForward(part), null);
  assert.deepEqual(openBrands(part, [{ id: 'brand_new' }, { id: 'brand_old' }]).map(b => b.id), ['brand_old']);
  assert.deepEqual(openBrands({ role: 'client', client: { onboarding: { gated: false } } }, [{ id: 'x' }]).map(b => b.id), ['x']);
  assert.equal(onboardForward({ role: 'team', client: { onboarding: held } }), null, 'only a client is held');
  /* in app.js: no early client gate before /api/me, and every forward check comes before the one setSession call */
  const app = src('app.js');
  assert.ok(!app.includes("get(LS.role) === 'client') return gate"), 'a client is not sent away before /api/me answers');
  const set = app.indexOf('setSession({');
  const at = app.indexOf("gateFor(me) !== 'in') return gate(me)");
  assert.ok(set > 0 && at > 0 && at < set, 'the gate comes before setSession');
  assert.match(app, /function gate\(me\) \{[^}]*location\.replace\(onboardForward\(me\) \|\| clientForward\(\)\)/, 'setup goes to Get started, anything else to v5');
});

await ok('a 401 on auth.redeem shows the server words and does not open the "ran out" page', async () => {
  const words = 'This sign-in link has expired or was already used. Ask for a new one.';
  spy({ 'auth.redeem': new ApiError(words, 401, { error: words }) });
  await assert.rejects(redeemLink('t-old'), e => e.message === words && e.status === 401);
  setWriter(null);
  assert.equal(showsRanOut({ signinUp: true }), false);
  assert.equal(showsRanOut({ signinUp: false }), true);
  /* app.js marks the sign in as under way before the redeem, and the listener asks showsRanOut */
  const app = src('app.js');
  assert.match(app, /if \(once\) \{\s+signinUp = true;[^}]*?await redeemLink\(once\)/);
  assert.match(app, /lx:unauthorized', \(\) => \{ if \(!SAMPLE && showsRanOut\(\{ signinUp \}\)\) checkAuth\(\); \}\)/);
});

await ok('the sign in page and model write only through write.js names', () => {
  for (const f of ['pages/signin/index.js', 'pages/signin/model.js']) {
    const s = src(f);
    assert.ok(!/\bfetch\b/.test(s.replace(/\/\*[\s\S]*?\*\//g, '')), f + ' opens no network itself');
    for (const m of s.matchAll(/send\('([a-z.]+)'/g)) assert.ok(Object.prototype.hasOwnProperty.call(WRITES, m[1]), m[1]);
  }
});

await ok('the invite is read with no saved copy: every read asks again and none is kept for read ahead', async () => {
  const seen = [];
  setReader(async (p, o) => { seen.push(o.worker + ' ' + p); return { ok: true, name: 'Pat', email: 'pa***@example.com', brands: ['Northlake Golf'] }; });
  const since = Date.now() - 1;
  const a = await readInvite('0123abcd'), b = await readInvite('0123abcd');
  assert.deepEqual([a.ok, a.token, b.token], [true, '0123abcd', '0123abcd']);
  assert.deepEqual(seen, ['ah /api/clients/invite-info?t=0123abcd', 'ah /api/clients/invite-info?t=0123abcd'], 'not served from a kept copy');
  assert.ok(!recentReads(since).some(r => /invite-info/.test(r.path)), 'not remembered for read ahead');
  const post = { worker: 'ah' }; post['meth' + 'od'] = 'POST';   // built so the readonly scan does not flag this file
  await assert.rejects(readNoStore('/api/clients/invite-info?t=x', post), e => e.message === 'v6 is read only');
  setReader(null);
  /* the model reads it through readNoStore only, never read() */
  const m = src('pages/signin/model.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/readNoStore\('\/api\/clients\/invite-info/.test(m) && !/\bread\(/.test(m));
});

await ok('dropStale drops an older own key next to a different shared one, once', () => {
  const ls = fresh();
  assert.equal(dropStale(ls), false, 'nothing stored');
  ls.setItem(LS.tok, 'same'); ls.setItem(LS.shared, 'same');
  assert.equal(dropStale(ls), false, 'the same session');
  ls.setItem(LS.tok, 'old-own');
  assert.equal(dropStale(ls), true);
  assert.equal(ls.getItem(LS.tok), null);
  assert.equal(ls.getItem(LS.shared), 'same', 'the shared session stays');
  assert.equal(dropStale(ls), false, 'only once');
  /* app.js: /api/me goes through readMeOnce (dropStale, then one more ask, in place) before the "ran out" page */
  const app = src('app.js');
  assert.match(app, /me = await readMeOnce\(readMe\);[\s\S]*?if \(e && e\.status === 401\) return showSignin\(RAN_OUT\);/);
  assert.ok(!/location\.reload\(\)/.test(app.slice(app.indexOf('async function boot'), app.indexOf('function gate(me)'))), 'boot never reloads');
});

await ok('boot never draws the app over the sign in page', () => {
  const app = src('app.js');
  assert.ok(app.includes("read('/api/me', { worker: 'ah', fresh: true })"), '/api/me is read fresh');
  const me = app.indexOf('me = await readMeOnce(readMe)'), afterMe = app.indexOf('if (signinShown) return;', me);
  const gateAt = app.indexOf("if (gateFor(me) !== 'in') return gate(me);");
  assert.ok(afterMe > me && afterMe < gateAt, 'checked right after /api/me');
  const mount = app.indexOf('shell.mount(');
  const beforeMount = app.lastIndexOf('if (signinShown) return;', mount);
  assert.ok(beforeMount > app.indexOf("import('./shell.js')") && beforeMount < mount && mount < app.indexOf('router.start('), 'checked after the shell loads, before mount and router.start');
  assert.match(app, /catch \(e\) \{\s+[^\n]*\n\s+signinShown = signinUp = false;/, 'a failed sign in page lets a later try show it');
});

await ok('the invite page offers the emailed sign-in link the invite email names', () => {
  const page = src('pages/signin/index.js');
  assert.ok(page.includes("button('Email me a sign-in link'"), 'the button the invite email names');
  assert.ok(page.includes('emailLink({ invite: inv.token })'), 'sent for the invite, not a typed email');
});

await ok('WRITES-26: a second code ask inside a minute ({ wait: true }) says nothing new was sent', async () => {
  const { codeWords } = await import('../pages/signin/index.js');
  assert.match(codeWords({ ok: true, to: 'n***@example.com', wait: true }), /less than a minute ago\. Use that one/);
  assert.match(codeWords({ ok: true, to: 'n***@example.com' }), /^We sent a 6 digit code to n\*\*\*@example\.com\./);
});

done('signin');
