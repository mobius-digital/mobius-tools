// node tests/readonly.mjs (from profit/v6). Reads are GET only: read() refuses a method or a body and every request
// it makes is a plain GET. Writes go through write.js alone: a fixed list of names (held again here, so adding a write
// means editing this test), straight to the ah or profit worker, never the engine. No other file opens the network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { read, ApiError, setReader } from '../data.js';
import { write, WRITES, setWriter } from '../write.js';
import { workers } from '../config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
/* tools/ holds publish-time build scripts the app never loads (tools/stamp.mjs writes into the published page a GET of
   build.json, the new-build check of PR 474): not app code, so the scan leaves them out */
const code = walk(ROOT).filter(f => /\.(m?js|html)$/.test(f) && !path.relative(ROOT, f).replace(/\\/g, '/').startsWith('tools/'));
/* this file names what it looks for; it is the one file left out of the text checks */
const others = code.filter(f => !f.replace(/\\/g, '/').endsWith('/tests/readonly.mjs'));
const rel = f => path.relative(ROOT, f).replace(/\\/g, '/');
/* built so this file does not match itself */
const FETCH = 'fetch' + '(', METHOD = new RegExp('\\bmethod' + '\\s*:');

await ok('read() refuses a method or a body', async () => {
  setReader(null);
  for (const opts of [{ method: 'POST' }, { method: 'GET' }, { method: 'PUT', body: {} }, { body: '{}' }, { worker: 'ah', method: 'DELETE' }]) {
    await assert.rejects(read('/api/brands', opts), e => e instanceof ApiError && e.status === 0 && e.message === 'v6 is read only');
  }
});
await ok('every request read() makes is a GET with no body', async () => {
  setReader(null);
  const seen = [];
  globalThis.fetch = async (url, init = {}) => { seen.push({ url: String(url), init }); return { ok: true, status: 200, headers: { get: () => '' }, json: async () => ({ ok: 1 }) }; };
  await read('/api/client?act=brand_northlake_golf&from=2026-11-21&to=2026-11-27');
  await read('/api/me', { worker: 'ah' });
  await read('/api/buyer-list?act=all', { worker: 'ah' });
  await read('/v1/metrics/definitions', { worker: 'engine' });
  assert.ok(seen.length >= 4);
  for (const s of seen) {
    assert.ok(!('method' in s.init) || s.init.method === undefined, s.url + ' has no method');
    assert.ok(!('body' in s.init) || s.init.body === undefined, s.url + ' has no body');
  }
});
await ok('no ' + FETCH + ' outside data.js, engine.js and write.js', () => {
  const bad = code.filter(f => !['data.js', 'engine.js', 'write.js'].includes(rel(f)) && fs.readFileSync(f, 'utf8').includes(FETCH));
  assert.deepEqual(bad.map(rel), []);
});
/* the checks above by spelling alone can be walked around (fetch (u), const f = fetch, window['fetch'], a quoted
   'method' key, a form method="post"): the word itself, with comments taken out, outside the three network files */
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\w])\/\/[^\n]*/g, '$1').replace(/<!--[\s\S]*?-->/g, '');
const NET_FILES = ['data.js', 'engine.js', 'write.js'];
const APP_CODE = others.filter(f => !rel(f).startsWith('tests/'));
await ok('the word fetch in no app code outside data.js, engine.js and write.js', () => {
  const W = new RegExp('\\b' + 'fet' + 'ch' + '\\b');
  /* the browser's own error text "Failed to fetch" is read as words (pages/home/homedata.js), not a call */
  const bad = APP_CODE.filter(f => !NET_FILES.includes(rel(f)) && W.test(noComments(fs.readFileSync(f, 'utf8')).replace(/failed to fetch/gi, '')));
  assert.deepEqual(bad.map(rel), []);
});
await ok('no method key or attribute in app code but write.js (quoted, bracketed or in html)', () => {
  const M = new RegExp('[\'"]?\\b' + 'meth' + 'od' + '\\b[\'"]?\\s*[:=\\]]', 'i');
  /* tests build a method option on purpose (to prove read() refuses it): they keep the plain check only */
  const bad = others.filter(f => rel(f) !== 'write.js' && (METHOD.test(fs.readFileSync(f, 'utf8')) || (APP_CODE.includes(f) && M.test(noComments(fs.readFileSync(f, 'utf8'))))));
  assert.deepEqual(bad.map(rel), []);
});
await ok('the tighter checks catch the walk-arounds', () => {
  const W = new RegExp('\\b' + 'fet' + 'ch' + '\\b'), M = new RegExp('[\'"]?\\b' + 'meth' + 'od' + '\\b[\'"]?\\s*[:=\\]]', 'i');
  const f = 'fet' + 'ch', m = 'meth' + 'od';
  for (const s of [f + ' (u)', 'const g = ' + f + '; g(u)', "window['" + f + "'](u)"]) assert.ok(W.test(noComments(s)), s);
  for (const s of ["{ '" + m + "': 'POST' }", '{ ["' + m + '"]: "PUT" }', '<form ' + m + '="post">', m + ': x']) assert.ok(M.test(noComments(s)), s);
  assert.ok(!W.test(noComments('/* we ' + f + ' nothing */ const a = 1; // ' + f)), 'comments are left out');
});

/* The frozen list of writes. A new write is a reviewed change to this copy. */
const ALLOWED = {
  'calls.state': { worker: 'ah', method: 'PUT', path: '/api/calls/state' },
  'calls.parse': { worker: 'ah', method: 'POST', path: '/api/calls/parse' },
  'auth.google': { worker: 'ah', method: 'POST', path: '/api/google-login' },
  'auth.link': { worker: 'ah', method: 'POST', path: '/api/clients/login-link' },
  'auth.redeem': { worker: 'ah', method: 'POST', path: '/api/clients/signin' },
  'auth.code': { worker: 'ah', method: 'POST', path: '/api/clients/code' },
  'auth.verify': { worker: 'ah', method: 'POST', path: '/api/clients/code/verify' },
  'calls.finish': { worker: 'ah', method: 'POST', path: '/api/calls/finish' },
  'calls.reopen': { worker: 'ah', method: 'POST', path: '/api/calls/reopen' },
  'actions.done': { worker: 'ah', method: 'POST', path: '/api/actions/done' },
  'meta.check':     { worker: 'ah', method: 'POST', path: '/api/meta/write' },          // dry run only; body always carries dry: true
  'meta.write':     { worker: 'ah', method: 'POST', path: '/api/meta/write' },
  'meta.undo':      { worker: 'ah', method: 'POST', path: '/api/meta/undo' },
  'buyer.decision': { worker: 'ah', method: 'POST', path: '/api/buyer-list/decision' },
  'buyer.state':    { worker: 'ah', method: 'POST', path: '/api/buyer-list/state' },    // fallback when decision fails, as v5
  'buyer.disagree': { worker: 'ah', method: 'POST', path: '/api/buyer-list/disagree' },
  'buyer.decide':   { worker: 'ah', method: 'POST', path: '/api/buyer-list/decide' },
  'prod.move': { worker: 'ah', method: 'POST', path: '/api/production/move' },
  'prod.field': { worker: 'ah', method: 'POST', path: '/api/production/field' },
  'prod.decide': { worker: 'ah', method: 'POST', path: '/api/production/decide' },
  'prod.comment': { worker: 'ah', method: 'POST', path: '/api/production/comment' },
  'prod.send': { worker: 'ah', method: 'POST', path: '/api/production/send' },
  'prod.share': { worker: 'ah', method: 'POST', path: '/api/production/share' },
  'prod.create': { worker: 'ah', method: 'POST', path: '/api/production/brief' },
  'prod.save': { worker: 'ah', method: 'POST', path: '/api/production/save' },
  'prod.commentedit': { worker: 'ah', method: 'POST', path: '/api/production/comment/edit' },
  'prod.commentdelete': { worker: 'ah', method: 'POST', path: '/api/production/comment/delete' },
  'prod.filedelete': { worker: 'ah', method: 'POST', path: '/api/production/file/delete' },
  'prod.filekind': { worker: 'ah', method: 'POST', path: '/api/production/file/kind' },
  'prod.fixed': { worker: 'ah', method: 'POST', path: '/api/production/fixed' },
  'prod.mentionsseen': { worker: 'ah', method: 'POST', path: '/api/production/mentions/seen' },
  'prod.framecopy': { worker: 'ah', method: 'PUT', path: '/api/production/frame-copy' },
  'prod.upload': { worker: 'ah', method: 'POST', path: '/api/production/upload' },
  'prod.poster': { worker: 'ah', method: 'POST', path: '/api/production/poster' },
  'prod.picsave': { worker: 'ah', method: 'POST', path: '/api/production/pics/save' },
  'prod.picfile': { worker: 'ah', method: 'POST', path: '/api/production/pics/file' },
  'prod.piccheck': { worker: 'ah', method: 'POST', path: '/api/production/pics/check' },
  'prod.picstatus': { worker: 'ah', method: 'POST', path: '/api/production/pics/status' },
  'prod.picdelete': { worker: 'ah', method: 'POST', path: '/api/production/pics/delete' },
  'prod.picsend': { worker: 'ah', method: 'POST', path: '/api/production/pics/send' },
  'prod.fingerprint': { worker: 'ah', method: 'POST', path: '/api/production/pics/fingerprint' },
  'prod.picad': { worker: 'ah', method: 'POST', path: '/api/production/pics/ad' },
  'prod.upstart': { worker: 'ah', method: 'POST', path: '/api/production/upload/start' },
  'prod.uppart': { worker: 'ah', method: 'PUT', path: '/api/production/upload/part' },
  'prod.upfinish': { worker: 'ah', method: 'POST', path: '/api/production/upload/finish' },
  'prod.upabort': { worker: 'ah', method: 'POST', path: '/api/production/upload/abort' },
  'launch.prep': { worker: 'ah', method: 'POST', path: '/api/launch/batch-prep' },
  'launch.preview': { worker: 'ah', method: 'POST', path: '/api/launch/batch-preview' },
  'launch.create': { worker: 'ah', method: 'POST', path: '/api/launch/batch-create' },
  'clientpage.revoke': { worker: 'profit', method: 'POST', path: '/api/client-page/revoke' },
  'inspo.save': { worker: 'profit', method: 'POST', path: '/api/inspo' },
  'inspo.note': { worker: 'profit', method: 'PATCH', path: '/api/inspo' },
  'report.generate': { worker: 'ah', method: 'POST', path: '/api/report-generate' },
  'read.draft': { worker: 'ah', method: 'POST', path: '/api/report-read/draft' },
  'read.save': { worker: 'ah', method: 'PUT', path: '/api/report-read' },
  'deck.notes': { worker: 'ah', method: 'POST', path: '/api/report-deck/notes' },
  'deck.save': { worker: 'ah', method: 'PUT', path: '/api/report-deck' },
  'me.delivery':  { worker: 'ah', method: 'PUT',  path: '/api/me/delivery' },
  'me.prefs':     { worker: 'ah', method: 'PUT',  path: '/api/me/prefs' },
  'me.areas':     { worker: 'ah', method: 'PUT',  path: '/api/me/notify-areas' },
  'notices.done': { worker: 'ah', method: 'POST', path: '/api/notices/done' },
  'mywork.done':  { worker: 'ah', method: 'PUT',  path: '/api/mywork/done' },
  'mywork.plan':  { worker: 'ah', method: 'POST', path: '/api/mywork/plan' },
  'actions.add':  { worker: 'ah', method: 'POST', path: '/api/actions' },
  'actions.edit': { worker: 'ah', method: 'POST', path: '/api/actions/edit' },
  'mywork.wrap':  { worker: 'ah', method: 'POST', path: '/api/mywork/wrap' },
  'backoffice.fixed': { worker: 'ah', method: 'POST', path: '/api/backoffice/error/fixed' },
  'backoffice.rollback': { worker: 'ah', method: 'POST', path: '/api/backoffice/rollback' },
  'backoffice.labs': { worker: 'ah', method: 'PUT', path: '/api/backoffice/labs' },
  'morning.mine':    { worker: 'ah', method: 'POST', path: '/api/morning-report/mine' },
  'morning.handoff': { worker: 'ah', method: 'POST', path: '/api/morning-report/handoff' },
  'morning.done':    { worker: 'ah', method: 'POST', path: '/api/morning-report/done' },
  'morning.undo':    { worker: 'ah', method: 'POST', path: '/api/morning-report/undo' },
  'morning.clientline': { worker: 'ah', method: 'POST', path: '/api/morning-report/client-line' },
  'checkin.decide': { worker: 'ah', method: 'POST', path: '/api/buying-checkin/decide' },
  'checkin.rule':   { worker: 'ah', method: 'POST', path: '/api/buying-checkin/rule' },
  'checkin.launch': { worker: 'ah', method: 'POST', path: '/api/buying-checkin/launch' },
  'checkin.brief':  { worker: 'ah', method: 'POST', path: '/api/buying-checkin/brief' },
  'checkin.go':     { worker: 'ah', method: 'POST', path: '/api/buying-checkin/go' },
  'checkin.goStop': { worker: 'ah', method: 'POST', path: '/api/buying-checkin/go/cancel' },
  'checkin.goRetry': { worker: 'ah', method: 'POST', path: '/api/buying-checkin/go/retry' },
  'checkin.goDismiss': { worker: 'ah', method: 'POST', path: '/api/buying-checkin/go/dismiss' },
  'checkin.morePost': { worker: 'ah', method: 'POST', path: '/api/buying-checkin/more-post' },
  'trybe.review': { worker: 'ah', method: 'POST', path: '/api/trybe/review' },
  'trybe.sync': { worker: 'ah', method: 'POST', path: '/api/trybe/sync' },
  'cday.say': { worker: 'ah', method: 'POST', path: '/api/trybe/discord-say' },
  'cday.handled': { worker: 'ah', method: 'POST', path: '/api/trybe/today/handled' },
  'cday.sent': { worker: 'ah', method: 'POST', path: '/api/trybe/followups/sent' },
  'cday.race': { worker: 'ah', method: 'POST', path: '/api/trybe/race' },
  'cday.suggest': { worker: 'ah', method: 'POST', path: '/api/trybe/suggest' },
  'cday.samples': { worker: 'ah', method: 'PUT', path: '/api/trybe/samples' },
  'cday.remind': { worker: 'ah', method: 'POST', path: '/api/trybe/sample-remind' },
  'brand.save': { worker: 'ah', method: 'PUT', path: '/api/accounts/:id' },
  'rules.save': { worker: 'profit', method: 'PUT', path: '/api/brand/rules' },
  'posts.save': { worker: 'ah', method: 'PUT', path: '/api/client-posts' },
  'expenses.save': { worker: 'profit', method: 'PUT', path: '/api/expenses' },
  'store.source': { worker: 'profit', method: 'PUT', path: '/api/store-source' },
  'attr.save': { worker: 'profit', method: 'PUT', path: '/api/attr-source' },
  'categories.save': { worker: 'ah', method: 'PUT', path: '/api/product-categories' },
  'read.approve': { worker: 'ah', method: 'POST', path: '/api/report-read/approve' },
  'report.send': { worker: 'ah', method: 'POST', path: '/api/report-send' },
  'meetings.pull': { worker: 'ah', method: 'POST', path: '/api/meetings/pull' },
  'meetings.keep': { worker: 'ah', method: 'POST', path: '/api/meetings/keep' },
  'report.skip': { worker: 'ah', method: 'POST', path: '/api/report-skip' },
  'report.link': { worker: 'ah', method: 'POST', path: '/api/report-link' },
  'layout.save': { worker: 'profit', method: 'PUT', path: '/api/dashboard' },
  'layout.use': { worker: 'profit', method: 'PUT', path: '/api/report-layout' },
  'brief.send':     { worker: 'ah', method: 'POST', path: '/api/brief-send' },
  'brief.skip':     { worker: 'ah', method: 'POST', path: '/api/brief-skip' },
  'brief.post':     { worker: 'ah', method: 'PUT',  path: '/api/brief-client-post' },
  'brief.note':     { worker: 'ah', method: 'PUT',  path: '/api/brief-note' },
  'brief.draft':    { worker: 'ah', method: 'POST', path: '/api/brief-draft' },
  'ask.send':  { worker: 'ah', method: 'POST', path: '/api/ask' },
  'ask.apply': { worker: 'ah', method: 'POST', path: '/api/ask/apply' },
  'notes.send': { worker: 'ah', method: 'POST', path: '/api/notes' },
  'notes.status': { worker: 'ah', method: 'PUT', path: '/api/notes/status' },
  'tests.save': { worker: 'ah', method: 'POST', path: '/api/abtests' },
  'tests.read': { worker: 'ah', method: 'POST', path: '/api/abtests/read' },
  'tests.remove': { worker: 'ah', method: 'DELETE', path: '/api/abtests' },
  'adtags.check': { worker: 'ah', method: 'POST', path: '/api/adtags/apply' },
  'adtags.apply': { worker: 'ah', method: 'POST', path: '/api/adtags/apply' },
  'google.suffix': { worker: 'ah', method: 'POST', path: '/api/google/write' },
  'google.check': { worker: 'ah', method: 'POST', path: '/api/google/write' },
  'google.write': { worker: 'ah', method: 'POST', path: '/api/google/write' },
  'pixel.set': { worker: 'profit', method: 'POST', path: '/api/shopify/pixel' },
  'clients.preview': { worker: 'ah', method: 'POST', path: '/api/clients/preview' },
  'plan.save': { worker: 'profit', method: 'PUT', path: '/api/plan' },
  'cal.save': { worker: 'ah', method: 'POST', path: '/api/calendar/event' },
  'cal.move': { worker: 'ah', method: 'POST', path: '/api/calendar/move' },
  'cal.end': { worker: 'ah', method: 'POST', path: '/api/calendar/end' },
  'cal.cancel': { worker: 'ah', method: 'DELETE', path: '/api/calendar/event?id=:id' },
  'cal.restore': { worker: 'ah', method: 'POST', path: '/api/calendar/restore' },
  'auto.save': { worker: 'ah', method: 'PUT', path: '/api/automations' },
  'auto.delete': { worker: 'ah', method: 'DELETE', path: '/api/automations?id=:id' },
  'auto.power': { worker: 'ah', method: 'POST', path: '/api/automations/power' },
  'auto.test': { worker: 'ah', method: 'POST', path: '/api/automations/test' },
  'auto.draft': { worker: 'ah', method: 'POST', path: '/api/automations/draft' },
  'team.save': { worker: 'ah', method: 'PUT', path: '/api/team' },
  'clients.invite': { worker: 'ah', method: 'POST', path: '/api/clients/invite' },
  'clients.remove': { worker: 'ah', method: 'POST', path: '/api/clients/remove' },
  'clients.access': { worker: 'ah', method: 'POST', path: '/api/clients/access' },
  'ai.settings': { worker: 'ah', method: 'PUT', path: '/api/ask/settings' },
  'ai.brief': { worker: 'ah', method: 'PUT', path: '/api/ask/brief' },
  'agency.save': { worker: 'ah', method: 'PUT', path: '/api/settings' },
  'requests.reply': { worker: 'ah', method: 'POST', path: '/api/requests/reply' },
  'requests.decide': { worker: 'ah', method: 'POST', path: '/api/requests/decide' },
  'requests.done': { worker: 'ah', method: 'POST', path: '/api/requests/done' },
  'requests.new': { worker: 'ah', method: 'POST', path: '/api/requests' },
};
await ok('WRITES is exactly the reviewed list and frozen', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(WRITES)), ALLOWED);
  assert.ok(Object.isFrozen(WRITES));
  for (const k of Object.keys(WRITES)) assert.ok(Object.isFrozen(WRITES[k]), k + ' is frozen');
});
await ok('write.js exports write, WRITES, setWriter, reportError and reportSeen only', async () => {
  const mod = await import('../write.js');
  assert.deepEqual(Object.keys(mod).sort(), ['WRITES', 'reportError', 'reportSeen', 'setWriter', 'write']);
});
await ok('a name off the list is refused before any request', async () => {
  setWriter(null);
  const seen = [];
  globalThis.fetch = async url => { seen.push(String(url)); return { ok: true, status: 200, json: async () => ({}) }; };
  for (const name of ['anything.else', 'toString', '__proto__', 'constructor', '', undefined]) {
    await assert.rejects(write(name, {}), e => e instanceof ApiError && e.status === 0 && e.message === 'Not in v6 yet');
  }
  assert.deepEqual(seen, []);
});
await ok('a view only teammate sends only its own prefs, bell and sign in; See as client (a client preview) sends nothing', async () => {
  const { setSession } = await import('../session.js');
  const sent = [];
  setWriter((name, body) => { sent.push(name); return { ok: true }; });
  setSession({ me: { email: 'viewer@example.com', role: 'team', access: 'viewer' } });
  for (const name of ['notes.send', 'meta.write', 'brand.save', 'report.send', 'mywork.plan', 'prod.decide']) {
    await assert.rejects(write(name, {}), e => e instanceof ApiError && e.status === 403 && /view-only/.test(e.message), name);
  }
  for (const name of ['me.prefs', 'me.delivery', 'notices.done']) await write(name, {});
  assert.deepEqual(sent, ['me.prefs', 'me.delivery', 'notices.done']);
  setSession({ me: { email: 'avery@example.com', role: 'team' } });
  await write('notes.send', {});
  assert.deepEqual(sent.slice(-1), ['notes.send'], 'a teammate who can change things is not held');
  /* a client preview in this tab: every name is held, even the ones a client may send */
  const store = new Map();
  globalThis.sessionStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const { LS6, preview } = await import('../config.js');
  store.set(LS6.preview, JSON.stringify({ token: 'mds.client', email: 'client@example.com', name: 'Client', exp: Date.now() + 3600e3 }));
  assert.equal(preview().email, 'client@example.com');
  for (const name of ['prod.decide', 'notes.send', 'me.prefs']) await assert.rejects(write(name, {}), e => e instanceof ApiError && e.status === 403 && /See as client/.test(e.message), name);
  assert.deepEqual(sent.slice(-1), ['notes.send'], 'nothing more was sent');
  store.set(LS6.preview, JSON.stringify({ token: 'mds.client', email: 'client@example.com', exp: Date.now() - 1 }));
  assert.equal(preview(), null, 'a preview past its time is no preview');
  store.clear();
  delete globalThis.sessionStorage;
  setWriter(null);
});
await ok('every request write() makes goes to the ah or profit worker, never the engine', async () => {
  setWriter(null);
  setReader(null);
  const seen = [];
  globalThis.fetch = async (url, init = {}) => { seen.push({ url: String(url), init }); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
  /* prod.upload sends a file (its body is the file, the query in the address) */
  const FILE_WRITES = new Set(['prod.upload', 'prod.poster']);
  /* the four steps of a parts upload are sent by prod.upload alone (tests/uploadparts.mjs); by name they are refused */
  const PART_STEPS = new Set(['prod.upstart', 'prod.uppart', 'prod.upfinish', 'prod.upabort']);
  for (const name of PART_STEPS) await assert.rejects(write(name, { act: 'brand_northlake_golf' }), e => e instanceof ApiError && e.status === 0, name);
  assert.equal(seen.length, 0, 'nothing sent for a step by name');
  for (const name of Object.keys(ALLOWED).filter(n => !PART_STEPS.has(n))) await write(name, FILE_WRITES.has(name) ? { file: new Blob(['x'], { type: 'image/png' }), query: { id: 'card_1', kind: 'version', name: 'a.png' } } : { act: 'brand_northlake_golf' });
  const w = workers();
  assert.equal(seen.length, Object.keys(ALLOWED).length - PART_STEPS.size);
  for (const s of seen) {
    assert.ok(s.url.startsWith(w.ah + '/') || s.url.startsWith(w.profit + '/'), s.url);
    assert.ok(!s.url.startsWith(w.engine), s.url + ' is not the engine');
  }
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
});
await ok('a file write sends the file as the body with its type, the query in the address, and refuses a body with no file', async () => {
  setWriter(null);
  const seen = [];
  globalThis.fetch = async (url, init = {}) => { seen.push({ url: String(url), init }); return { ok: true, status: 200, json: async () => ({ ok: true, file: { version: 2 } }) }; };
  const file = new Blob(['PNG'], { type: 'image/png' });
  const j = await write('prod.upload', { file, query: { id: 'card_434', kind: 'version', name: 'a b.png', ad: '434-1', log: '1', empty: '' } });
  assert.equal(j.file.version, 2);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, workers().ah + '/api/production/upload?id=card_434&kind=version&name=a+b.png&ad=434-1&log=1');
  assert.equal(seen[0].init.body, file, 'the file itself, not JSON');
  assert.equal(seen[0].init.headers['Content-Type'], 'image/png');
  assert.match(seen[0].init.headers.Authorization, /^Bearer /);
  await assert.rejects(write('prod.upload', { query: { id: 'x' } }), e => e instanceof ApiError && e.status === 0 && /Pick a file/.test(e.message));
  assert.equal(seen.length, 1, 'nothing sent without a file');
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
});
await ok('no XMLHttpRequest, sendBeacon or WebSocket', () => {
  const words = ['XMLHttp' + 'Request', 'send' + 'Beacon', 'new Web' + 'Socket', 'Event' + 'Source('];
  const bad = others.filter(f => words.some(w => fs.readFileSync(f, 'utf8').includes(w)));
  assert.deepEqual(bad.map(rel), []);
});

done('readonly');
