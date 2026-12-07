// node tests/changes-audit.mjs (from profit/v6). The 12-06 audit fixes on Changes: a launch is one row with a count,
// Meta's words in plain words (On, Off, campaign), a new ad set tagged Ad set, boilerplate is not a reason, pages of 50,
// and the list keeps to the date bar's dates.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { session } from '../session.js';
import { APP_NAME } from '../config.js';
import { windowFor } from '../window.js';
import { teamRows, fromRaw, groupLaunches, plainWords, levelOf, realReason, pageOf, counts } from '../pages/changes/model.js';
import { changesFor } from '../pages/changes/reads.js';

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);

await ok('a launch is one row: 31 new ads in one minute by one person -> "Launched 31 new ads in Warm States Test"', async () => {
  const raw = [];
  for (let i = 1; i <= 31; i++) raw.push(fromRaw({ id: 'n' + i, act_id: NL, event_time: '2026-12-05T19:28:' + String(i).padStart(2, '0') + 'Z', actor: 'Cole', category: 'new_creative', object_type: 'AD', object_name: 'Warm States Test | Static ' + i, summary: 'New ad' }));
  raw.push(fromRaw({ id: 'b1', act_id: NL, event_time: '2026-12-05T19:28:40Z', actor: 'Cole', category: 'budget', summary: 'Budget $100/day to $150/day' }));
  raw.push(fromRaw({ id: 'n99', act_id: NL, event_time: '2026-12-05T21:00:00Z', actor: 'Cole', category: 'new_creative', object_name: 'Solo ad', summary: 'New ad' }));
  const rows = groupLaunches(teamRows(raw));
  assert.equal(rows.length, 3);
  const g = rows.find(r => r.count);
  assert.equal(g.count, 31);
  assert.equal(g.what, 'Launched 31 new ads in Warm States Test');
  assert.equal(g.items.length, 31);
  assert.equal(g.write, null, 'a launch row has no single undo');
  /* review of PR #544: each ad inside the group keeps its own write id, so each keeps its own Undo */
  const withWrites = groupLaunches(teamRows([1, 2].map(i => fromRaw({ id: 'w' + i, act_id: NL, event_time: '2026-12-05T19:30:0' + i + 'Z', actor: 'Cole', category: 'new_creative', object_name: 'Set | Ad ' + i, summary: 'New ad', event_type: 'locus_write', note: 'Write mw_ab' + i }))));
  const wg = withWrites.find(r => r.count);
  assert.equal(wg.count, 2);
  assert.deepEqual(wg.items.map(x => x.write), ['mw_ab1', 'mw_ab2']);
  assert.ok(wg.items.every(x => x.app), 'each part is marked made in the app, so canUndo can offer it');
  /* the row reads Undone only once every ad in it was undone, and follows each part's Undo as it lands */
  assert.equal(wg.undone, false);
  wg.items[0].undone = true;
  assert.equal(wg.undone, false, 'one of two undone: the row is not');
  wg.items[1].undone = true;
  assert.equal(wg.undone, true, 'every ad undone: the row reads Undone');
  const undoneAll = groupLaunches(teamRows([1, 2, 3].map(i => fromRaw({ id: 'u' + i, act_id: NL, event_time: '2026-12-05T19:40:0' + i + 'Z', actor: 'Cole', category: 'new_creative', object_name: 'Set | Ad ' + i, summary: 'New ad', event_type: 'locus_write', note: 'Write mw_cd' + i })).concat(
    [1, 2, 3].map(i => fromRaw({ id: 'x' + i, act_id: NL, event_time: '2026-12-05T20:00:0' + i + 'Z', actor: 'Cole', category: 'ad_paused', object_name: 'Set | Ad ' + i, summary: 'Undo of mw_cd' + i, event_type: 'locus_write', note: 'Undo of mw_cd' + i })))));
  const ug = undoneAll.find(r => r.count);
  assert.ok(ug.items.every(x => x.undone), 'the log has an undo row for each ad');
  assert.equal(ug.undone, true, 'undo rows in the log mark the whole launch undone');
  assert.ok(!rows.find(r => r.id === 'n99').count, 'one new ad stays one row');
  const c = counts(rows);
  assert.equal(c.total, 33, 'tiles count the changes, not the rows');
  assert.equal(c.fresh, 32);
});

await ok('plain words: "PAUSED → ACTIVE" reads Off → On, campaign_group reads campaign', async () => {
  assert.equal(plainWords('Status: PAUSED → ACTIVE'), 'Status: Off → On');
  assert.equal(plainWords('Status ACTIVE to PAUSED'), 'Status On → Off');
  assert.equal(plainWords('Relaunched campaign_group'), 'Relaunched campaign');
  assert.equal(plainWords('Moved to ad_set X'), 'Moved to ad set X');
  const r = teamRows([fromRaw({ id: 'x', act_id: NL, event_time: '2026-12-05T10:00:00Z', category: 'campaign_relaunched', object_type: 'CAMPAIGN_GROUP', summary: 'Relaunched campaign_group' })])[0];
  assert.equal(r.what, 'Relaunched campaign');
  assert.equal(r.level, 'Campaign');
});

await ok('tags: a new ad set Meta logs on its campaign is tagged Ad set', async () => {
  assert.equal(levelOf('new_adset', 'CAMPAIGN'), 'Ad set');
  assert.equal(levelOf('new_creative', 'CAMPAIGN_GROUP'), 'Ad');
  assert.equal(levelOf('budget', 'ADSET'), 'Ad set');
  const r = teamRows([fromRaw({ id: 'y', act_id: NL, event_time: '2026-12-05T10:00:00Z', category: 'new_adset', object_type: 'CAMPAIGN', object_name: 'Warm States | Everyone', summary: 'New ad set' })])[0];
  assert.equal(r.level, 'Ad set');
});

await ok('a reason that only says it was changed by hand in the app is not a reason: it counts as missing', async () => {
  assert.equal(realReason('Changed by hand in ' + APP_NAME + ''), '');
  assert.equal(realReason('Changed by hand in ' + APP_NAME + '.'), '');
  assert.equal(realReason('Off at 0.6x for 9 days'), 'Off at 0.6x for 9 days');
  const r = teamRows([fromRaw({ id: 'z', act_id: NL, event_time: '2026-12-05T10:00:00Z', category: 'budget', actor: 'Claude Code (Cole)', summary: 'Budget', reason: 'Changed by hand in ' + APP_NAME + '' })])[0];
  assert.equal(r.why, '');
});

await ok('pages of 50, never an endless list', async () => {
  const rows = Array.from({ length: 123 }, (_, i) => ({ id: i }));
  const a = pageOf(rows, 0), c = pageOf(rows, 2), far = pageOf(rows, 9);
  assert.deepEqual([a.rows.length, a.pages, a.from, a.to, a.total], [50, 3, 1, 50, 123]);
  assert.deepEqual([c.rows.length, c.from, c.to], [23, 101, 123]);
  assert.equal(far.page, 2, 'a page past the end is the last page');
  assert.equal(pageOf([], 0).from, 0);
});

await ok('the list keeps to the date bar: a 7-day bar ending yesterday never carries today', async () => {
  const CLOCK = Date.parse('2026-11-30T18:00:00Z');
  const w = windowFor(nl(), { preset: '7d' }, CLOCK);
  const d = await changesFor(nl(), w, { now: CLOCK });
  assert.deepEqual([d.window.from, d.window.to], [w.from, w.to]);
});

done('changes-audit.mjs');
