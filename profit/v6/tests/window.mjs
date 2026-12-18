// node tests/window.mjs (from profit/v6). The one clock: every preset in a Central and a Pacific brand, late at
// night, on the 1st, across a clock change. Compare windows are the same length; today is partial.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { PRESETS, windowFor, compareWindow, choice, setChoice, localDate, stepRange, lastWeek } from '../window.js';
import { datesLabel } from '../fmt.js';

const CT = { tz: 'America/Chicago' }, PT = { tz: 'America/Los_Angeles' };
/* 11:30pm Central on Nov 28 is 9:30pm Pacific, and 05:30 UTC on Nov 29 */
const LATE_CT = Date.parse('2026-11-29T05:30:00Z');
/* 11:30pm Pacific on Nov 30 is already Dec 1 in Central */
const LATE_PT = Date.parse('2026-12-01T07:30:00Z');
/* the 1st of a month, mid morning Central */
const FIRST = Date.parse('2026-12-01T15:00:00Z');
/* the fall clock change: Nov 1 2026, 2am Central goes back to 1am */
const DST = Date.parse('2026-11-01T07:30:00Z');
const len = w => Math.round((Date.parse(w.to + 'T12:00:00Z') - Date.parse(w.from + 'T12:00:00Z')) / 864e5) + 1;

await ok('the brand clock decides today', () => {
  assert.equal(localDate(CT.tz, LATE_CT), '2026-11-28');
  assert.equal(localDate(PT.tz, LATE_PT), '2026-11-30');
  assert.equal(localDate(CT.tz, LATE_PT), '2026-12-01');
  assert.equal(windowFor(PT, { preset: 'today' }, LATE_PT).from, '2026-11-30');
  assert.equal(windowFor(CT, { preset: 'today' }, LATE_PT).from, '2026-12-01');
});
await ok('every preset, both brands, four moments: valid, days match, compare same length', () => {
  for (const now of [LATE_CT, LATE_PT, FIRST, DST]) for (const brand of [CT, PT]) for (const p of PRESETS) {
    const c = p.id === 'custom' ? { preset: 'custom', from: '2026-10-03', to: '2026-10-09' } : { preset: p.id };
    const w = windowFor(brand, c, now);
    const today = localDate(brand.tz, now);
    assert.ok(w.from <= w.to, `${p.id} from <= to`);
    assert.ok(w.to <= today, `${p.id} never past today`);
    assert.equal(w.days, len(w), `${p.id} days`);
    assert.equal(w.partial, w.to === today, `${p.id} partial only when it holds today`);
    assert.equal(w.tz, brand.tz);
    assert.ok(w.label && w.dates);
    for (const k of ['previous', 'year']) {
      const cw = compareWindow(w, k);
      assert.equal(cw.days, w.days, `${p.id} ${k} same length`);
      assert.equal(len(cw), w.days);
      assert.ok(cw.to < w.from, `${p.id} ${k} ends before`);
      assert.equal(cw.partial, false);
    }
  }
});
await ok('Last N days ends yesterday', () => {
  const w = windowFor(CT, { preset: '7d' }, LATE_CT);
  assert.equal(w.to, '2026-11-27'); assert.equal(w.from, '2026-11-21'); assert.equal(w.partial, false);
  assert.equal(compareWindow(w, 'previous').to, '2026-11-20');
  assert.equal(compareWindow(w, 'year').from, '2025-11-21');
});
await ok('today is partial; its compare is the same hours yesterday', () => {
  const w = windowFor(CT, { preset: 'today' }, LATE_CT);
  assert.equal(w.partial, true);
  const cw = compareWindow(w, 'previous');
  assert.equal(cw.from, '2026-11-27'); assert.equal(cw.sameHours, true); assert.equal(cw.label, 'Same hours yesterday');
});
await ok('month to date on the 1st is today alone; last month reads October', () => {
  const m = windowFor(CT, { preset: 'mtd' }, FIRST);
  assert.equal(m.from, '2026-12-01'); assert.equal(m.to, '2026-12-01'); assert.equal(m.partial, true);
  const lm = windowFor(CT, { preset: 'last-month' }, FIRST);
  assert.equal(lm.from, '2026-11-01'); assert.equal(lm.to, '2026-11-30'); assert.equal(lm.dates, 'November');
  assert.equal(datesLabel('2026-10-01', '2026-10-31'), 'October');
  assert.equal(datesLabel('2026-11-21', '2026-11-27'), 'Nov 21 to 27');
  assert.equal(datesLabel('2026-10-25', '2026-11-03'), 'Oct 25 to Nov 3');
});
await ok('last week = the last full Monday to Sunday week that ended before this week (Thursday, Monday and Sunday)', () => {
  /* Dec 2026: Mon Dec 7 to Sun Dec 13, Mon Dec 14 to Sun Dec 20 */
  const at = d => Date.parse(d + 'T18:00:00Z');
  const thu = windowFor(CT, { preset: 'last-week' }, at('2026-12-17'));
  assert.equal(thu.from, '2026-12-07'); assert.equal(thu.to, '2026-12-13');
  assert.equal(thu.label, 'Last week'); assert.equal(thu.dates, 'Dec 7 to 13'); assert.equal(thu.days, 7); assert.equal(thu.partial, false);
  const mon = windowFor(CT, { preset: 'last-week' }, at('2026-12-14'));
  assert.equal(mon.from, '2026-12-07', 'on a Monday: the week that just ended, not the one day of this week'); assert.equal(mon.to, '2026-12-13');
  const sun = windowFor(CT, { preset: 'last-week' }, at('2026-12-13'));
  assert.equal(sun.from, '2026-11-30', 'on a Sunday this week is not over yet, so last week is the one before'); assert.equal(sun.to, '2026-12-06');
  assert.deepEqual(lastWeek('2027-01-01'), ['2026-12-21', '2026-12-27'], 'across a year end');
});
await ok('last week follows the brand clock: 1:30am Monday Central is still Sunday night Pacific', () => {
  const now = Date.parse('2026-12-14T07:30:00Z');
  assert.equal(windowFor(CT, { preset: 'last-week' }, now).from, '2026-12-07');
  assert.equal(windowFor(PT, { preset: 'last-week' }, now).from, '2026-11-30');
});
await ok('last week compares with the Monday to Sunday week before; the arrows step a week and come back to Last week', () => {
  const now = Date.parse('2026-12-17T18:00:00Z');
  const w = windowFor(CT, { preset: 'last-week' }, now);
  const p = compareWindow(w, 'previous');
  assert.equal(p.from, '2026-11-30'); assert.equal(p.to, '2026-12-06'); assert.equal(p.days, 7);
  assert.equal(new Date(p.from + 'T12:00:00Z').getUTCDay(), 1, 'the period before starts on a Monday');
  const y = compareWindow(w, 'year');
  assert.equal(y.days, 7); assert.equal(y.from, '2025-12-07');
  const back = stepRange(w, -1, '2026-12-17');
  assert.deepEqual(back, { preset: 'custom', from: '2026-11-30', to: '2026-12-06' });
  const on = stepRange(windowFor(CT, back, now), 1, '2026-12-17');
  assert.deepEqual(on, { preset: 'last-week', from: null, to: null });
  setChoice({ preset: 'last-week', compare: 'previous' });
  assert.equal(choice().preset, 'last-week', 'a saved Last week reads back');
  setChoice({ preset: '7d' });
});
await ok('across the clock change the day count holds', () => {
  const w = windowFor(CT, { preset: '7d' }, DST);
  assert.equal(w.to, '2026-10-31'); assert.equal(w.days, 7);
  const t = windowFor(CT, { preset: 'today' }, DST);
  assert.equal(t.from, '2026-11-01');
});
await ok('a leap day a year back lands on Feb 28, same length', () => {
  const w = windowFor(CT, { preset: 'custom', from: '2028-02-29', to: '2028-03-02' }, Date.parse('2028-03-10T15:00:00Z'));
  const y = compareWindow(w, 'year');
  assert.equal(y.from, '2027-02-28'); assert.equal(y.days, 3);
});
await ok('the choice is saved and read back; a bad one falls back', () => {
  setChoice({ preset: '30d', compare: 'year' });
  assert.deepEqual(choice(), { preset: '30d', from: null, to: null, compare: 'year' });
  setChoice({ preset: 'custom', from: '2026-11-10', to: '2026-11-01' });
  assert.equal(choice().preset, '7d');
  setChoice({ preset: 'nope', compare: 'nope' });
  assert.equal(choice().preset, '7d'); assert.equal(choice().compare, 'previous');
});

done('window');
