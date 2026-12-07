// node tests/modes.mjs (from profit/v6). Suggestion modes: Data only by default for every role, brand overrides, filtering.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { MODES, modeFor, setMode, filterCalls } from '../modes.js';
import { callsFor, toDecide } from '../calls.js';
import { session, setSession } from '../session.js';

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);
const as = role => setSession({ me: { ...session().me, role } });

await ok('three modes', () => assert.deepEqual(MODES.map(m => m.id), ['data', 'rules', 'ai']));
await ok('defaults: Data only for every role', () => {
  as('owner'); assert.equal(modeFor(nl()), 'data');
  as('team'); assert.equal(modeFor(nl()), 'data');
  as('client'); assert.equal(modeFor(nl()), 'data');
});
await ok('a client is always Data only (Dec 7 2026): no switch on its screen, and a mode kept in the browser never carries over', () => {
  as('client');
  setMode('ai'); assert.equal(modeFor(nl()), 'data');
  setMode('rules', { brandId: NL }); assert.equal(modeFor(nl()), 'data');
  assert.equal(modeFor({ id: 'brand_harbor_and_pine' }), 'data');
  setMode(null, { brandId: NL }); setMode(null);
  assert.equal(modeFor(nl()), 'data');
});
await ok('the team: a brand override wins over their own default', () => {
  as('team');
  setMode('ai'); assert.equal(modeFor(nl()), 'ai');
  setMode('data', { brandId: NL }); assert.equal(modeFor(nl()), 'data');
  assert.equal(modeFor({ id: 'brand_harbor_and_pine' }), 'ai');
  setMode(null, { brandId: NL }); setMode(null);
});
await ok('See as client turns the team into a client view', () => {
  setSession({ me: { ...session().me, role: 'owner' }, asClient: true });
  assert.equal(session().role, 'client'); assert.equal(modeFor(nl()), 'data');
  setSession({ asClient: false });
});
const CALLS = [{ id: 'a', origin: 'rules', aiNote: 'note' }, { id: 'b', origin: 'ai', aiNote: 'x' }, { id: 'c', origin: 'war_room', aiNote: null }];
await ok('filtering: data none, rules no AI and no AI notes, ai everything', () => {
  assert.deepEqual(filterCalls(CALLS, 'data'), []);
  const r = filterCalls(CALLS, 'rules');
  assert.deepEqual(r.map(c => c.id), ['a', 'c']); assert.equal(r[0].aiNote, null);
  assert.equal(filterCalls(CALLS, 'ai').length, 3);
  assert.equal(CALLS[0].aiNote, 'note', 'filtering never changes the calls themselves');
});
await ok('callsFor and toDecide follow the mode', async () => {
  as('owner');
  setMode('rules');
  const rules = await callsFor(nl());
  setMode('data');
  const data = await callsFor(nl());
  assert.equal(data.mode, 'data'); assert.equal(data.calls.length, 0); assert.equal((await toDecide(nl())).count, 0);
  setMode('ai');
  const ai = await callsFor(nl());
  assert.equal(ai.calls.length, rules.calls.length + 1);
  setMode(null);
});

done('modes');
