// node tests/reportlayout.mjs (from profit/v6). The report builder (PR B): the catalog's layoutOrder, the pure layout
// edits (pages/reports/layout.js), the autosave (builder.js layoutSaver) through the two named writes, the team-only
// layout read, two brands with different orders, the client link that never prints a team-only or private block, and
// the import fences. No DOM, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done, NL, CK } from './_fixtures.mjs';
import { setReader, isSample } from '../data.js';
import { WRITES } from '../write.js';
import { CATALOG, BLOCK, DEFAULT_ORDER, layoutOrder, clientLayout } from '../kit/blocks-catalog.js';
import { fromSpec, toSpec, moveKey, moveTo, canMove, removeKey, addKey, available, isDefault, usedLayout, liveFrom } from '../pages/reports/layout.js';
import { layoutSaver, saverFor, forgetSavers, startOf, linkNote, focusAfterRemove, savedWords, NOT_SAVED, SAVE_HINT, GAVE_UP, NO_LINK_NOTE, BACKOFF, STALLED, onReportOf } from '../pages/reports/builder.js';
import { reportLayouts, reportFrozen } from '../pages/reports/reads.js';
import { sampleLayouts, sampleLayoutSave, sampleLayoutUse, sampleFrozenLayout, resetSampleLayouts } from '../pages/reports/sample.js';
import { publicView, sampleAnswer } from '../pages/reports/public.js';
import { cleanSpecV6, layoutFromRow } from '../../worker/src/dashboard.js';

const PAGE = [...DEFAULT_ORDER.page], LINK = [...DEFAULT_ORDER.link];
const src = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const importsOf = f => [...src(f).matchAll(/import\s[^;]*?from\s+'([^']+)'/g)].map(m => m[1]);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- the catalog's order ---------- */
await ok('layoutOrder: no layout, a bad one or an empty one = today\'s order', () => {
  for (const l of [null, undefined, {}, { order: 'read' }, { order: [] }, { order: ['nope', 'toString', '__proto__'] }]) {
    assert.deepEqual(layoutOrder(l, 'page'), PAGE);
    assert.deepEqual(layoutOrder(l, 'link', { client: true }), LINK);
  }
});
await ok('layoutOrder: deduped, top zone first, private out for a client and on the link, page-only out on the link', () => {
  const l = { order: ['best_ads', 'note', 'read', 'changes', 'best_ads', 'agency_margin', 'numbers', 'store_strip'] };
  assert.deepEqual(layoutOrder(l, 'page'), ['read', 'numbers', 'best_ads', 'note', 'changes', 'agency_margin', 'store_strip'], 'the team page keeps what it is given');
  assert.deepEqual(layoutOrder(l, 'page', { client: true }), ['read', 'numbers', 'best_ads', 'changes', 'store_strip']);
  assert.deepEqual(layoutOrder(l, 'link', { client: true }), ['read', 'numbers', 'best_ads']);
  assert.deepEqual(clientLayout(l), { v: 1, order: ['read', 'numbers', 'best_ads'] });
});

/* ---------- layout.js ---------- */
await ok('toSpec and fromSpec round trip, and the server keeps the order (cleanSpecV6, layoutFromRow)', () => {
  const order = ['read', 'numbers', 'best_ads', 'by_platform', 'plan'];
  const spec = toSpec(order, NL);
  assert.equal(spec.v, 6); assert.equal(spec.kind, 'report'); assert.equal(spec.template, 'both'); assert.equal(spec.scope, NL);
  assert.deepEqual(fromSpec(spec), order);
  const c = cleanSpecV6(spec, NL);
  assert.ok(c.spec, c.error);
  assert.deepEqual(fromSpec(c.spec), order);
  assert.deepEqual(layoutFromRow({ id: 'db_0123456789', act_id: NL, spec_json: JSON.stringify(c.spec) }, { act: NL, period: 'weekly' }).order, order);
  assert.deepEqual(fromSpec({ v: 5, kind: 'report', sections: [] }), [], 'a v5 dashboard is never a layout');
  assert.deepEqual(fromSpec(toSpec(['note', 'agency_margin', 'zzz', 'read'], NL)), ['read'], 'private and unknown blocks never reach a spec');
});
await ok('moves stay inside their zone: nothing above the top pair, a top block never below the body', () => {
  assert.deepEqual(moveKey(PAGE, 'read', -1), ['read', 'numbers', ...PAGE.slice(2)], 'the top pair may swap');
  assert.deepEqual(moveKey(PAGE, 'read', 1), PAGE, 'read cannot drop below the top zone');
  assert.deepEqual(moveKey(PAGE, 'month_pace', -1), PAGE, 'a body block cannot rise above the top zone');
  assert.equal(canMove(PAGE, 'numbers', -1), false); assert.equal(canMove(PAGE, 'read', 1), false); assert.equal(canMove(PAGE, 'month_pace', -1), false);
  assert.equal(canMove(PAGE, 'store_strip', 1), false); assert.equal(canMove(PAGE, 'best_ads', -1), true);
  assert.deepEqual(moveTo(PAGE, 'store_strip', 0), ['numbers', 'read', 'store_strip', ...PAGE.slice(2, -1)], 'dragged to the very top lands first in the body');
  assert.deepEqual(moveTo(PAGE, 'numbers', 99), ['read', 'numbers', ...PAGE.slice(2)], 'dragged to the bottom stays in the top zone');
  const noTop = removeKey(removeKey(PAGE, 'read'), 'numbers');
  assert.deepEqual(moveTo(noTop, 'plan', 0)[0], 'plan', 'no top zone: a body block may lead');
});
await ok('remove keeps at least one block; add puts a block at the end of its zone; available lists the rest', () => {
  assert.deepEqual(removeKey(['plan'], 'plan'), ['plan']);
  assert.deepEqual(removeKey(PAGE, 'changes'), PAGE.filter(k => k !== 'changes'));
  assert.deepEqual(addKey(['numbers', 'best_ads'], 'read'), ['numbers', 'read', 'best_ads'], 'a top block joins the top zone');
  assert.deepEqual(addKey(['numbers', 'best_ads'], 'changes'), ['numbers', 'best_ads', 'changes']);
  assert.deepEqual(addKey(['numbers'], 'agency_margin'), ['numbers'], 'a private block is never added');
  assert.deepEqual(available(PAGE), [], 'every built block is on the default page');
  const left = available(['plan']).map(x => x.key);
  assert.deepEqual(left, CATALOG.filter(e => e.built && !e.private && e.key !== 'plan').map(e => e.key));
  assert.ok(!left.includes('note') && !left.includes('agency_margin'));
  assert.equal(isDefault(PAGE), true); assert.equal(isDefault(moveKey(PAGE, 'read', -1)), false);
});
await ok('usedLayout: sent = its frozen layout; a draft = the live one for the team; a client never a live one', () => {
  const frozen = { v: 1, order: ['read', 'best_ads'] }, live = { v: 1, order: ['numbers', 'plan'] };
  assert.equal(usedLayout({ sent: true, team: true, frozen, live }), frozen);
  assert.equal(usedLayout({ sent: true, team: false, frozen, live }), frozen);
  assert.equal(usedLayout({ sent: true, team: true, frozen: null, live }), null, 'sent before layouts: today\'s order, never today\'s live layout');
  assert.equal(usedLayout({ sent: false, team: true, frozen, live }), live);
  assert.equal(usedLayout({ sent: false, team: false, frozen, live }), null);
  assert.equal(usedLayout({ sent: false, team: true, live: { order: [] } }), null);
  const row = { id: 'db_1', spec: toSpec(['plan', 'read'], NL) };
  assert.deepEqual(liveFrom(row, 'weekly'), { v: 1, order: ['read', 'plan'] });
  assert.equal(liveFrom({ id: 'db_2', spec: { ...toSpec(['plan'], NL), template: 'monthly' } }, 'weekly'), null, 'a monthly-only layout leaves weekly alone');
  assert.equal(liveFrom(null, 'weekly'), null);
});

/* ---------- the autosave (builder.js) ---------- */
const recorder = (answer = (name, body) => ({ id: body.id || 'db_aaaaaaaaaa', report_layout_id: 'db_aaaaaaaaaa' })) => {
  const calls = [];
  return { calls, send: async (name, body) => { calls.push({ name, body: structuredClone(body) }); return typeof answer === 'function' ? answer(name, body) : answer; } };
};
await ok('changes in a burst make one save: the named write, a v6 spec, use: true; the id rides on the next save', async () => {
  const r = recorder(), states = [];
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 5, onState: x => states.push(x.kind) });
  s.change(moveKey(PAGE, 'read', -1)); s.change(removeKey(PAGE, 'changes')); s.change(['read', 'numbers', 'best_ads']);
  await sleep(30); await s.flush();
  assert.equal(r.calls.length, 1, 'one save for the burst');
  assert.equal(r.calls[0].name, 'layout.save'); assert.ok('layout.save' in WRITES);
  assert.equal(r.calls[0].body.act, NL); assert.equal(r.calls[0].body.use, true); assert.equal(r.calls[0].body.id, undefined, 'the first save makes the row');
  assert.deepEqual(fromSpec(r.calls[0].body.spec), ['read', 'numbers', 'best_ads']);
  s.change(['numbers']); await s.flush();
  assert.equal(r.calls[1].body.id, 'db_aaaaaaaaaa', 'later saves update the same row');
  assert.ok(states.includes('saved')); assert.equal(s.saved(), true);
});
await ok('a failed save is kept and tried again; a refusal says the server words and stops', async () => {
  let n = 0;
  const r = recorder(() => { if (++n === 1) throw Object.assign(new Error('Failed to reach'), { status: 0 }); return { id: 'db_bbbbbbbbbb' }; });
  const states = [];
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1, backoff: [5], onState: x => states.push(x) });
  s.change(['plan', 'numbers']);
  await sleep(40); await s.flush();
  assert.equal(r.calls.length, 2, 'tried again');
  assert.deepEqual(fromSpec(r.calls[1].body.spec), ['numbers', 'plan'], 'the same order was kept');
  assert.ok(states.some(x => x.kind === 'error' && x.retrying)); assert.equal(states[states.length - 1].kind, 'saved');
  const no = recorder(() => { throw Object.assign(new Error('Report layouts are for the Mobius team for now.'), { status: 403 }); });
  const st2 = [];
  const s2 = layoutSaver({ act: NL, send: no.send, sample: false, delay: 1, backoff: [5], onState: x => st2.push(x), onGiveUp: () => {} });
  s2.change(['plan']); await sleep(30); await s2.flush();
  assert.equal(no.calls.length, 1, 'a 403 is not retried');
  assert.equal(st2.find(x => x.kind === 'error').retrying, false);
  assert.equal(NOT_SAVED, 'Not saved. Kept in this tab; retrying.');
});
await ok('the status words: "Saved 9:14 AM. Changes save as you make them."', () => {
  const at = new Date(); at.setHours(9, 14, 0, 0);
  assert.equal(savedWords(at), 'Saved 9:14 AM. ' + SAVE_HINT);
  assert.equal(SAVE_HINT, 'Changes save as you make them.');
});
await ok('Back to the default order clears the brand\'s layout through layout.use with layout_id null', async () => {
  const r = recorder({ ok: true, report_layout_id: null });
  const s = layoutSaver({ act: CK, send: r.send, sample: false, delay: 50 });
  s.change(['plan']);
  await s.reset();
  assert.deepEqual(r.calls, [{ name: 'layout.use', body: { act: CK, layout_id: null } }], 'the pending change is dropped, one clear is sent');
  assert.ok('layout.use' in WRITES);
});

/* ---------- the review fixes (PR B round 2) ---------- */
const fail = status => Object.assign(new Error(status ? 'No' : 'Failed to reach'), { status });
const until = async (fn, ms = 400) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(2); } return true; };
await ok('1: one saver per brand; a reopen reuses its id and waiting order; retries back off 4s, 8s, 16s, then stop with a toast', async () => {
  forgetSavers();
  assert.deepEqual([...BACKOFF], [4000, 8000, 16000]);
  let gave = 0;
  const r = recorder(() => { throw fail(0); });
  const a = saverFor(NL, { send: r.send, sample: false, delay: 1, backoff: [5, 10, 20], id: 'db_1111111111', onGiveUp: () => gave++ });
  assert.equal(saverFor(NL, { id: 'db_2222222222' }), a, 'the same saver on reopen');
  assert.equal(a.id(), 'db_1111111111', 'a known id is never swapped');
  assert.notEqual(saverFor(CK, { send: r.send, sample: false }), a, 'another brand, another saver');
  const states = [];
  a.attach({ onState: x => states.push(x) });
  a.change(['plan', 'read']);
  assert.ok(await until(() => gave === 1, 600), 'gave up');
  assert.equal(r.calls.length, 4, 'the first try and three retries, no more');
  assert.ok(r.calls.every(c => c.body.id === 'db_1111111111'));
  assert.deepEqual(states.filter(x => x.kind === 'error').map(x => !!x.retrying), [true, true, true, false]);
  assert.equal(states[states.length - 1].gaveUp, true);
  await sleep(40);
  assert.equal(r.calls.length, 4, 'stopped: no timer left');
  assert.equal(gave, 1, 'one toast');
  assert.equal(a.waiting(), true, 'the order is kept in this tab');
  const start = startOf({ current: null, rows: [], currentId: null, saver: a });
  assert.deepEqual(start.order, ['read', 'plan'], 'a reopen starts from the waiting order');
  assert.equal(start.id, 'db_1111111111'); assert.equal(start.inUse, true);
  assert.equal(GAVE_UP, 'Report layout not saved. Try again.');
  assert.ok(/onGiveUp = \(\) => toast\(GAVE_UP, \{ tone: 'bad' \}\)/.test(src('../pages/reports/builder.js')), 'the default give-up is a toast');
  a.stop(); forgetSavers();
});
await ok('1: a save that lands after the drawer closed still calls onLanded (the page redraws)', async () => {
  let n = 0, landed = 0;
  const r = recorder(() => { if (++n === 1) throw fail(503); return { id: 'db_3333333333' }; });
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1, backoff: [10], onGiveUp: () => {} });
  s.attach({ onLanded: () => landed++ });
  s.change(['numbers']);
  assert.ok(await until(() => landed === 1), 'the late retry landed and was heard');
  assert.equal(s.landings(), 1); assert.equal(s.waiting(), false);
  assert.ok(/onLanded\(\) \{ if \(open\) landedOpen = true; else onDone\(\); \}/.test(src('../pages/reports/builder.js')), 'closed = redraw at once');
});
await ok('2: a reset runs on the chain after the save on its way; a failed save cannot re-arm after it; busy while it runs', async () => {
  let release;
  const gate = new Promise(res => { release = res; });
  const r = recorder(async name => { if (name === 'layout.save') { await gate; throw fail(0); } return { ok: true, report_layout_id: null }; });
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1, backoff: [5], onGiveUp: () => {} });
  s.change(['plan']);
  await until(() => r.calls.length === 1);
  const p = s.reset();
  assert.equal(s.busy(), true, 'rows go off while the reset is on its way');
  assert.equal(r.calls.length, 1, 'the clear waits for the save in flight');
  release();
  await p;
  assert.equal(s.busy(), false);
  assert.deepEqual(r.calls.map(c => c.name), ['layout.save', 'layout.use']);
  await sleep(30);
  assert.equal(r.calls.length, 2, 'the failed save never came back after the reset');
  assert.equal(s.waiting(), false); assert.equal(s.want(), null); assert.equal(s.known(), true);
  assert.deepEqual(startOf({ saver: s, rows: [{ id: 'db_x' }] }).order, PAGE, 'reopened after a reset: the default order');
  const b = src('../pages/reports/builder.js');
  assert.ok(/const busy = \(\) => saver\.busy\(\);/.test(b) && /if \(on && !busy\(\)\)/.test(b) && /if \(busy\(\)\) b\.disabled = true;/.test(b), 'rows and adds are off while busy');
});
await ok('3: after a reset the next edit updates the brand row (no orphan); nothing in use starts from the default order', async () => {
  const rows = [{ id: 'db_4444444444', spec: toSpec(['plan', 'read'], NL) }];
  const st = startOf({ current: null, rows, currentId: null });
  assert.deepEqual(st.order, PAGE, 'nothing in use: the default order, not the old row order');
  assert.equal(st.id, 'db_4444444444', 'the row id rides apart from the order');
  assert.equal(st.inUse, false);
  const live = startOf({ current: rows[0], rows, currentId: 'db_4444444444' });
  assert.deepEqual(live.order, ['read', 'plan']); assert.equal(live.inUse, true);
  const r = recorder();
  const s = layoutSaver({ act: NL, id: st.id, send: r.send, sample: false, delay: 1 });
  s.change(removeKey(PAGE, 'changes')); await s.flush();
  assert.equal(r.calls[0].body.id, 'db_4444444444', 'an update, never an INSERT');
  assert.ok(/saverFor\(brand\.id, \{ id: \(current \|\| rows\[0\] \|\| \{\}\)\.id \|\| null \}\)/.test(src('../pages/reports/builder.js')));
  assert.ok(/rows: d\.layouts \? d\.layouts\.rows : \[\]/.test(src('../pages/reports/report.js')), 'the page hands the rows over');
});
await ok('4: after Remove, focus goes to the neighbor Remove (or the block Add); after a reset, to the list', () => {
  assert.deepEqual(focusAfterRemove(['read', 'numbers', 'plan'], 'numbers'), ['plan', 'remove'], 'the row now in its place');
  assert.deepEqual(focusAfterRemove(['read', 'numbers', 'plan'], 'plan'), ['numbers', 'remove'], 'the last row: the one above');
  assert.deepEqual(focusAfterRemove(['read', 'plan'], 'plan'), ['plan', 'add'], 'one block left cannot go: the Add button');
  assert.deepEqual(focusAfterRemove(['plan'], 'plan'), ['plan', 'remove'], 'nothing removed');
  const b = src('../pages/reports/builder.js');
  assert.ok(/commit\(removeKey\(order, k\), focusAfterRemove\(order, k\)\)/.test(b));
  assert.ok(/\(b \|\| list\)\.focus\(\)/.test(b) && /tabindex: '-1', 'aria-label': 'Blocks on the report, in order'/.test(b), 'focus stays inside the panel');
  const reset = b.slice(b.indexOf("resetBtn.addEventListener('click'"), b.indexOf('return openPanel('));
  assert.ok(/list\.focus\(\);\s*\}\);\s*$/.test(reset), 'the reset ends on the list');
});
await ok('5: a final 4xx drops only the refused order, never a newer change', async () => {
  let release;
  const gate = new Promise(res => { release = res; });
  let n = 0;
  const r = recorder(async () => { if (++n === 1) { await gate; throw fail(400); } return { id: 'db_5555555555' }; });
  const states = [];
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1, onState: x => states.push(x) });
  s.change(['plan']);
  await until(() => r.calls.length === 1);
  s.change(['read', 'plan']);           // a newer change while the first is on its way
  release();
  await until(() => r.calls.length === 2, 300);
  await s.flush();
  assert.equal(r.calls.length, 2, 'the newer change was still sent');
  assert.deepEqual(fromSpec(r.calls[1].body.spec), ['read', 'plan']);
  assert.ok(states.some(x => x.kind === 'error' && x.retrying === false));
  const solo = recorder(() => { throw fail(422); });
  const s2 = layoutSaver({ act: NL, send: solo.send, sample: false, delay: 1 });
  s2.change(['plan']); await sleep(10); await s2.flush();
  assert.equal(s2.waiting(), false, 'alone, the refused order is dropped');
});
await ok('6: the drop handler clears dragKey too', () => {
  const b = src('../pages/reports/builder.js');
  const drop = b.slice(b.indexOf("li.addEventListener('drop'"), b.indexOf('return li;'));
  assert.ok(/const from = dragKey; dragKey = null;/.test(drop));
});
await ok('7: a quiet line when no block in the layout is on the client link', () => {
  assert.equal(NO_LINK_NOTE, 'No block here is on the client link, so the link shows the standard report.');
  assert.equal(linkNote(['changes', 'month_pace', 'store_strip']), NO_LINK_NOTE);
  assert.equal(linkNote(['changes', 'best_ads']), null);
  assert.equal(linkNote(PAGE), null);
  assert.ok(/note\.hidden = !linkNote\(order\);/.test(src('../pages/reports/builder.js')));
});

/* ---------- the read, two brands ---------- */
/* ---------- the final round (PR B round 3) ---------- */
await ok('F1: a reopen starts from the saver only while it has unsaved work; else from the page\'s fresh read', async () => {
  const fresh = { id: 'db_6666666666', spec: toSpec(['numbers', 'day_by_day'], NL) };
  let release;
  const gate = new Promise(res => { release = res; });
  let n = 0;
  const r = recorder(async () => { if (++n === 2) await gate; return { id: 'db_6666666666' }; });
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1 });
  s.change(['plan', 'read']); await s.flush();
  assert.equal(s.unsaved(), false);
  const read = startOf({ current: fresh, rows: [fresh], currentId: fresh.id, saver: s });
  assert.deepEqual(read.order, ['numbers', 'day_by_day'], 'nothing unsaved: the fresh read wins over this tab\'s last ask');
  assert.equal(read.inUse, true);
  s.change(['plan']);
  assert.deepEqual(startOf({ current: fresh, rows: [fresh], currentId: fresh.id, saver: s }).order, ['plan'], 'a change waiting wins');
  await until(() => r.calls.length === 2);
  assert.equal(s.waiting(), false); assert.equal(s.unsaved(), true, 'a save on its way is unsaved work');
  assert.deepEqual(startOf({ current: fresh, rows: [fresh], currentId: fresh.id, saver: s }).order, ['plan'], 'a save in flight wins');
  release(); await s.flush();
  assert.deepEqual(startOf({ current: fresh, rows: [fresh], currentId: fresh.id, saver: s }).order, ['numbers', 'day_by_day'], 'landed: the fresh read again');
  assert.ok(/saver && saver\.known\(\) && saver\.unsaved\(\)/.test(src('../pages/reports/builder.js')));
});
await ok('F1: a final refusal sets the wanted order back to the last one the server took, or clears known', async () => {
  let n = 0;
  const r = recorder(() => { if (++n === 2) throw fail(400); return { id: 'db_7777777777' }; });
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1 });
  s.change(['read', 'plan']); await s.flush();
  s.change(['plan']); await sleep(10); await s.flush();
  assert.equal(r.calls.length, 2);
  assert.deepEqual(s.want(), ['read', 'plan'], 'back to the order the server took'); assert.equal(s.known(), true);
  assert.equal(s.waiting(), false);
  const reset = recorder(name => { if (name === 'layout.save') throw fail(422); return { ok: true, report_layout_id: null }; });
  const s3 = layoutSaver({ act: NL, send: reset.send, sample: false, delay: 50 });
  await s3.reset();
  s3.change(['plan']); await s3.flush();
  assert.equal(s3.want(), null, 'after a reset the server took: back to the default order'); assert.equal(s3.known(), true);
  const solo = recorder(() => { throw fail(403); });
  const s2 = layoutSaver({ act: NL, send: solo.send, sample: false, delay: 1 });
  s2.change(['plan']); await sleep(10); await s2.flush();
  assert.equal(s2.want(), null); assert.equal(s2.known(), false, 'nothing ever taken: nothing known');
  assert.deepEqual(startOf({ saver: s2, rows: [] }).order, PAGE);
});
await ok('F2: a change waiting with no timer says it saves with the next change, and the drawer sends it on open', async () => {
  assert.equal(STALLED, 'Not saved yet. It saves with your next change.');
  const r = recorder(() => { throw fail(0); });
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1, backoff: [2], onGiveUp: () => {} });
  s.change(['plan']);
  assert.equal(s.stalled(), false, 'a debounce is set');
  assert.ok(await until(() => r.calls.length === 2 && s.stalled()), 'gave up: waiting with no timer');
  const failedReset = recorder(name => { if (name === 'layout.use') throw fail(0); return { id: 'db_8888888888' }; });
  const s2 = layoutSaver({ act: NL, send: failedReset.send, sample: false, delay: 50 });
  s2.change(['plan']);
  await s2.reset().catch(() => {});
  assert.equal(s2.stalled(), true, 'a failed reset leaves the change waiting with no timer');
  const b = src('../pages/reports/builder.js');
  assert.ok(/saver\.stalled\(\) \? STALLED : saver\.waiting\(\) \? NOT_SAVED : SAVE_HINT/.test(b), 'the opening line');
  assert.ok(/s\.gaveUp \? STALLED/.test(b), 'after the retries run out');
  assert.ok(/setStatus\(saver\.stalled\(\) \? STALLED : 'Not saved: '/.test(b), 'after a failed reset');
  assert.ok(/if \(saver\.stalled\(\)\) saver\.flush\(\);/.test(b), 'the drawer sends a stalled change on open');
  assert.ok(b.indexOf('if (saver.stalled()) saver.flush();') > b.indexOf('saver.attach({'), 'after the drawer hears the saver');
});
await ok('F3: a failed save never cuts short or pushes back a newer change\'s debounce; the retry arms only for its own order', async () => {
  for (const [delay, backoff, at, want] of [[60, [5], 25, 1], [30, [400], 120, 2]]) {
    let release;
    const gate = new Promise(res => { release = res; });
    let n = 0;
    const r = recorder(async () => { if (++n === 1) { await gate; throw fail(0); } return { id: 'db_9999999999' }; });
    const s = layoutSaver({ act: NL, send: r.send, sample: false, delay, backoff, onGiveUp: () => {} });
    s.change(['plan']); s.flush();
    await until(() => r.calls.length === 1);
    s.change(['read', 'plan']);           // the newer change, on its own debounce
    release();
    await sleep(at);
    if (want === 1) assert.equal(r.calls.length, 1, 'the debounce was not cut short by the retry');
    else assert.equal(r.calls.length, 2, 'the debounce was not pushed back by the retry');
    await s.flush();
    assert.deepEqual(fromSpec(r.calls[r.calls.length - 1].body.spec), ['read', 'plan'], 'the newer order is what went');
    assert.equal(r.calls.length, 2, 'no retry of the old order');
    s.stop();
  }
});
await ok('F4: stop() means no retry arms after it, even for a save already on its way; the change stays waiting', async () => {
  let release;
  const gate = new Promise(res => { release = res; });
  const r = recorder(async () => { await gate; throw fail(0); });
  const s = layoutSaver({ act: NL, send: r.send, sample: false, delay: 1, backoff: [2], onGiveUp: () => {} });
  s.change(['plan']);
  await until(() => r.calls.length === 1);
  s.stop();
  release();
  await sleep(40);
  assert.equal(r.calls.length, 1, 'nothing armed after stop');
  assert.equal(s.waiting(), true); assert.equal(s.stalled(), true);
  assert.ok(/if \(stopped\) return;/.test(src('../pages/reports/builder.js')));
});
await ok('F5: a save landing after close redraws only while the route is still that brand\'s report page', () => {
  const b = { id: NL, slug: 'north-loop' };
  assert.equal(onReportOf({ view: 'brand', brand: 'north-loop', line: 'reports', tab: 'weekly' }, b), true);
  assert.equal(onReportOf({ view: 'brand', brand: 'north-loop', line: 'reports', tab: 'monthly' }, b), true);
  assert.equal(onReportOf({ view: 'brand', brand: 'north-loop', line: 'reports', tab: 'recaps' }, b), false, 'another Reports tab');
  assert.equal(onReportOf({ view: 'brand', brand: 'north-loop', line: 'meta', tab: 'index' }, b), false, 'another page');
  assert.equal(onReportOf({ view: 'brand', brand: 'clark', line: 'reports', tab: 'weekly' }, b), false, 'another brand');
  assert.equal(onReportOf({ view: 'agency', brand: 'all', line: 'reports', tab: 'weekly' }, b), false, 'the agency view');
  assert.equal(onReportOf(null, b), false); assert.equal(onReportOf({ line: 'reports', tab: 'weekly', brand: 'north-loop' }, null), false);
  const r = src('../pages/reports/report.js');
  assert.ok(/import \{ refresh, currentRoute \} from '\.\.\/\.\.\/router\.js';/.test(r));
  assert.ok(/onDone: \(\) => \{ if \(onReportOf\(currentRoute\(\), d\.b\)\) refresh\(\); \}/.test(r), 'the redraw is guarded by the route');
  assert.equal(fs.readFileSync(new URL('../router.js', import.meta.url), 'utf8').includes('onReportOf'), false, 'router.js is untouched');
});
await ok('the layout read is team only: allowed false asks nothing; the team asks profit with v=6, fresh', async () => {
  const seen = [];
  setReader(async (path, o) => { seen.push([path, o.worker]); return { dashboards: [{ id: 'db_cccccccccc', act: NL, spec: toSpec(['read', 'plan'], NL) }, { id: 'db_dddddddddd', act: NL, spec: { v: 5, blocks: [] } }], report_layout_id: 'db_cccccccccc' }; });
  const none = await reportLayouts({ id: NL }, { allowed: false });
  assert.deepEqual(none.rows, []); assert.equal(none.current, null); assert.deepEqual(seen, [], 'a client or See as client never reads layouts');
  const got = await reportLayouts({ id: NL }, { allowed: true });
  assert.deepEqual(seen, [['/api/dashboards?act=' + NL + '&v=6', 'profit']]);
  assert.equal(got.rows.length, 1, 'only v6 report rows'); assert.equal(got.currentId, 'db_cccccccccc');
  assert.deepEqual(liveFrom(got.current, 'weekly').order, ['read', 'plan']);
  setReader(async () => { throw new Error('down'); });
  assert.equal((await reportLayouts({ id: NL }, { allowed: true })).state, 'error');
  setReader(null);
});
await ok('two brands keep two different orders (sample store), and the sample saver writes there', async () => {
  resetSampleLayouts();
  setReader(async () => ({}), { sample: true });
  assert.equal(isSample(), true);
  const a = layoutSaver({ act: NL, delay: 1 }), b = layoutSaver({ act: CK, delay: 1 });
  a.change(['read', 'numbers', 'best_ads', 'plan']); b.change(['numbers', 'store_strip', 'day_by_day']);
  await a.flush(); await b.flush();
  const la = await reportLayouts({ id: NL }, { allowed: true }), lb = await reportLayouts({ id: CK }, { allowed: true });
  assert.deepEqual(liveFrom(la.current, 'weekly').order, ['read', 'numbers', 'best_ads', 'plan']);
  assert.deepEqual(liveFrom(lb.current, 'monthly').order, ['numbers', 'store_strip', 'day_by_day']);
  assert.notEqual(la.currentId, lb.currentId);
  await a.reset();
  assert.equal((await reportLayouts({ id: NL }, { allowed: true })).current, null, 'Northlake back to the default');
  assert.ok((await reportLayouts({ id: CK }, { allowed: true })).current, 'Copper Kettle untouched');
  setReader(null);
});
await ok('a sent sample report keeps the layout of its first read; later changes never move it', async () => {
  resetSampleLayouts();
  setReader(async () => ({}), { sample: true });
  const p = { kind: 'weekly', from: '2026-11-09', to: '2026-11-15' }, prev = { kind: 'weekly', from: '2026-11-02', to: '2026-11-08' };
  const row = sampleLayoutSave(NL, { spec: toSpec(['read', 'best_ads'], NL), use: true });
  const first = await reportFrozen({ id: NL }, p, prev);
  assert.deepEqual(first.data.layout, { v: 1, order: ['read', 'best_ads'] }, 'frozen as { v: 1, order } only');
  sampleLayoutSave(NL, { id: row.id, spec: toSpec(['plan'], NL), use: true });
  assert.deepEqual((await reportFrozen({ id: NL }, p, prev)).data.layout.order, ['read', 'best_ads'], 'frozen as sent');
  assert.equal((await reportFrozen({ id: CK }, p, prev)).data.layout, undefined, 'a brand with no layout freezes none');
  assert.deepEqual(sampleLayoutUse(NL, null), { ok: true, report_layout_id: null });
  assert.deepEqual(sampleLayouts(NL).report_layout_id, null);
  assert.equal(sampleFrozenLayout(NL, p, null).order[0], 'read');
  setReader(null);
});

/* ---------- the client link ---------- */
await ok('a client link never prints a team-only or private block, whatever the layout says', () => {
  const a = sampleAnswer(new URLSearchParams('sample=1'));
  a.report.data.layout = { v: 1, id: 'db_eeeeeeeeee', name: 'Team layout', order: ['agency_margin', 'note', 'changes', 'month_pace', 'store_strip', 'best_ads', 'constructor', 'read'] };
  const v = publicView(a);
  assert.deepEqual(v.order, ['read', 'best_ads']);
  assert.ok(!JSON.stringify(v).includes('db_eeeeeeeeee') && !JSON.stringify(v).includes('Team layout'));
  /* the renderer owns a section per link block only, never a page-only or private one */
  const pub = src('../pages/reports/public.js');
  const sec = pub.slice(pub.indexOf('const SECTIONS = {'), pub.indexOf('};', pub.indexOf('const SECTIONS = {')));
  const keys = [...sec.matchAll(/^\s{4}([a-z_]+): \(\) =>/gm)].map(m => m[1]);
  assert.deepEqual(keys.sort(), CATALOG.filter(e => e.link && !e.private).map(e => e.key).sort());
});
await ok('the link draws the layout\'s order; ?layout= in the sample world; no layout = today\'s order', () => {
  assert.deepEqual(publicView(sampleAnswer(new URLSearchParams('sample=1'))).order, LINK);
  assert.deepEqual(publicView(sampleAnswer(new URLSearchParams('sample=1&layout=numbers,best_ads,read'))).order, ['numbers', 'read', 'best_ads'], 'the top zone leads, in the order given');
  assert.deepEqual(publicView(sampleAnswer(new URLSearchParams('sample=1&layout=plan,day_by_day'))).order, ['plan', 'day_by_day']);
  assert.deepEqual(publicView(sampleAnswer(new URLSearchParams('sample=1&layout=agency_margin'))).order, LINK, 'nothing usable = today\'s order');
});

/* ---------- fences ---------- */
await ok('import fences: layout.js reads the catalog only; the public page never imports the builder, layouts or write', () => {
  assert.deepEqual(importsOf('../pages/reports/layout.js'), ['../../kit/blocks-catalog.js']);
  assert.deepEqual(importsOf('../kit/blocks-catalog.js'), [], 'the catalog has no imports');
  for (const f of ['../pages/reports/public.js', '../report.html']) {
    const imp = importsOf(f);
    for (const b of ['builder.js', 'layout.js', 'reads.js', 'write.js', 'session.js', 'router.js']) assert.ok(!imp.some(i => i.endsWith('/' + b)), `${f} imports ${b}`);
    assert.ok(!/api\/dashboards|report-layout|layout\.save|layout\.use/.test(src(f)), f + ' names no layout route or write');
  }
  const b = src('../pages/reports/builder.js');
  assert.ok(!/window\.confirm|\bconfirm\(/.test(b.replace(/confirmBox\(/g, '')), 'an in-app confirm only');
  assert.ok(/'layout\.save'/.test(b) && /'layout\.use'/.test(b));
  const r = src('../pages/reports/report.js');
  assert.ok(/reportLayouts\(b, \{ allowed: canEdit\(ctx\) \}\)/.test(r), 'the page asks for layouts behind canEdit');
  /* one button by the title for desktop and phone (the phone top row slot cut the brand name) */
  assert.ok(/headActions: \[TEAM \? layoutButton\(d\) : null, every\]/.test(r) && !/phoneAction: TEAM/.test(r), 'the builder button is team only, by the title on a desktop and a phone');
  assert.ok(/layoutOrder\(d\.layout, 'page', \{ client: !TEAM \}\)/.test(r), 'a client view drops private blocks');
  for (const f of ['../pages/reports/builder.js', '../pages/reports/layout.js']) assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(src(f)), f + ' has no long dashes');
});

done('reportlayout');
