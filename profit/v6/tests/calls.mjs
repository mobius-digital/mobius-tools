// node tests/calls.mjs (from profit/v6). The suggestion engine wrapper on buyer-list.json and standing.json.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL, SS } from './_fixtures.mjs';
import { callsFor, callFor, toDecide, warRoomCall } from '../calls.js';
import { session } from '../session.js';
import { saveSetting } from '../data.js';
import { setMode } from '../modes.js';

await useFixtures();
/* the default is Data only (no suggestions); these checks read the rule suggestions, so this person picks My rules */
setMode('rules');
const nl = () => session().brands.find(b => b.id === NL);
const ss = () => session().brands.find(b => b.id === SS);
const byId = (calls, id) => calls.find(c => c.id === id);

await ok('buyer list rows map to Calls', async () => {
  const { calls, asOf, mode } = await callsFor(nl());
  assert.equal(mode, 'rules');
  assert.ok(asOf);
  const c = byId(calls, 'bl_nl_1');
  assert.equal(c.kind, 'cut'); assert.equal(c.label, 'Cut'); assert.equal(c.tone, 'bad'); assert.equal(c.level, 'ad');
  assert.equal(c.objectId, 'ad_nl_103'); assert.equal(c.parentName, 'Black Friday | New people'); assert.equal(c.origin, 'rules');
  assert.match(c.reason, /\$1,400/); assert.ok(c.rule); assert.equal(c.goal.name, 'Goal 2.50x');
  assert.deepEqual(c.action, { kind: 'cut', summary: 'Turn off', before: 'On', after: 'Off' });
  for (const k of ['id', 'brandId', 'level', 'objectId', 'objectName', 'kind', 'label', 'tone', 'reason', 'rule', 'facts', 'goal', 'window', 'origin', 'aiNote', 'asOf', 'expiresAt', 'expired', 'handsOff', 'action']) assert.ok(k in c, k);
});
await ok('two goals: the call names only the goal it was judged on (UL-6)', async () => {
  const c = byId((await callsFor(nl())).calls, 'bl_nl_1');
  assert.equal(c.facts.find(x => x.label === 'Goal used'), undefined);
  assert.ok(!c.facts.some(x => /Judged on .* goal is/.test(x.value)));
  assert.equal(c.goal.value, 2.5); assert.equal(c.goal.name, 'Goal 2.50x'); assert.equal(c.goal.rung, 'engine');
});
await ok('hard rule: a New people set is never cut for weak ROAS', async () => {
  const c = byId((await callsFor(nl())).calls, 'bl_nl_2');
  assert.equal(c.kind, 'refresh'); assert.equal(c.label, 'Needs new ads'); assert.equal(c.action, null);
});
await ok('hard rule: never a spend minimum', async () => {
  assert.equal(byId((await callsFor(nl())).calls, 'bl_nl_5'), undefined);
});
await ok('hard rule: nothing inside its wait window is cut', async () => {
  const c = byId((await callsFor(nl())).calls, 'bl_nl_4');
  assert.equal(c.kind, 'wait'); assert.equal(c.label, 'Wait'); assert.equal(c.action, null);
});
await ok('hard rules apply to a CPA brand too (thin spend under 2x goal cost)', async () => {
  await useFixtures({ 'buyer-list': j => ({ ...j, rows: [{ ...j.rows[0], key: 'bl_cpa', metric: 'cpa', goal: 35, roas: null, goal_roas: null, spend: 50 }] }) });
  const c = byId((await callsFor(nl())).calls, 'bl_cpa');
  assert.equal(c.kind, 'wait'); assert.equal(c.label, 'Wait');
  await useFixtures();
});
await ok('expiry: a rules call ends with its Central day, the action goes', async () => {
  const later = Date.now() + 2 * 864e5;
  const { calls } = await callsFor(nl(), { now: later });
  const c = byId(calls, 'bl_nl_3');
  assert.equal(c.expired, true); assert.equal(c.label, 'Old read'); assert.equal(c.action, null);
  assert.equal((await toDecide(nl(), { now: later })).count, 0);
});
await ok('hands off: the call shows, no action', async () => {
  const { calls } = await callsFor(ss());
  const c = byId(calls, 'bl_ss_1');
  assert.equal(c.handsOff, true); assert.equal(c.action, null); assert.equal(c.kind, 'raise');
  assert.equal((await toDecide(ss())).count, 0);
});
await ok('toDecide equals the filtered list length', async () => {
  const { calls } = await callsFor(nl());
  const open = calls.filter(c => !c.expired && !c.handsOff && c.action);
  const t = await toDecide(nl());
  assert.equal(t.count, open.length); assert.equal(t.count, 3);   // bl_nl_1, bl_nl_3 and the AI-changed bl_nl_9
});
await ok('a buyer list raise and a War Room hold become one mixed call', async () => {
  const c = await callFor(nl(), 'campaign', 'cmp_nl_bfcm');
  assert.equal(c.kind, 'mixed'); assert.equal(c.reason, 'Last 7 days says raise, today says hold'); assert.equal(c.action, null);
});
await ok('the War Room brand call', async () => {
  const c = await warRoomCall(nl());
  assert.equal(c.origin, 'war_room'); assert.equal(c.level, 'brand'); assert.equal(c.kind, 'raise');
  assert.match(c.reason, /over the 2.60x goal/);
});
await ok('AI rows and AI notes', async () => {
  const { calls } = await callsFor(nl());
  assert.equal(byId(calls, 'bl_nl_6'), undefined, 'rules mode drops the AI call');
  assert.equal(byId(calls, 'bl_nl_3').aiNote, null, 'rules mode blanks the AI note');
  saveSetting('suggest.mode', 'ai');
  const ai = (await callsFor(nl())).calls;
  assert.equal(byId(ai, 'bl_nl_6').origin, 'ai');
  assert.match(byId(ai, 'bl_nl_3').aiNote, /Past buyers/);
  saveSetting('suggest.mode', 'rules');
});

/* an AI-changed row carries the AI's move (buyerai.js applyAI overwrites do and the ids), so it shows the AI's words in
   every mode, tagged, and the rule's words go in `rule` (what the row shows is what Yes sends) */
await ok('an AI-changed row shows the AI in every mode, the rule in its rule line', async () => {
  await useFixtures({ 'buyer-list': j => ({ ...j, rows: [{ ...j.rows[0], key: 'bl_chg', changed: true, kind: 'cut', action: 'Keep it on', why: 'The AI says it feeds the set.',
    rule: { action: 'Turn off', why: 'Spent 3x the goal cost at under the goal ROAS', do: 'pause' }, ai: { verdict: 'change', why: 'It opens the funnel.' },
    card: { ...j.rows[0].card, kind: 'keep', do: 'Keep it on', because: 'The AI says it feeds the set.' } }] }) });
  const r = byId((await callsFor(nl())).calls, 'bl_chg');
  assert.equal(r.kind, 'keep'); assert.equal(r.action, null); assert.equal(r.aiChanged, true); assert.equal(r.reason, 'The AI says it feeds the set.');
  assert.match(r.rule, /The rule said "Turn off" \(Spent 3x the goal cost at under the goal ROAS\); the AI changed it/);
  saveSetting('suggest.mode', 'ai');
  const a = byId((await callsFor(nl())).calls, 'bl_chg');
  assert.equal(a.kind, 'keep'); assert.equal(a.action, null); assert.equal(a.aiNote, 'It opens the funnel.');
  saveSetting('suggest.mode', 'rules');
  await useFixtures();
});
await ok('a row decided today is not counted to decide', async () => {
  await useFixtures({ 'buyer-list': j => ({ ...j, rows: j.rows.map(r => (r.key === 'bl_nl_1' ? { ...r, decided: { decision: 'yes', by: 'owner', at: '2026-11-28T14:00:00Z' } } : r)) }) });
  const c = byId((await callsFor(nl())).calls, 'bl_nl_1');
  assert.equal(c.action, null); assert.equal(c.decided.decision, 'yes');
  assert.equal((await toDecide(nl())).count, 2);
  await useFixtures();
});
await ok('minoff is a hold in its own words, never dropped', async () => {
  await useFixtures({ 'buyer-list': j => ({ ...j, rows: [{ ...j.rows[0], key: 'bl_minoff', kind: 'minoff', card: { kind: 'trim', do: 'Take the $50 minimum off', because: 'The set spends without it.' } }] }) });
  const c = byId((await callsFor(nl())).calls, 'bl_minoff');
  assert.equal(c.kind, 'hold'); assert.equal(c.label, 'Take the minimum off'); assert.equal(c.action, null);
  await useFixtures();
});
await ok('the War Room reads activities with from= only', async () => {
  const { calls: log } = await import('./_fixtures.mjs');
  await warRoomCall(nl());
  const a = log.filter(x => x.includes('/api/activities'));
  assert.ok(a.length); assert.ok(a.every(x => !/&to=/.test(x)), a.join(' | '));
});

done('calls');
