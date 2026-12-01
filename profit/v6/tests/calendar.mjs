// node tests/calendar.mjs (from profit/v6). Plan > Calendar: an event across a month edge lands on each day, the lite
// and full answers merge to one row per id, Live now and the next 7 days follow the brand's time zone, the layer
// filter, a client gets the whitelist only (no steps, no ids, no names), eventResults stops at yesterday, every link
// is a v6 address or ../?open=.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, NOW } from './_fixtures.mjs';
import { session } from '../session.js';
import { eventResults } from '../metrics.js';
import { eventsByDay, mergeCalendar, liveAndNext, filterLayers, layersFrom, forViewer, clientEvent, CLIENT_EVENT_KEYS, workDue, pastOffers, monthDates,
  settingsHref, changesHref, paceHref, editCalendarHref, monthFrom, isClientView } from '../pages/plan/model.js';
import { sampleCalendar } from '../pages/plan/sample.js';
import { loadCalendar } from '../pages/plan/reads.js';

const E = (id, start, end, kind = 'sale', extra = {}) => ({ id, name: 'Event ' + id, kind, start, end, status: 'conf', ...extra });

await ok('an event across a month edge lands on each of its days', () => {
  const e = E('a', '2026-11-28', '2026-12-02');
  const nov = eventsByDay([e], monthDates('2026-11')), dec = eventsByDay([e], monthDates('2026-12'));
  assert.deepEqual(['2026-11-28', '2026-11-29', '2026-11-30'].map(d => nov.get(d).length), [1, 1, 1]);
  assert.equal(nov.get('2026-11-27').length, 0);
  assert.deepEqual(['2026-12-01', '2026-12-02'].map(d => dec.get(d).length), [1, 1]);
  assert.equal(dec.get('2026-12-03').length, 0);
  /* a one-day event with no end */
  assert.equal(eventsByDay([E('b', '2026-12-05', null)], monthDates('2026-12')).get('2026-12-05').length, 1);
});
await ok('lite then full: one row per id, the full row (with steps) wins, sends only from the full answer', () => {
  const lite = sampleCalendar(NL, '2026-12-01', { lite: true }), full = sampleCalendar(NL, '2026-12-01');
  const m = mergeCalendar(lite, full);
  assert.equal(m.items.length, new Set(lite.items.map(e => e.id)).size);
  assert.equal(new Set(m.items.map(e => e.id)).size, m.items.length);
  assert.ok(m.items.some(e => e.steps.length), 'steps from the full answer');
  assert.equal(m.emails.length, 3);
  const onlyLite = mergeCalendar(lite, null);
  assert.equal(onlyLite.waiting, true);
  assert.ok(onlyLite.items.every(e => !e.steps.length));
  const dup = mergeCalendar({ items: [E('x', '2026-12-01', '2026-12-01'), E('y', '2026-12-02')] }, { items: [{ ...E('x', '2026-12-01', '2026-12-03'), steps: [{ state: 'done' }] }] });
  assert.equal(dup.items.length, 2);
  assert.equal(dup.items.find(e => e.id === 'x').end, '2026-12-03');
});
await ok('Live now and next 7 days follow the brand time zone', () => {
  const now = Date.parse('2026-12-01T07:00:00Z');   // 1am Dec 1 in Chicago, 11pm Nov 30 in Los Angeles
  const items = [E('a', '2026-12-08', '2026-12-08'), E('b', '2026-11-30', '2026-11-30'), E('c', '2026-11-25', '2026-12-02')];
  const C = liveAndNext(items, { tz: 'America/Chicago', now }), L = liveAndNext(items, { tz: 'America/Los_Angeles', now });
  assert.equal(C.today, '2026-12-01');
  assert.equal(L.today, '2026-11-30');
  assert.deepEqual(C.rows.map(e => e.id), ['c', 'a']);
  assert.deepEqual(L.rows.map(e => e.id), ['c', 'b']);
  assert.ok(C.rows[0].live && !C.rows[1].live);
});
await ok('layer filter: sales and ad pushes on Sales and offers, drops on Launches', () => {
  const items = [E('s', '2026-12-01', '2026-12-02', 'sale'), E('d', '2026-12-03', null, 'drop'), E('p', '2026-12-04', null, 'adpush'), E('w', '2026-12-05', null, 'site')];
  assert.deepEqual(filterLayers(items, new Set(['sales'])).map(e => e.id), ['s', 'p']);
  assert.deepEqual(filterLayers(items, new Set(['launches'])).map(e => e.id), ['d', 'w']);
  assert.equal(filterLayers(items, layersFrom('')).length, 4);
  assert.deepEqual([...layersFrom('layers=sends,changes,bogus')], ['sends', 'changes']);
  assert.equal(layersFrom('layers=none').size, 0, 'every chip off survives a reload');
});
await ok('a client gets title, kind, dates and status only: no steps, ids, names, notes or offers', () => {
  const m = mergeCalendar(sampleCalendar(NL, '2026-12-01', { lite: true }), sampleCalendar(NL, '2026-12-01'));
  const v = forViewer(m, { client: true });
  const allowed = new Set([...CLIENT_EVENT_KEYS, 'steps', 'key']);
  for (const e of v.items) {
    for (const k of Object.keys(e)) assert.ok(allowed.has(k), 'client event key ' + k);
    assert.deepEqual(e.steps, []);
    assert.ok(!/^cal/.test(e.key), 'never the server id');
  }
  for (const s of v.sends) assert.deepEqual(Object.keys(s).sort(), ['channel', 'date', 'name', 'planned']);
  const text = JSON.stringify(v);
  for (const bad of ['Maya', 'Dev', 'C0SAMPLE01', 'Engaged 90 days', 'Buy one get one', 'the Black Friday plan', 'brand_northlake_golf']) assert.ok(!text.includes(bad), 'client sees no ' + bad);
  assert.equal(workDue(clientEvent(m.items.find(e => e.steps.length))), null, 'no work due for a client');
  const team = forViewer(m, { client: false });
  assert.ok(team.items.some(e => workDue(e) && /of \d+ ready/.test(workDue(e).text)));
  assert.equal(isClientView({ session: { role: 'client' } }), true);
  assert.equal(isClientView({ session: { role: 'owner', asClient: true } }), true);
  assert.equal(isClientView({ session: { role: 'owner' }, query: 'as=client', sample: true }), true);
  assert.equal(isClientView({ session: { role: 'owner' }, query: 'as=client', sample: false }), false);
});
await ok('eventResults clips to yesterday; an event not started reads not_started; past offers newest first', async () => {
  await useFixtures();
  const b = session().brands.find(x => x.id === NL);
  const r = await eventResults(b, { start: '2026-11-25', end: '2026-12-03' }, { now: NOW });
  assert.equal(r.state, 'ok');
  assert.equal(r.window.from, '2026-11-25');
  assert.equal(r.window.to, '2026-11-27', 'yesterday, not the event end');
  assert.equal(r.clipped, true);
  for (const k of ['source', 'window', 'asOf']) assert.ok(k in r, k);
  assert.ok(r.sales.value > 0 && r.spend.value > 0 && r.mer.value > 0);
  assert.equal((await eventResults(b, { start: '2026-11-28', end: '2026-11-30' }, { now: NOW })).state, 'not_started');
  const past = pastOffers(sampleCalendar(NL, '2026-12-01').items, '2026-12-01');
  assert.deepEqual(past.map(e => e.id), ['cal2', 'cal1']);
});
await ok('every link is a v6 address or ../?open=', async () => {
  await useFixtures();
  const b = session().brands.find(x => x.id === NL);
  const okLink = u => /^#\/brand\/[a-z0-9-]+\/[a-z-]+\/[a-z-]+$/.test(u) || /^\.\.\/\?open=[a-z]+&act=[A-Za-z0-9_%]+$/.test(u);
  for (const u of [settingsHref(b), changesHref(b), paceHref(b), editCalendarHref(b)]) assert.ok(okLink(u), u);
  assert.equal(editCalendarHref(b), '../?open=calendar&act=brand_northlake_golf');
  assert.equal(monthFrom('m=2026-10', '2026-12-01', { back: 2, ahead: 4 }), '2026-10');
  assert.equal(monthFrom('m=2026-01', '2026-12-01', { back: 2 }), '2026-12', 'too far back falls to this month');
  assert.equal(monthFrom('m=bad', '2026-12-01'), '2026-12');
});
await ok('loadCalendar (sample): month with store sales by closed day, changes by day, results for past offers; a client gets the whitelist', async () => {
  await useFixtures();
  const b = session().brands.find(x => x.id === NL);
  const d = await loadCalendar(b, '2026-11', { now: NOW });
  assert.ok(d.salesByDay.size > 0);
  assert.ok([...d.salesByDay.keys()].every(k => k < '2026-11-28'), 'closed days only');
  assert.ok(d.offers.length >= 1 && d.offers.every(o => o.result && o.result.state !== 'error'));
  const c = await loadCalendar(b, '2026-11', { now: NOW, client: true });
  assert.ok(c.cal.items.every(e => !('id' in e) && !('offer' in e) && e.steps.length === 0));
});

done('calendar.mjs');
