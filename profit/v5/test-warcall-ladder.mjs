// node test-warcall-ladder.mjs (from profit/v5). No DOM, no network. Made-up numbers.
// The War Room page and the one ladder: the store rung comes from the check-in record (the server's numbers/ladder.js),
// never typed on the page. It sets the size of a campaign's raise (25%, 50%, 100%), a 100% step is marked
// needs_confirm (the "I mean this jump" tick), and the words read "Raise 100%".
import assert from 'node:assert/strict';
const { brandCalls, storeStep, CALL_WORD, MAX_STEP } = await import('./pages/_warcall.js');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

/* A green store (4x today), one campaign at 5x ROAS on $400 of its $500 budget, check-in at 2pm. */
const rec = suggest => ({ act_id: 'brand_north_kites', name: 'North Kites', slot: '2026-11-27T14', kpi: 2.5, hold: 2.0, target_roas: 2.5, mode: 'live',
  today: { sales: 8000, spend: 2000 }, week: { sales: 20000, spend: 6000 }, so_far: { sales: 8000, spend: 2000 }, suggest,
  meta: { camps: [{ id: '1200', name: 'Sale campaign', kind: 'sales', daily: 500, spent: 400, t_roas: 5, t_ord: 20, w_roas: 4, w_spend: 1500, w_ord: 60 }], on: 500, limit: 5000 } });
const camp = s => brandCalls({ cur: rec(s), prv: null, basis: null, recHour: 14, now: Date.parse('2026-11-27T20:00:00Z') }).camps[0];

ok('the store rung is read from the record, never typed', () => {
  assert.equal(storeStep({ suggest: { call: 'double', pct: 1 } }), 'raise100');
  assert.equal(storeStep({ suggest: { call: 'scale', pct: 0.5 } }), 'raise50');
  assert.equal(storeStep({ suggest: { call: 'raise', pct: 0.25 } }), 'raise25');
  assert.equal(storeStep({ suggest: { call: 'hold', pct: 0 } }), null);
  assert.equal(storeStep({ suggest: { call: 'cut', pct: -0.25 } }), null);
  assert.equal(storeStep({}), null);
});

ok('a 100% store rung doubles the campaign, marked for the confirm tick', () => {
  const c = camp({ call: 'double', pct: 1, to: 1000 });
  assert.equal(c.call, 'raise100');
  assert.equal(CALL_WORD[c.call], 'Raise 100%');
  assert.deepEqual([c.move.from, c.move.to], [500, 1000]);
  assert.equal(c.move.needs_confirm, true);
  assert.ok(c.move.pct > MAX_STEP);
  assert.ok(c.notes.some(t => /I mean this jump/.test(t)));
});

ok('a 25% store rung keeps the campaign step at 25%, no confirm', () => {
  const c = camp({ call: 'raise', pct: 0.25, to: 625 });
  assert.equal(c.call, 'raise25');
  assert.deepEqual([c.move.to, !!c.move.needs_confirm], [625, false]);
});

ok('a 50% store rung is 50%, the confirm line stays at 50%', () => {
  const c = camp({ call: 'scale', pct: 0.5, to: 750 });
  assert.equal(c.call, 'raise50');
  assert.deepEqual([c.move.to, !!c.move.needs_confirm], [750, false]);
  assert.equal(MAX_STEP, 0.5);
});

ok('the Meta limit still caps a 100% step (a capped step under 50% needs no confirm)', () => {
  const r = rec({ call: 'double', pct: 1, to: 1000 }); r.meta.limit = 700;
  const c = brandCalls({ cur: r, prv: null, basis: null, recHour: 14, now: Date.parse('2026-11-27T20:00:00Z') }).camps[0];
  assert.equal(c.move.to, 700);
  assert.equal(!!c.move.needs_confirm, false);
});

ok('no store rung (the record holds): the campaign keeps its own step', () => {
  const c = camp({ call: 'hold', pct: 0 });
  assert.ok(['raise50', 'raise25'].includes(c.call), c.call);
});

console.log(`\n${n} checks passed`);
