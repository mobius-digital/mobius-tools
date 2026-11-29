/* The War Room ladder (numbers/ladder.js): Cole's rungs (25% at 2.5x, 50% at 3.0x, 100% at 3.5x store MER), the
   guards kept from the Nov 24 rule, the per-brand setting and a broken setting falling back. Made-up numbers. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladderFor, ladderCall, rungOf, overConfirm, LADDER_DEFAULT, CALL_WORDS } from '../../src/numbers/ladder.js';

const D = ladderFor(null);
const at = (mer, more = {}) => ladderCall({ mer, spend: 2000, mer6: null, spend6: 0, ladder: D, goal: 2.5, hold: 2.0, ...more });

test('nothing saved: the defaults, named default', () => {
  assert.equal(D.source, 'default');
  assert.deepEqual(D.raise.map(r => [r.at, r.pct]), [[2.5, 0.25], [3.0, 0.5], [3.5, 1]]);
  assert.equal(D.confirm_over, 0.5);
  assert.equal(D.cut_pct, -0.25);
});

test('the rungs: 2.49 holds, 2.5 and 2.99 raise 25%, 3.0 raise 50%, 3.5 raise 100% with a confirm', () => {
  assert.deepEqual([at(2.49).call, at(2.49).pct], ['hold', 0]);
  for (const m of [2.5, 2.99]) assert.deepEqual([at(m).call, at(m).pct, at(m).needs_confirm], ['raise', 0.25, false], String(m));
  assert.deepEqual([at(3.0).call, at(3.0).pct, at(3.0).needs_confirm], ['scale', 0.5, false]);
  assert.deepEqual([at(3.49).call, at(3.49).pct], ['scale', 0.5]);
  const d = at(3.5);
  assert.deepEqual([d.call, d.pct, d.needs_confirm], ['double', 1, true]);
  assert.match(d.why, /Raise 100%/);
  assert.match(d.why, /confirm/);
  assert.equal(CALL_WORDS[d.call], 'Raise 100%');
});

test('the last 6 hours under break-even hold a raise back', () => {
  const c = at(3.6, { mer6: 1.5, spend6: 400 });
  assert.equal(c.call, 'hold');
  assert.match(c.why, /last 6 hours fell under break-even/);
  /* a thin 6 hour window does not count */
  assert.equal(at(3.6, { mer6: 1.5, spend6: 20 }).call, 'double');
});

test('under $150 of spend is too early, no store is a hold', () => {
  assert.equal(at(4, { spend: 149 }).call, 'hold');
  assert.match(at(4, { spend: 149 }).why, /Too early/);
  assert.equal(at(4, { noSales: true }).call, 'hold');
  assert.equal(at(null).call, 'hold');
});

test('cut 25% only when both windows sit under break-even, never at or over the goal', () => {
  assert.deepEqual([at(1.8).call, at(1.8).pct], ['cut', -0.25]);
  assert.equal(at(1.8, { mer6: 1.7, spend6: 300 }).call, 'cut');
  assert.equal(at(1.8, { mer6: 2.4, spend6: 300 }).call, 'hold', 'one window over break-even holds');
  assert.equal(at(2.2).call, 'hold', 'between the lines');
  for (const m of [2.5, 3, 4, 9]) assert.notEqual(at(m, { mer6: 0.5, spend6: 900 }).call, 'cut', String(m));
});

test('break-even: the hold line, else break-even, else 80% of the goal', () => {
  assert.equal(at(1.9, { hold: null, be: 2.0 }).call, 'cut');
  assert.equal(at(2.1, { hold: null, be: null }).call, 'hold', '2.1 is over 80% of 2.5');
  assert.equal(at(1.9, { hold: null, be: null }).call, 'cut');
});

test('a goal 3.0 brand with no saved ladder: the first raise is 25% at its goal, the rungs move up (3.0, 3.6, 4.2)', () => {
  const g3 = m => at(m, { goal: 3.0, hold: 2.4 });
  assert.equal(g3(2.7).call, 'hold');
  assert.deepEqual([g3(3.0).call, g3(3.0).pct], ['raise', 0.25]);
  assert.deepEqual([g3(3.6).call, g3(3.6).pct], ['scale', 0.5]);
  assert.deepEqual([g3(4.2).call, g3(4.2).pct], ['double', 1]);
  assert.deepEqual(ladderFor(null, { goal: 3 }).raise.map(r => r.at), [3, 3.6, 4.2]);
  assert.equal(ladderFor(null, { goal: 3 }).source, 'goal');
});

test('a goal under the first rung: over the goal but under 2.5x holds', () => {
  const c = at(2.3, { goal: 2.2, hold: 1.8 });
  assert.equal(c.call, 'hold');
  assert.match(c.why, /under the first rung/);
});

test('the lower of today and the last 6 hours picks the rung', () => {
  const c = at(3.6, { mer6: 2.6, spend6: 400 });
  assert.deepEqual([c.call, c.pct], ['raise', 0.25]);
  assert.match(c.why, /lower window decides/);
  assert.deepEqual([at(3.6, { mer6: 3.1, spend6: 400 }).call], ['scale']);
  assert.equal(at(3.6, { mer6: 4.5, spend6: 400 }).call, 'double', 'a higher 6 hours never lifts the step');
  const under = at(2.8, { mer6: 2.2, spend6: 400 });
  assert.equal(under.call, 'hold', 'the last 6 hours under the first rung hold');
  assert.match(under.why, /under the first rung/);
});

test('a saved ladder is the brand setting, typed text read too; target is the goal, never a rung', () => {
  const L = ladderFor({ target: 3, s50: '3.3x', s100: 3.8 });
  assert.equal(L.source, 'saved, rest default');
  assert.deepEqual(L.raise.map(r => r.at), [3, 3.3, 3.8]);
  const c = m => ladderCall({ mer: m, spend: 1000, ladder: L, goal: 3, hold: 2.4 });
  assert.equal(c(3.2).pct, 0.25);
  assert.equal(c(3.3).pct, 0.5);
  assert.equal(c(3.7).pct, 0.5);
  assert.equal(c(3.8).pct, 1);
  const all = ladderFor({ r25: 2.6, s50: 3.1, s100: 3.9 });
  assert.equal(all.source, 'saved');
  assert.deepEqual(all.raise.map(r => r.at), [2.6, 3.1, 3.9]);
  const part = ladderFor({ r25: 2.8 });
  assert.equal(part.source, 'saved, rest default');
  assert.deepEqual(part.raise.map(r => r.at), [2.8, 3.36, 3.92]);
  assert.deepEqual(ladderFor({ s50: 3.2 }).raise.map(r => r.at), [2.5, 3.2, 3.73], 'a partial save keeps what was saved');
});

test('a goal over the saved lines moves the ladder up from the goal, 25% first', () => {
  const L = ladderFor({ target: 4 });
  assert.deepEqual(L.raise.map(r => r.at), [4, 4.8, 5.6]);
  assert.equal(L.broken, undefined);
  const c = ladderCall({ mer: 4.05, spend: 1000, ladder: L, goal: 4, hold: 3 });
  assert.deepEqual([c.call, c.pct], ['raise', 0.25]);
  /* a ladder made without the goal is made again with it */
  const d = ladderCall({ mer: 4.05, spend: 1000, ladder: ladderFor(null), goal: 4, hold: 3 });
  assert.deepEqual([d.call, d.pct], ['raise', 0.25]);
});

test('a saved rung that does not rise is set aside, flagged broken, the rest kept', () => {
  const a = ladderFor({ r25: 2.5, s50: 3.2, s100: 3.0 });
  assert.equal(a.broken, true);
  assert.deepEqual(a.raise.map(r => r.at), [2.5, 3.2, 3.73]);
  const b = ladderFor({ target: 3.5, s50: 3.0, s100: 4 });
  assert.equal(b.broken, true);
  assert.deepEqual(b.raise.map(r => r.at), [3.5, 4.2, 4.9]);
  for (const junk of [{ r25: 'abc', s50: -1, s100: 0 }, 'nope', 7]) assert.equal(ladderFor(junk).source, 'default');
});

test('equal lines: the 25% step is never skipped', () => {
  const L = ladderFor({ target: 3.0, s50: 3.0, s100: 3.5 });
  assert.equal(L.broken, true);
  assert.equal(rungOf(L, 3.0).pct, 0.25);
});

test('the confirm line: over 50% needs it, 50% does not', () => {
  assert.equal(overConfirm(100, 150), false);
  assert.equal(overConfirm(100, 155), true);
  assert.equal(overConfirm(45, 70), false, 'a 50% step rounded up to the next $5 is still 50%');
  assert.equal(overConfirm(155, 235), false);
  assert.equal(overConfirm(45, 75), true);
  assert.equal(overConfirm(100, 200), true);
  assert.equal(overConfirm(100, 75), false);
  assert.equal(overConfirm(0, 200), false);
  assert.equal(LADDER_DEFAULT.confirm_over, 0.5);
});
