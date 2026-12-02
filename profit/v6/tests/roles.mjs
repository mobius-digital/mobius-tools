// node tests/roles.mjs (from profit/v6). The one rights check (session.js can, 2026-12-01 audit ISO-2) and what each
// person gets: a view only teammate (/api/me access: 'viewer') presses nothing; a client, See as client and a client
// preview neither; the owner only for 'owner'. Every page's own check is can() now, so the five copies agree.
// Brand settings: a client and See as client get Goals and Costs only (ISO-4). See as client in real mode is the
// owner's, through clients.preview (ISO-6); the sample world keeps the flag and never asks for a design or gallery page
// as a client (ISO-13).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { can, viewOnly, setSession, session } from '../session.js';
import { canWrite as adsWrite } from '../pages/ads/act-model.js';
import { canAct, canOpen } from '../pages/approvals/model.js';
import { canApply } from '../pages/ask/model.js';
import { canWrite as creativeWrite } from '../pages/creative/model.js';
import { canWrite as creatorsWrite } from '../pages/creators/model.js';
import { perms, sectionsFor, sectionFor } from '../pages/settings/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const OWNER = { role: 'owner', me: { email: 'sam@example.com', role: 'owner' } };
const TEAM = { role: 'team', me: { email: 'avery@example.com', role: 'team' } };
const VIEWER = { role: 'team', me: { email: 'riley@example.com', role: 'team', access: 'viewer' } };
const CLIENT = { role: 'client', me: { email: 'dana@example.com', role: 'client' } };
const AS_CLIENT = { role: 'client', realRole: 'owner', asClient: true, me: OWNER.me };
const PREVIEW = { role: 'client', realRole: 'client', asClient: true, preview: { email: 'dana@example.com', name: 'Dana' }, me: CLIENT.me };

await ok('can(): the team and the owner write; a viewer, a client, See as client and a client preview do not', () => {
  assert.equal(can(OWNER), true); assert.equal(can(TEAM), true);
  for (const s of [VIEWER, CLIENT, AS_CLIENT, PREVIEW, null, {}]) assert.equal(can(s), false, JSON.stringify(s));
  assert.equal(can(OWNER, 'owner'), true); assert.equal(can(TEAM, 'owner'), false); assert.equal(can(VIEWER, 'owner'), false);
  /* the older spellings of view only still count */
  for (const me of [{ role: 'viewer' }, { viewer: true }, { read_only: true }, { access: 'Viewer' }]) assert.equal(viewOnly({ me }), true);
  assert.equal(viewOnly(TEAM), false);
});

await ok('every page check is can(): Ads, Approvals, Ask, Production, Creators, Brand settings agree on each person', () => {
  for (const s of [OWNER, TEAM, VIEWER, CLIENT, AS_CLIENT, PREVIEW]) {
    const want = can(s);
    assert.equal(adsWrite(s), want, 'ads ' + JSON.stringify(s.me));
    assert.equal(canAct(s), want && canOpen(s), 'approvals');
    assert.equal(canApply(s), want, 'ask');
    assert.equal(creativeWrite(s), want, 'production');
    assert.equal(creatorsWrite(s), want, 'creators');
    assert.equal(perms(s).save, want, 'settings');
  }
  assert.equal(adsWrite(TEAM, { handsOff: true }), false, 'a hands off brand still has no Yes');
  /* no page keeps its own copy of the viewer rule any more */
  for (const f of ['pages/ads/act-model.js', 'pages/approvals/model.js', 'pages/ask/model.js', 'pages/creative/model.js', 'pages/settings/model.js']) {
    assert.ok(!/me\.access/.test(src(f)), f + ' reads me.access itself');
  }
});

await ok('a view only teammate: no meeting boxes, no Pull tasks, no note button, no My day writes, no report panel', () => {
  assert.match(src('pages/meetings/meeting.js'), /if \(!can\(ctx\.session\)\)/);
  assert.match(src('pages/meetings/past.js'), /can\(ctx\.session\) \? h\('button'/);
  assert.match(src('pages/notes/sheet.js'), /if \(viewOnly\(session\(\)\)\) return;/);
  assert.match(src('pages/my-day/index.js'), /writes: team && can\(session\(\)\)/);
  assert.match(src('pages/reports/report.js'), /const canEdit = ctx => !asClient\(\) && can\(ctx\.session\);/);
});

await ok('Brand settings: a client and See as client get Goals and Costs only; the team every section', () => {
  const ids = s => sectionsFor(s).map(x => x.id);
  assert.deepEqual(ids(CLIENT), ['goals', 'costs']);
  assert.deepEqual(ids(AS_CLIENT), ['goals', 'costs']);
  assert.deepEqual(ids(PREVIEW), ['goals', 'costs']);
  for (const s of [OWNER, TEAM, VIEWER]) assert.ok(['connections', 'store', 'handsoff'].every(id => ids(s).includes(id)));
  assert.equal(sectionFor('connections', CLIENT), 'goals', 'an address naming an agency section opens Goals');
  assert.equal(sectionFor('costs', CLIENT), 'costs');
  assert.equal(sectionFor('handsoff', OWNER), 'handsoff');
});

await ok('See as client: real mode is the owner\'s clients.preview, sample mode the flag; the session marks a preview as a client view', () => {
  const was = session();
  const s = setSession({ me: CLIENT.me, preview: { email: 'dana@example.com', name: 'Dana' } });
  assert.equal(s.asClient, true); assert.equal(s.role, 'client'); assert.equal(can(s), false);
  setSession({ preview: null, asClient: false, me: was.me });
  const shell = src('shell.js'), seeas = src('seeas.js');
  assert.match(shell, /if \(!SAMPLE && ss\.realRole !== 'owner'\) return \[\];/, 'the team gets no See as client in real mode');
  assert.match(seeas, /write\('clients\.preview', \{ email \}\)/);
  assert.match(seeas, /if \(SAMPLE\) \{[^}]*LS6\.asClient/);
  assert.match(src('config.js'), /const pv = preview\(\);\s+if \(pv\) return pv\.token;/, 'the preview token is the one every read and write sends');
  assert.match(src('app.js'), /preview\(\) && me && me\.role === 'client'/, 'a preview is not sent on to v5');
});

await ok('the sample world never opens the design sheet or the gallery for a client', () => {
  assert.match(src('router.js'), /SAMPLE && role !== 'client' && \(r\.top === 'design' \|\| r\.top === 'gallery'\)/);
});

await ok('a refused address that lands on the page already open is taken out of the bar', () => {
  const r = src('router.js');
  assert.match(r, /if \(typed !== href\(current\)\) \{ history\.replaceState\(null, '', href\(current\) \+ \(q \? '\?' \+ q : ''\)\); sayRefused\(raw, current\); \}/);
});

await ok('site storage blocked: preview() and token() answer nothing instead of throwing, so boot reaches sign in', async () => {
  const { preview, token } = await import('../config.js');
  const blocked = () => { throw new Error('Access is denied for this document.'); };
  Object.defineProperty(globalThis, 'sessionStorage', { get: blocked, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { get: blocked, configurable: true });
  try {
    assert.equal(preview(), null);
    assert.equal(token(), '');
  } finally { delete globalThis.sessionStorage; delete globalThis.localStorage; }
});

await ok('recheck leftovers: Ask, Tracking tags and the Profile Delete follow the same rule', () => {
  assert.match(src('shell.js'), /if \(viewOnly\(ss\) \|\| ss\.preview\) return null;/, 'no Ask button for a viewer or a preview');
  const tags = src('pages/tracking/tags.js');
  assert.match(tags, /const may = can\(ctx && ctx\.session\);/);
  assert.match(tags, /const nextBtn = \(\) => !may \? null/);
  assert.match(tags, /a\.state === 'standard' \|\| !may \? null/);
  assert.match(tags, /swap\(gBtn, !may \? null/);
  assert.match(src('pages/profile/reads.js'), /if \(pv && pv\.email\) return pv\.email\.toLowerCase\(\);/, 'a preview lists the client login\'s saved columns, not the owner\'s');
  assert.match(src('pages/profile/index.js'), /\(session\(\) \|\| \{\}\)\.preview \? null : button\('Delete'/);
  assert.match(src('pages/settings/index.js'), /'A 0 or blank box uses the standard rule\.'/);
});

await ok('a preview that runs out never falls back to the owner\'s token: token() is empty, lx:preview-ended fires, every write is held while a key is left', async () => {
  const { preview, previewEnded, token, LS6, LS } = await import('../config.js');
  const { write, setWriter } = await import('../write.js');
  const ss = new Map(), ls = new Map([[LS.tok, 'mds.owner']]);
  const fake = m => ({ getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) });
  globalThis.sessionStorage = fake(ss); globalThis.localStorage = fake(ls);
  const fired = [];
  globalThis.window = { dispatchEvent: e => { fired.push(e.type); return true; } };
  const sent = [];
  setWriter(name => { sent.push(name); return { ok: true }; });
  try {
    ss.set(LS6.preview, JSON.stringify({ token: 'mds.client', email: 'dana@example.com', exp: Date.now() + 3600e3 }));
    ss.set(LS6.asClient, '1');
    assert.equal(token(), 'mds.client', 'a live preview');
    /* the two hours are up */
    ss.set(LS6.preview, JSON.stringify({ token: 'mds.client', email: 'dana@example.com', exp: Date.now() - 1 }));
    assert.equal(preview(), null); assert.equal(previewEnded(), true);
    assert.equal(token(), '', 'not the owner\'s token under the client bar');
    assert.ok(fired.includes('lx:preview-ended'));
    await assert.rejects(write('notes.send', {}), e => e.status === 403 && /See as client/.test(e.message));
    /* only the flag left (the preview key gone): still ended, still held */
    ss.delete(LS6.preview);
    assert.equal(previewEnded(), true); assert.equal(token(), '');
    await assert.rejects(write('me.prefs', {}), e => e.status === 403);
    assert.deepEqual(sent, [], 'nothing was sent');
    /* both keys gone (app.js clearSeeAs runs before the reload lands): this page stays ended, the latch holds */
    ss.clear();
    const { previewLatched, seeAsMarked } = await import('../config.js');
    assert.equal(previewLatched(), true); assert.equal(seeAsMarked(), true, 'write.js still holds');
    assert.equal(token(), '', 'never the owner\'s token on this page');
    await assert.rejects(write('notes.send', {}), e => e.status === 403);
    assert.deepEqual(sent, [], 'nothing was sent');
    /* a read now goes out with no token at all, and nothing is kept on the device */
    const data = await import('../data.js');
    data.setReader(null);
    const auths = [];
    globalThis.fetch = async (url, init = {}) => { auths.push((init.headers || {}).Authorization); return { ok: true, status: 200, headers: { get: () => '' }, json: async () => ({ owner: 'answer' }) }; };
    try { await data.read('/api/brands', { worker: 'ah', fresh: true }); } catch {}
    assert.ok(auths.length && auths.every(a => a === 'Bearer '), 'every request after the end carries no token: ' + auths.join(','));
    await data.putSaved('probe', { owner: 'answer' });
    assert.equal(await data.getSaved('probe'), null, 'an answer after the end is kept nowhere');
    /* the owner's own view comes back after the reload (a new page, no latch): app.js clears the keys first */
  } finally { setWriter(null); delete globalThis.sessionStorage; delete globalThis.localStorage; delete globalThis.window; }
});

await ok('app.js ends an ended preview: cleared at boot, on lx:preview-ended, on a timer at its end, with a toast; real mode never keeps the flag alone', () => {
  const app = src('app.js');
  assert.match(app, /async function boot\(\) \{\s+if \(!SAMPLE && previewEnded\(\)\) await purgeSaved\(clearSeeAs\(\)\)/, 'cleared and its saved copies dropped at boot');
  assert.match(app, /seeAsEnding = true;\s+latchPreviewEnded\(\);[^\n]*\n\s+const was = clearSeeAs\(\);/, 'latched before the keys are cleared');
  assert.match(app, /purgeSaved\(was\)\.then\(go, go\)/);
  assert.match(app, /if \(endedWho && endedWho !== '1'\) purgeSaved\(endedWho\)/, 'and again after the reload');
  assert.match(app, /if \(pv && pv\.exp\) setTimeout\(/);
  assert.match(app, /See as client ended\. This is your own view again\./);
  assert.match(app, /else asClient = !!pv;/);
  assert.match(src('pages/ask/panel.js'), /if \(viewOnly\(ss\) \|\| ss\.preview \|\| ss\.asClient && ss\.realRole !== 'client'\) return null;/, 'Ctrl K and lx:ask open no Ask');
});

await ok('a 401 during a live preview ends it the same way: lx:preview-ended, so the latch holds before the keys go', async () => {
  const app = src('app.js');
  const line = app.split('\n').find(l => l.includes("addEventListener('lx:unauthorized'") && l.includes('preview()'));
  assert.ok(line && /window\.dispatchEvent\(new CustomEvent\('lx:preview-ended'\)\)/.test(line), line);
  assert.ok(!/location\.reload|removeItem/.test(line), 'no direct clear or reload on that path');
  assert.match(app, /e\.status === 401 && preview\(\)\) \{ await purgeSaved\(clearSeeAs\(\)\)/, 'a 401 at boot purges too');
  /* in a fresh page (its own process, no latch yet): the preview is live by the clock, the latch the event sets
     turns the token off at once, writes are held and nothing is kept, even though the preview key is still there */
  const { execFileSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const u = f => pathToFileURL(path.join(ROOT, f)).href;
  const script = `
    const m = new Map(), l = new Map([['pf_token', 'mds.owner']]);
    const fake = x => ({ getItem: k => (x.has(k) ? x.get(k) : null), setItem: (k, v) => x.set(k, String(v)), removeItem: k => x.delete(k) });
    globalThis.sessionStorage = fake(m); globalThis.localStorage = fake(l);
    const C = await import('${u('config.js')}');
    const D = await import('${u('data.js')}');
    const W = await import('${u('write.js')}');
    m.set(C.LS6.preview, JSON.stringify({ token: 'mds.client', email: 'dana@example.com', exp: Date.now() + 3600e3 }));
    m.set(C.LS6.asClient, '1');
    const out = { live: C.token() };
    C.latchPreviewEnded();
    out.after = C.token();
    let sent = 0; W.setWriter(() => { sent++; return {}; });
    try { await W.write('notes.send', {}); out.write = 'sent'; } catch (e) { out.write = e.status; }
    await D.putSaved('probe', { owner: 1 });
    out.kept = await D.getSaved('probe');
    out.sent = sent;
    console.log(JSON.stringify(out));`;
  const res = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' }).trim().split('\n').pop());
  assert.deepEqual(res, { live: 'mds.client', after: '', write: 403, kept: null, sent: 0 });
});

done('roles');
