// node tests/topbar3.mjs (from profit/v6). Dec 7, pass 3: (1) a page is never emptied to make room for the next one
// (router.js present(): the old page stays until the new one has content, a skeleton the page's size after GRACE, one
// swap); (2) the bell's quick answers (bell-model.js quickOf / clearable: Done, Hide for today, Clear all); (3) the bar's
// spacing pass (one 8px gap, whole pixel pills). No DOM, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';

globalThis.window = globalThis.window || Object.assign(new EventTarget(), { scrollY: 0, scrollTo() {} });
globalThis.location = globalThis.location || { hash: '', search: '?sample=1', hostname: '127.0.0.1' };
globalThis.history = globalThis.history || { replaceState() {} };
const R = await import('../router.js');
const M = await import('../bell-model.js');
const tick = ms => new Promise(r => setTimeout(r, ms));

/* a staged frame and a page body: what went on screen, in order */
function rig({ staged = true } = {}) {
  const log = [];
  const el = { kids: [], get firstChild() { return this.kids[0] || null; }, querySelector(sel) { return this.kids.find(k => k.skel && /skel/.test(sel)) || null; } };
  const frame = { staged, placeholder: () => log.push('skeleton'), commit: () => { log.push('page:' + el.kids.map(k => k.t).join('+')); return true; } };
  return { log, el, frame };
}

await ok('a page that draws fast goes on screen in one swap: no skeleton, no blank', async () => {
  const { log, el, frame } = rig();
  const w = R.present(frame, el, () => true, () => frame.commit(), { skeleton: () => null });
  el.kids.push({ t: 'ads' });
  w.rendered();
  await tick(R.GRACE + 80);
  assert.deepEqual(log, ['page:ads']);
});

await ok('a page whose render imports its view (empty at first) is not shown empty: it swaps in once it has drawn', async () => {
  const { log, el, frame } = rig();
  const w = R.present(frame, el, () => true, () => frame.commit());
  w.rendered();                          // render() returned, the body is still empty (import('./meta7.js') pending)
  await tick(60);
  assert.deepEqual(log, [], 'the old page stays: ' + log.join(','));
  el.kids.push({ t: 'meta7' });          // the import landed and drew
  await tick(80);
  assert.deepEqual(log, ['page:meta7']);
});

await ok('a slow page: the old page stays for GRACE ms, then ONE skeleton, then the page (never blank between)', async () => {
  const { log, el, frame } = rig();
  const w = R.present(frame, el, () => true, () => frame.commit());
  await tick(R.GRACE + 60);
  assert.deepEqual(log, ['skeleton']);
  el.kids.push({ t: 'store' }); w.rendered();
  await tick(80);
  assert.deepEqual(log, ['skeleton', 'page:store']);
});

await ok('a page that draws its own skeleton first waits for real content until GRACE, then goes on with its skeleton', async () => {
  const { log, el, frame } = rig();
  const w = R.present(frame, el, () => true, () => frame.commit());
  el.kids.push({ t: 'own-skel', skel: true }); w.rendered();
  await tick(60);
  assert.deepEqual(log, [], 'not yet');
  await tick(R.GRACE);
  assert.equal(log.at(-1), 'page:own-skel');
  assert.equal(log.filter(x => x.startsWith('page')).length, 1, 'swapped once');
});

await ok('a page left before it drew never goes on screen', async () => {
  const { log, el, frame } = rig();
  let live = true;
  const w = R.present(frame, el, () => live, () => frame.commit());
  live = false; el.kids.push({ t: 'old' }); w.rendered();
  await tick(R.GRACE + 80);
  assert.deepEqual(log, []);
});

await ok('the first page after a reload (nothing to keep) puts the skeleton up at once', async () => {
  const { log, el, frame } = rig();
  const w = R.present(frame, el, () => true, () => frame.commit(), { now: true });
  assert.deepEqual(log, ['skeleton']);
  w.stop();
});

await ok('the router and the shell: no blank body between pages (source)', () => {
  const router = fs.readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  const shell = fs.readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  const frameFn = shell.slice(shell.indexOf('export function frame('), shell.indexOf('/* The line\'s tabs as links'));
  assert.ok(!/swap\(S\.body\)/.test(frameFn), 'frame() never empties the body on screen');
  assert.ok(/position: 'fixed'/.test(shell) && /visibility: 'hidden'/.test(shell), 'the next page draws off screen at the page width');
  assert.ok(/frame\.restage\(\)/.test(router), 'a newer answer draws off screen too');
  assert.ok(!/el\.replaceChildren\(S \? S\.skeleton/.test(router), 'the router never paints its skeleton over a drawn page');
});

/* ---------- the bell's quick answers ---------- */
const N = (kind, extra = {}) => ({ notice: { id: 'n_' + kind, kind, state: 'open', ...extra }, text: kind });
await ok('an open alert offers Hide for today; a tell offers Done; both are notices.done { id, done: true }', () => {
  const a = M.quickOf(N('alert')), t = M.quickOf(N('tell'));
  assert.equal(a.label, 'Hide for today'); assert.equal(a.name, 'notices.done'); assert.deepEqual(a.body, { id: 'n_alert', done: true });
  assert.equal(t.label, 'Done'); assert.deepEqual(t.body, { id: 'n_tell', done: true });
  assert.ok(a.tip && t.tip, 'each has a tooltip');
  /* the same write the full Notifications page sends (noticeAnswers) */
  const pageHide = M.noticeAnswers(N('alert').notice).find(x => x.body && x.body.done);
  const pageDone = M.noticeAnswers(N('tell').notice).find(x => x.body && x.body.done);
  assert.deepEqual(a.body, pageHide.body); assert.deepEqual(t.body, pageDone.body);
});

await ok('a proposal or a release keeps its Answer and gets Hide for today (a per-person snooze); an answered notice has none', () => {
  for (const k of ['proposal', 'release']) {
    const q = M.quickOf(N(k), { now: Date.parse('2026-12-07T15:00:00') });
    assert.equal(q.label, 'Hide for today'); assert.equal(q.name, 'me.prefs');
    const [[key, v]] = Object.entries(q.body.nudge);
    assert.equal(key, 'bell:n:n_' + k); assert.equal(v.state, 'snoozed');
    assert.equal(v.until, new Date(2026, 11, 8).getTime(), 'until the next midnight');
  }
  assert.equal(M.quickOf(N('tell', { state: 'done' })), null);
});

await ok('a card notice is Mark read; a production alert row is Mark read (seen)', () => {
  const card = M.quickOf(N('tell', { button: { kind: 'card', card: 'c1' } }));
  assert.equal(card.label, 'Mark read'); assert.deepEqual(card.body, { id: 'n_tell', done: true });
  const prod = M.quickOf({ prod: { id: 'al_1', card_id: 'card_434' }, text: 'Casey asked for changes' });
  assert.equal(prod.label, 'Mark read'); assert.equal(prod.local, 'alertseen'); assert.equal(prod.body.card_id, 'card_434');
});

await ok('a task, a setup line, a Slack ask, a card: Done with the My day write; a view only login hides it for today instead', async () => {
  const { tickOf } = await import('../pages/my-day/model.js');
  const task = { item: { source: 'task', ref: 't9' }, text: 'Brief' }, onb = { item: { source: 'onboard', id: 'onb:x' }, text: 'Setup' };
  assert.equal(M.quickOf(task).name, 'me.prefs', 'view only: Hide for today');
  for (const r of [task, onb]) { const q = M.quickOf(r, { canTick: true }); const t = tickOf(r.item); assert.equal(q.name, t.name); assert.deepEqual(q.body, t.body); }
  const ask = M.quickOf({ item: { source: 'slack', id: 'slack:C1:123.4' } }, { canTick: true });
  assert.equal(ask.name, 'mywork.done'); assert.deepEqual(ask.body, { key: 'slack:C1:123.4', done: true });
  assert.equal(M.quickOf({ items: [{}], item: { source: 'task', ref: 'a' }, text: '2 tasks late' }, { canTick: true }).label, 'Hide for today', 'a grouped row');
  assert.equal(M.quickOf({ agency: true, kind: 'calls', brand: 'Northlake Golf', text: '8 ad suggestions' }, { canTick: true }).label, 'Hide for today');
});

await ok('every Needs you row of every sample person has a way off, and Clear all takes them all', async () => {
  const { resetSample, PEOPLE } = await import('../pages/my-day/sample.js');
  const { loadBell } = await import('../bell.js');
  const { useFixtures } = await import('./_fixtures.mjs');
  await useFixtures();
  const { session, setSession } = await import('../session.js');
  resetSample();
  for (const p of PEOPLE) {
    setSession({ me: { ...session().me, email: p.email } });
    const b = await loadBell();
    assert.ok(b.needs.length, p.email + ' has rows');
    for (const r of b.needs) assert.ok(M.quickOf(r, { canTick: true }), 'no way off: ' + JSON.stringify(r.text));
    assert.equal(M.clearable(b.needs, { canTick: true }).length, b.needs.length);
    assert.equal(new Set(b.needs.map(M.snoozeKey)).size, b.needs.length, 'one key per row');
  }
});

await ok('Hide for today: the snoozed row leaves Needs you (the count) until its time is up, then comes back', () => {
  const now = Date.parse('2026-12-07T15:00:00');
  const rows = [{ items: [{}], text: '2 tasks late' }, { agency: true, kind: 'calls', brand: 'A', text: '8 ad suggestions' }];
  const nudge = { [M.snoozeKey(rows[0])]: { state: 'snoozed', until: M.endOfDay(now) } };
  const b = M.applySnooze({ needs: rows, watching: [], done: [] }, nudge, now);
  assert.equal(M.countOf(b), 1); assert.equal(b.watching[0].when, 'hidden for today');
  assert.equal(M.countOf(M.applySnooze({ needs: rows, watching: [], done: [] }, nudge, M.endOfDay(now) + 1)), 2, 'back tomorrow');
});

await ok('a Hide for today in the sample world is kept and the bell reads it back (count, My day and Notifications share it)', async () => {
  const { loadBell, bellWrite } = await import('../bell.js');
  const before = await loadBell();
  const row = before.needs.find(r => r.agency);
  const q = M.quickOf(row);
  const prof = await import('../pages/profile/sample.js');
  prof.sampleApply(q.name, q.body);
  const after = await loadBell();
  assert.equal(M.countOf(after), M.countOf(before) - 1);
  assert.ok(!after.needs.some(r => M.snoozeKey(r) === M.snoozeKey(row)));
  prof.sampleApply('me.prefs', { nudge: { [M.snoozeKey(row)]: { state: null } } });
  assert.equal(M.countOf(await loadBell()), M.countOf(before));
});

await ok('the bell panel: Done / Hide for today beside Open, Clear all, the row folds away and the count drops at once (source)', () => {
  const bell = fs.readFileSync(new URL('../bell.js', import.meta.url), 'utf8');
  assert.ok(/quickOf\(r, \{ canTick \}\)/.test(bell), 'each row asks the model');
  assert.ok(/'Clear all'/.test(bell));
  assert.ok(/setCount\(\{ \.\.\.data, needs: needsNow\(\) \}\)/.test(bell), 'the badge drops before the write');
  assert.ok(/bl-leave/.test(bell) && /bl-leave/.test(fs.readFileSync(new URL('../pages/my-day/style.js', import.meta.url), 'utf8')), 'the exit fold');
  assert.ok(!/\u2014/.test(bell), 'no em dashes');
});

/* ---------- the bar's spacing ---------- */
await ok('the bar: one 8px gap everywhere, no extra margin, every phone row 1 control 36px with the same edge; pills snapped to whole pixels', () => {
  const css = fs.readFileSync(new URL('../v7-system.css', import.meta.url), 'utf8');
  const pass = css.slice(css.indexOf('/* Spacing pass (Cole, Dec 7'));
  assert.ok(pass.length > 100, 'the spacing pass block is there');
  assert.ok(/\.top-desk, [^{]*\.ctlrow, [^{]*\.top-slot,[^{]*\.top-phone, [^{]*\.tb7-row2 \{ gap: 8px; \}/.test(pass));
  assert.ok(/> \.brand-sw, [^{]*> \.tseg \{ margin: 0; \}/.test(pass));
  assert.ok(/width: 36px; min-width: 36px;/.test(pass));
  const shell = fs.readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.ok(/export function snapPills/.test(shell) && /Math\.ceil\(w\)/.test(shell));
});

done('topbar3.mjs');
