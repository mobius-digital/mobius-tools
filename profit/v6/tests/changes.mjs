// node tests/changes.mjs (from profit/v6). Changes: which rows can be undone (made in the app, under 24 hours, not
// undone), a sample Yes lands first with its write id, client line and Undo, an Undo reads Undone, the agency list
// names a brand on every row, and a client sees only rows with a client line and no names.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { fixture } from '../data.js';
import { write, setWriter } from '../write.js';
import { session, setSession } from '../session.js';
import { setMode } from '../modes.js';
import { windowFor, localDate } from '../window.js';
import { callsFor } from '../calls.js';
import { sampleWrite, resetSample, sampleLog } from '../pages/ads/write-sample.js';
import { writeOf, undoneSet, canUndo, actRow, checkMove, makeMove, undoMoves, clientLine, UNDO_MS } from '../pages/ads/act-model.js';
import { teamRows, fromRaw, clientRows, agencyRows, dayGroups, filterRows, counts, fromUpdates } from '../pages/changes/model.js';
import { changesFor, throughToday } from '../pages/changes/reads.js';

await useFixtures();
setMode('rules');
const nl = () => session().brands.find(b => b.id === NL);
/* the clock is pinned: the fixture log runs Nov 25 to 29, so "last 7 days" must not move with the real date */
const CLOCK = Date.parse('2026-11-30T18:00:00Z');
const win = () => windowFor(nl(), { preset: '7d' }, CLOCK);
/* a window through today, for the rows a sample Yes writes now (the list follows the date bar's dates, audit 12-06) */
const winNow = () => windowFor(nl(), { preset: 'custom', from: '2026-11-23', to: localDate(nl().tz) });

await ok('writeOf, undoneSet, canUndo on the fixture log (24 hour edge, already undone)', async () => {
  const { rows } = await fixture('activities');
  const by = id => rows.find(r => r.id === id);
  assert.equal(writeOf(by('act_nl_2')), null, 'a Meta row naming a write is not an app write');
  assert.equal(writeOf(by('manual:nl_write_1')), 'mw_nl1');
  assert.equal(writeOf(by('manual:nl_write_2')), 'mw_nl2');
  assert.equal(writeOf(fromRaw(by('manual:nl_write_1'))), 'mw_nl1', 'the metrics row shape too');
  const u = undoneSet(rows);
  assert.ok(u.has('mw_nl2')); assert.ok(!u.has('mw_nl1'));
  const t = teamRows(rows.map(fromRaw));
  const w1 = t.find(r => r.write === 'mw_nl1'), w2 = t.find(r => r.write === 'mw_nl2');
  assert.equal(w1.app, true); assert.equal(w1.via, 'in the app'); assert.equal(w1.undone, false); assert.equal(w2.undone, true);
  const at = Date.parse(w1.at), s = session();
  assert.equal(canUndo(w1, s, at + UNDO_MS - 60e3), true);
  assert.equal(canUndo(w1, s, at + UNDO_MS), false, '24 hours on the dot is too late');
  assert.equal(canUndo(w2, s, Date.parse(w2.at) + 60e3), false, 'already undone');
  assert.equal(canUndo(t.find(r => r.id === 'act_nl_2'), s, at), false, 'no write id');
  assert.equal(canUndo(w1, { ...s, asClient: true }, at + 60e3), false, 'See as client');
});

await ok('after a sample Yes the brand list holds the new row first: in the app, the write id, the client line, Undo on', async () => {
  resetSample(); setWriter(sampleWrite);
  const call = (await callsFor(nl())).calls.find(c => c.id === 'bl_nl_1');
  const c = actRow(call);
  const plan = await checkMove(write, c, { sample: true });
  const why = clientLine(c);
  const r = await makeMove(write, c, plan, why);
  assert.equal(r.writeId, 'mw_s1');
  const d = await changesFor(nl(), winNow());
  const first = d.rows[0];
  assert.equal(first.app, true); assert.equal(first.write, 'mw_s1'); assert.equal(first.clientWhy, why); assert.equal(first.undone, false);
  assert.equal(first.cat, 'ad_paused'); assert.match(first.what, /Turn off ad "Driver drop \| UGC"/);
  assert.match(first.who, /^Sam Rivera in /);
  assert.equal(canUndo(first, session(), Date.now(), nl()), true);
});
await ok('after Undo the row reads Undone and an Undone row follows', async () => {
  const u = await undoMoves(write, NL, ['mw_s1']);
  assert.equal(u.ok, true);
  const d = await changesFor(nl(), winNow());
  const row = d.rows.find(r => r.write === 'mw_s1');
  assert.equal(row.undone, true);
  assert.equal(canUndo(row, session(), Date.now(), nl()), false);
  assert.match(d.rows[0].what, /^Undone: /);
  assert.equal((await undoMoves(write, NL, ['mw_s1'])).fails[0], 'Already undone.');
  setWriter(null);
});
await ok('WRITES-2: a write changed again since is refused and named in changed; Undo anyway sends force: true', async () => {
  const sent = [];
  const fake = async (name, body) => { sent.push({ name, body }); return body.force ? { ok: true } : { error: 'Someone changed this again since your write.', need: 'changed' }; };
  const r = await undoMoves(fake, NL, ['mw_x']);
  assert.equal(r.ok, false); assert.deepEqual(r.changed, ['mw_x']); assert.match(r.fails[0], /changed this again since/);
  const f = await undoMoves(fake, NL, r.changed, { force: true });
  assert.equal(f.ok, true); assert.deepEqual(f.changed, []);
  assert.deepEqual(sent.map(x => x.body), [{ act: NL, write: 'mw_x' }, { act: NL, write: 'mw_x', force: true }]);
  /* a pair where one comes back and one changed since: undone names the one that came back */
  const pair = await undoMoves(async (n, b) => (b.write === 'mw_a' ? { ok: true } : { error: 'changed', need: 'changed' }), NL, ['mw_a', 'mw_b']);
  assert.deepEqual([pair.ok, pair.undone, pair.changed], [false, ['mw_a'], ['mw_b']]);
  assert.ok(sent.every(x => x.name === 'meta.undo'));
});
await ok('the agency list has a brand on every row, only the changes that matter', async () => {
  const d = await changesFor(null, windowFor(null, { preset: '7d' }, CLOCK));
  assert.equal(d.agency, true);
  assert.ok(d.rows.length >= 3);
  assert.ok(d.rows.every(r => r.brandName && r.brandId), 'a brand on every row');
  assert.ok(d.rows.some(r => r.brandName === 'Copper Kettle Pets') && d.rows.some(r => r.brandName === 'Northlake Golf'));
  assert.ok(d.rows.every(r => r.app || /^(budget|new_|campaign_|ad_paused|adset_paused|bid_|targeting|manual)/.test(r.cat || '')));
  const a = agencyRows([fromRaw({ id: 'x', act_id: NL, event_time: new Date().toISOString(), category: 'name', summary: 'Renamed' })], { names: { [NL]: 'Northlake Golf' } });
  assert.equal(a.rows.length, 0); assert.equal(a.other, 1, 'a rename is counted, not listed');
});
await ok('a client sees only rows with a client line, never a name, never an undone write', async () => {
  setSession({ asClient: true });
  const d = await changesFor(nl(), win(), { client: true });
  assert.equal(d.client, true);
  assert.ok(d.rows.length >= 1);
  assert.ok(d.rows.every(r => r.who === null && r.via === '' && r.why && !r.write && !r.undone));
  assert.ok(!d.rows.some(r => /Write mw_|From the Buyer list/.test(r.why)), 'the team reason never shows');
  setSession({ asClient: false });
  const t = teamRows([fromRaw({ id: 'a', act_id: NL, event_time: '2026-11-29T10:00:00Z', event_type: 'locus_write', actor: 'Sam Rivera', category: 'budget', summary: 'Budget', reason: 'internal', client_why: 'We raised it.', note: 'Write mw_x1.' }),
    fromRaw({ id: 'b', act_id: NL, event_time: '2026-11-29T11:00:00Z', actor: 'Sam Rivera', category: 'budget', summary: 'Budget', reason: 'internal only' })]);
  const cr = clientRows(t);
  assert.deepEqual(cr.map(r => [r.id, r.who, r.why]), [['a', null, 'We raised it.']]);
  const up = fromUpdates([{ id: 1, at: '2026-11-29T10:00:00Z', platform: 'meta', category: 'budget', summary: 'Budget up', why: 'We raised it.', name: 'BFCM', level: 'campaign' }, { id: 2, platform: 'google' }, { id: 3, platform: 'tiktok' }]);
  /* 2026-12-02: Google changes made from a table carry a client line too; TikTok's never come through */
  assert.equal(up.length, 2); assert.equal(up[0].who, null); assert.equal(up[0].level, 'Campaign'); assert.equal(up[1].platform, 'google');
});
await ok('day groups newest first, filters and counts', () => {
  const rows = teamRows([
    fromRaw({ id: '1', act_id: NL, event_time: '2026-11-29T15:00:00Z', category: 'budget', summary: 'a', manual: 1 }),
    fromRaw({ id: '2', act_id: NL, event_time: '2026-11-30T15:00:00Z', category: 'ad_paused', summary: 'b' }),
    fromRaw({ id: '3', act_id: NL, event_time: '2026-11-30T18:00:00Z', category: 'name', summary: 'c' }),
    fromRaw({ id: '4', act_id: NL, event_time: '2026-11-30T19:00:00Z', category: 'budget', summary: 'd', confirmed: -1 }),
  ]);
  assert.equal(rows.length, 3, 'a dismissed row is left out');
  const g = dayGroups(rows, 'America/Chicago');
  assert.deepEqual(g.map(x => x.day), ['2026-11-30', '2026-11-29']);
  assert.deepEqual(g[0].rows.map(x => x.r.id), ['3', '2']);
  assert.deepEqual(filterRows(rows, { kind: 'off' }).map(r => r.id), ['2']);
  assert.deepEqual(filterRows(rows, { key: true }).map(r => r.id), ['1']);
  const c = counts(rows);
  assert.equal(c.total, 3); assert.equal(c.budget, 1); assert.equal(c.off, 1);
});
await ok('the window runs through today', () => {
  const w = { from: '2026-11-21', to: '2026-11-27' };
  assert.equal(throughToday(w, 'America/Chicago', Date.parse('2026-11-28T18:00:00Z')).to, '2026-11-28');
  assert.equal(throughToday({ from: '2026-11-28', to: '2026-11-28' }, 'America/Chicago', Date.parse('2026-11-28T18:00:00Z')).to, '2026-11-28');
});
await ok('the sample log is the worker row shape', () => {
  const r = sampleLog()[0];
  for (const k of ['id', 'act_id', 'event_time', 'event_type', 'actor', 'object_type', 'object_id', 'object_name', 'category', 'summary', 'reason', 'note', 'confirmed', 'manual', 'client_why', 'account_name']) assert.ok(k in r, k);
  assert.equal(r.event_type, 'locus_write');
  resetSample();
});

done('changes');
