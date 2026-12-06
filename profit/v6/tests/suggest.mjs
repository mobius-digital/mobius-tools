// node tests/suggest.mjs (from profit/v6). Suggestions: Yes, No and Undo send what v5 sends (pages/meta/_write.js),
// in the same order, through write.js names only; big only over 50%; the dry run always dry; who may write; and the
// hard rules hold in the panel (Too early never cuts, a New people set never shows Cut, no spend minimum).
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL, SS } from './_fixtures.mjs';
import { write, setWriter } from '../write.js';
import { session, setSession } from '../session.js';
import { setMode } from '../modes.js';
import { callsFor, toDecide } from '../calls.js';
import { sampleWrite, resetSample, sampleDecided } from '../pages/ads/write-sample.js';
import { canWrite, bodyOf, expectOf, decisionBody, clientLine, isBig, BIG, actRow, moveOf, decidable, sections, groupBySet,
  checkMove, makeMove, sayNoWrites, undoMoves, clearDecision, recordYes, disagreeBody, hasMove, blocked, moveText, prospecting, startAmount } from '../pages/ads/act-model.js';

await useFixtures();
setMode('rules');
const nl = () => session().brands.find(b => b.id === NL);
const ss = () => session().brands.find(b => b.id === SS);
const json = v => JSON.parse(JSON.stringify(v));
/* a recorder: every write name and body, answers per name */
function recorder(answers = {}) {
  const seen = [];
  setWriter(async (name, body) => { seen.push({ name, body: json(body) }); const a = answers[name]; return typeof a === 'function' ? a(body, seen) : a || { ok: true }; });
  return seen;
}

/* ---------- 1. the bodies equal v5's (hand constants: v5 _write.js imports the DOM kit) ---------- */
const A = 'brand_northlake_golf';
const ROWS = {
  pauseAd: { act_id: A, key: 'k1', kind: 'cut', object: '111111', level: 'ad', name: 'Driver drop | UGC', action: 'Turn off', why: 'Spent $1,400 at 1.50x.', do: 'pause', ad_id: '111111', adset_id: '222222', campaign_id: '333333', card: { do: 'Turn off' } },
  pauseSet: { act_id: A, key: 'k2', kind: 'cut', object: '222222', level: 'adset', name: 'Wedges | Broad', action: 'Turn off', why: 'Under goal for 7 days.', do: 'pause', adset_id: '222222', campaign_id: '333333', card: null },
  budgetUp: { act_id: A, key: 'k3', kind: 'scale', object: '333333', level: 'campaign', name: 'BFCM 2026', action: 'Raise budget to $1,875/day', why: 'ROAS 2.67x.', do: 'budget', campaign_id: '333333', suggested_budget: 1875, budget: 1500, card: { do: 'Raise budget to $1,875/day' } },
  budgetDown: { act_id: A, key: 'k4', kind: 'trim', object: '444444', level: 'adset', name: 'Putters | Broad', action: 'Lower the budget', why: 'Cost per sale over goal.', do: 'budget', adset_id: '444444', campaign_id: '333333', card: { do: 'Lower the budget' } },
  minoff: { act_id: A, key: 'k5', kind: 'minoff', object: '555555', level: 'adset', name: 'Past buyers', action: 'Take the minimum off and pause', why: 'Not picked.', do: 'minoff', then: 'pause', adset_id: '555555', card: null },
};
await ok('bodyOf equals v5 for pause ad, pause ad set, budget up, budget down, minoff', () => {
  assert.deepEqual(bodyOf(ROWS.pauseAd), { act: A, kind: 'pause', level: 'ad', object: '111111', reason: 'From the Buyer list: Turn off. Spent $1,400 at 1.50x.' });
  assert.deepEqual(bodyOf(ROWS.pauseSet), { act: A, kind: 'pause', level: 'adset', object: '222222', reason: 'From the Buyer list: Turn off. Under goal for 7 days.' });
  assert.deepEqual(bodyOf(ROWS.budgetUp, 1875), { act: A, kind: 'budget', level: 'campaign', object: '333333', reason: 'From the Buyer list: Raise budget to $1,875/day. ROAS 2.67x.', amount: 1875 });
  assert.deepEqual(bodyOf(ROWS.budgetDown, 80), { act: A, kind: 'budget', level: 'adset', object: '444444', reason: 'From the Buyer list: Lower the budget. Cost per sale over goal.', amount: 80 });
  assert.deepEqual(bodyOf(ROWS.minoff), { act: A, kind: 'min_spend', level: 'adset', object: '555555', reason: 'From the Buyer list: Take the minimum off and pause. Not picked.', min: 0 });
  const long = bodyOf({ ...ROWS.pauseAd, why: 'x'.repeat(400) });
  assert.equal(long.reason.length, 280);
  assert.equal(bodyOf({ ...ROWS.pauseAd, why: null }).reason, 'From the Buyer list: Turn off. ');
});
await ok('expectOf equals v5', () => {
  assert.deepEqual(expectOf('pause', { status: 'ACTIVE' }), { status: 'ACTIVE' });
  assert.equal(expectOf('pause', {}), undefined);
  assert.deepEqual(expectOf('budget', { daily_budget: '150000' }), { daily_budget: '150000' });
  assert.deepEqual(expectOf('budget', { lifetime_budget: '5000' }), { lifetime_budget: '5000' });
  assert.equal(expectOf('budget', null), undefined);
  assert.deepEqual(expectOf('min_spend', { daily_min_spend_target: '2000' }), { daily_min_spend_target: '2000' });
  assert.deepEqual(expectOf('min_spend', {}), {});
});
await ok('decisionBody equals v5 (the card line, else the action)', () => {
  assert.deepEqual(decisionBody(ROWS.pauseAd, { decision: 'yes', write_id: 'mw_1' }), { act: A, object: '111111', action: 'cut', name: 'Driver drop | UGC', line: 'Turn off', decision: 'yes', write_id: 'mw_1' });
  assert.deepEqual(decisionBody(ROWS.pauseSet, { decision: 'no', note: 'Too soon' }), { act: A, object: '222222', action: 'cut', name: 'Wedges | Broad', line: 'Turn off', decision: 'no', note: 'Too soon' });
  assert.deepEqual(decisionBody(ROWS.minoff, { decision: 'clear' }), { act: A, object: '555555', action: 'minoff', name: 'Past buyers', line: 'Take the minimum off and pause', decision: 'clear' });
});
await ok('clientLine equals v5', () => {
  assert.equal(clientLine(ROWS.pauseAd), 'We turned off an ad that was spending without enough sales, so the money goes to the ads that sell.');
  assert.equal(clientLine(ROWS.pauseSet), 'We turned off an ad set that was spending without enough sales, so the money goes to the ads that sell.');
  assert.equal(clientLine(ROWS.budgetUp, 1875, 1500), 'We raised the budget on a campaign that is selling under the goal cost.');
  assert.equal(clientLine(ROWS.budgetDown, 80, 100), 'We lowered the budget on an ad set that cost more per sale than the goal.');
  assert.equal(clientLine(ROWS.minoff), 'We took the set spend floor off an ad set so Meta can put the money where the sales come from.');
  assert.equal(clientLine({ ...ROWS.pauseSet, do: 'resume' }), 'We turned an ad set back on because it was selling well.');
});
await ok('the 50% line: big over 50% only', () => {
  assert.equal(BIG, 0.5);
  assert.equal(isBig([{ field: 'daily_budget', from: '150000', to: '225000' }]).big, false);   // +50% exactly
  assert.equal(isBig([{ field: 'daily_budget', from: '150000', to: '225100' }]).big, true);
  assert.equal(isBig([{ field: 'daily_budget', from: '10000', to: '4000' }]).big, true);         // -60%
  assert.equal(isBig([{ field: 'status', from: 'ACTIVE', to: 'PAUSED' }]).big, false);
});

/* ---------- 2. Yes on a budget row: the steps, in order ---------- */
const call = async (id, brand = nl()) => (await callsFor(brand)).calls.find(c => c.id === id);
const DRY = body => ({ ok: true, dry: true, name: 'BFCM 2026', step: [{ field: 'daily_budget', from: '150000', to: String(Math.round(body.amount * 100)) }], before: { daily_budget: '150000' } });
await ok('Yes on a budget row sends meta.check, meta.write, buyer.decision, in order, with v5 bodies', async () => {
  const c = actRow(await call('bl_nl_3'));
  assert.equal(c.do, 'budget');
  const seen = recorder({ 'meta.check': DRY, 'meta.write': { ok: true, write: 'mw_t1', summary: 'Northlake Golf: campaign "BFCM 2026" budget $1,500/day to $1,875/day (+25%)' } });
  const plan = await checkMove(write, c, { amount: 1875, sample: true });
  assert.equal(plan.big, false); assert.equal(plan.from, 1500);
  const why = clientLine(c, 1875, plan.from);
  const r = await makeMove(write, c, plan, why);
  assert.deepEqual(seen.map(s => s.name), ['meta.check', 'meta.write', 'buyer.decision']);
  const reason = 'From the Buyer list: Raise budget to $1,875/day. ROAS 2.67x over 7 days, over the 2.2x Meta goal, on 391 sales.';
  assert.deepEqual(seen[0].body, { act: NL, kind: 'budget', level: 'campaign', object: 'cmp_nl_bfcm', reason, amount: 1875, dry: true });
  assert.deepEqual(seen[1].body, { act: NL, kind: 'budget', level: 'campaign', object: 'cmp_nl_bfcm', reason, amount: 1875, client_why: why, expect: { daily_budget: '150000' } });
  assert.ok(!('big' in seen[1].body), 'under 50%: no big key');
  assert.deepEqual(seen[2].body, { act: NL, object: 'cmp_nl_bfcm', action: 'raise', name: 'BFCM 2026', line: 'Raise budget to $1,875/day', decision: 'yes', write_id: 'mw_t1' });
  assert.equal(r.summary, 'campaign "BFCM 2026" budget $1,500/day to $1,875/day (+25%)');
  assert.deepEqual(r.writes, ['mw_t1']);
  setWriter(null);
});
await ok('over 50% the write carries big: true', async () => {
  const c = actRow(await call('bl_nl_3'));
  const seen = recorder({ 'meta.check': DRY, 'meta.write': { ok: true, write: 'mw_t2', summary: 'x' } });
  const plan = await checkMove(write, c, { amount: 3000, sample: true });
  assert.equal(plan.big, true); assert.equal(Math.round(plan.change * 100), 100);
  await makeMove(write, c, plan, 'We raised the budget.');
  assert.equal(seen[1].name, 'meta.write'); assert.equal(seen[1].body.big, true);
  setWriter(null);
});
await ok('the decision falls back to buyer.state when it fails (v5 :286-287)', async () => {
  const c = actRow(await call('bl_nl_3'));
  const seen = recorder({ 'meta.check': DRY, 'meta.write': { ok: true, write: 'mw_t3' }, 'buyer.decision': () => { throw Object.assign(new Error('down'), { status: 500 }); } });
  const plan = await checkMove(write, c, { amount: 1875, sample: true });
  await makeMove(write, c, plan, 'x');
  assert.deepEqual(seen.map(s => s.name), ['meta.check', 'meta.write', 'buyer.decision', 'buyer.state']);
  assert.deepEqual(seen[3].body, { act: NL, object: 'cmp_nl_bfcm', action: 'raise', status: 'done', name: 'BFCM 2026' });
  setWriter(null);
});
await ok('the turn-on guard comes back as need over_pause; over_pause rides on the check and the write', async () => {
  const row = { ...ROWS.pauseSet, do: 'resume', kind: 'scale' };
  recorder({ 'meta.check': { error: 'Held', need: 'over_pause', held: { by: 'Sam', day: 'Nov 20', why: 'No sales' } } });
  const r = await checkMove(write, row, {});
  assert.equal(r.need, 'over_pause'); assert.equal(r.held.by, 'Sam');
  const seen = recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'status', from: 'PAUSED', to: 'ACTIVE' }], before: { status: 'PAUSED' } }, 'meta.write': { ok: true, write: 'mw_t4' } });
  const plan = await checkMove(write, row, { over: 'It sold again' });
  await makeMove(write, row, plan, 'We turned it back on.');
  assert.equal(seen[0].body.over_pause, 'It sold again'); assert.equal(seen[1].body.over_pause, 'It sold again');
  assert.deepEqual(seen[1].body.expect, { status: 'PAUSED' });
  setWriter(null);
});
await ok('a minimum off on a "not picked" row: the minimum, then the pause, the newest write first', async () => {
  const c = actRow(await call('bl_nl_7'));
  assert.equal(c.do, 'minoff'); assert.equal(c.then, 'pause');
  const seen = recorder({ 'meta.check': b => (b.kind === 'pause' ? { ok: true, dry: true, step: [{ field: 'status', from: 'ACTIVE', to: 'PAUSED' }], before: { status: 'ACTIVE' } } : { ok: true, dry: true, step: [{ field: 'daily_min_spend_target', from: '2000', to: '0' }], before: { daily_min_spend_target: '2000' } }),
    'meta.write': b => ({ ok: true, write: b.kind === 'pause' ? 'mw_p' : 'mw_m', summary: 'x' }) });
  const plan = await checkMove(write, c, { sample: true });
  const r = await makeMove(write, c, plan, 'We took the floor off.');
  assert.deepEqual(seen.map(s => s.name + ':' + s.body.kind + (s.body.dry ? ':dry' : '')), ['meta.check:min_spend:dry', 'meta.write:min_spend', 'meta.check:pause:dry', 'meta.write:pause', 'buyer.decision:undefined']);
  assert.deepEqual(seen[1].body.expect, { daily_min_spend_target: '2000' }); assert.equal(seen[1].body.min, 0);
  assert.deepEqual(seen[3].body, { act: NL, kind: 'pause', level: 'adset', object: 'as_nl_wb', reason: seen[0].body.reason, client_why: 'We took the floor off.', expect: { status: 'ACTIVE' } });
  assert.deepEqual(r.writes, ['mw_p', 'mw_m']);
  setWriter(null);
});

/* ---------- 3. the dry run is always dry, the write never ---------- */
await ok('meta.check always carries dry: true; meta.write never does (the sample writer too)', async () => {
  resetSample();
  const seen = [];
  setWriter(async (name, body) => { seen.push({ name, body: json(body) }); return sampleWrite(name, body); });
  for (const [id, amount] of [['bl_nl_1'], ['bl_nl_3', 1875], ['bl_nl_7']]) {
    const c = actRow(await call(id));
    const plan = await checkMove(write, c, { amount, sample: true });
    assert.ok(!plan.error, id + ': ' + plan.error);
    await makeMove(write, c, plan, clientLine(c, amount, plan.from));
  }
  const checks = seen.filter(s => s.name === 'meta.check'), writes = seen.filter(s => s.name === 'meta.write');
  assert.ok(checks.length >= 4 && writes.length >= 4);
  assert.ok(checks.every(s => s.body.dry === true));
  assert.ok(writes.every(s => !('dry' in s.body)));
  assert.equal(sampleDecided().size, 3, 'the sample writer marks each decided in the tab');
  setWriter(null); resetSample();
});

/* ---------- 4. No ---------- */
await ok('No sends buyer.disagree (the full row), buyer.decide mine, buyer.decision no', async () => {
  const c = actRow(await call('bl_nl_1'));
  const seen = recorder({ 'buyer.disagree': { id: 'dg_1', answer: 'Noted.' } });
  const r = await sayNoWrites(write, c, 'It feeds the set');
  assert.deepEqual(seen.map(s => s.name), ['buyer.disagree', 'buyer.decide', 'buyer.decision']);
  assert.deepEqual(seen[0].body, json(disagreeBody(c, 'It feeds the set')));
  assert.equal(seen[0].body.row.key, 'bl_nl_1'); assert.equal(seen[0].body.why, 'It feeds the set');
  assert.deepEqual(seen[1].body, { act: NL, id: 'dg_1', decision: 'mine' });
  assert.deepEqual(seen[2].body, { act: NL, object: 'ad_nl_103', action: 'cut', name: 'Driver drop | UGC', line: 'Turn off', decision: 'no', note: 'It feeds the set' });
  assert.equal(r.answer, 'Noted.');
  setWriter(null);
});
await ok('a No the server cannot file says so and sends nothing more ("Which call")', async () => {
  const c = actRow(await call('bl_nl_1'));
  const seen = recorder({ 'buyer.disagree': { error: 'Which call?' } });
  const r = await sayNoWrites(write, c, 'Not now');
  assert.match(r.error, /not one of the rule suggestions/);
  assert.deepEqual(seen.map(s => s.name), ['buyer.disagree']);
  setWriter(null);
});

await ok('WRITES-14: a No is still saved when the lesson (a model call) fails, and says the lesson was not', async () => {
  const c = actRow(await call('bl_nl_1'));
  const seen = recorder({ 'buyer.disagree': { error: 'The model did not answer.' } });
  const r = await sayNoWrites(write, c, 'Not now');
  assert.equal(r.ok, true); assert.match(r.warn, /lesson was not saved/);
  assert.deepEqual(seen.map(s => s.name), ['buyer.disagree', 'buyer.decision']);
  setWriter(null);
});
await ok('WRITES-12: a failed No, a failed pick and a failed clear are said, never shown as saved', async () => {
  const c = actRow(await call('bl_nl_1'));
  recorder({ 'buyer.disagree': { id: 'dg_1', answer: 'Noted.' }, 'buyer.decision': { error: 'D1 busy' } });
  const r = await sayNoWrites(write, c, 'Not now');
  assert.ok(r.error); assert.match(r.error, /D1 busy/);
  recorder({ 'buyer.disagree': { id: 'dg_1', answer: 'Noted.' }, 'buyer.decide': { error: 'nope' } });
  const r2 = await sayNoWrites(write, c, 'Not now');
  assert.equal(r2.ok, true); assert.match(r2.warn, /pick on the lesson was not saved/);
  recorder({ 'buyer.decision': { error: 'D1 busy' } });
  const cl = await clearDecision(write, c);
  assert.match(cl.error, /still reads Yes/);
  recorder({ 'buyer.decision': { ok: true } });
  assert.deepEqual(await clearDecision(write, c), { ok: true });
  setWriter(null);
});

/* ---------- 5. Undo ---------- */
await ok('Undo sends meta.undo for each write, newest first, then buyer.decision clear', async () => {
  const c = actRow(await call('bl_nl_7'));
  const seen = recorder({ 'meta.undo': { ok: true } });
  const u = await undoMoves(write, NL, ['mw_p', 'mw_m']);
  assert.equal(u.ok, true);
  await clearDecision(write, c);
  assert.deepEqual(seen.map(s => s.name), ['meta.undo', 'meta.undo', 'buyer.decision']);
  assert.deepEqual(seen[0].body, { act: NL, write: 'mw_p' }); assert.deepEqual(seen[1].body, { act: NL, write: 'mw_m' });
  assert.equal(seen[2].body.decision, 'clear');
  setWriter(null);
});
await ok('a refused Undo is a failure with the server words (the sample refuses an unknown id)', async () => {
  resetSample(); setWriter(sampleWrite);
  const u = await undoMoves(write, NL, ['mw_nope']);
  assert.equal(u.ok, false); assert.deepEqual(u.fails, ['Nothing to undo by that id.']);
  setWriter(null);
});
await ok('a row with no Meta move only records the decision', async () => {
  const seen = recorder();
  const r = await recordYes(write, { ...ROWS.pauseAd, do: null });
  assert.equal(r.ok, true); assert.deepEqual(seen.map(s => s.name), ['buyer.decision']);
  setWriter(null);
});

/* ---------- 6. who may write ---------- */
await ok('canWrite: the team yes; a client, See as client, a viewer and a hands off brand no', () => {
  const s = session();
  assert.equal(canWrite(s, nl()), true);
  assert.equal(canWrite({ ...s, role: 'client' }, nl()), false);
  assert.equal(canWrite({ ...s, asClient: true }, nl()), false);
  assert.equal(canWrite({ ...s, me: { ...s.me, role: 'viewer' } }, nl()), false);
  assert.equal(canWrite({ ...s, me: { ...s.me, access: 'viewer' } }, nl()), false);
  assert.equal(canWrite(s, ss()), false, 'Summit Sticks is hands off');
  setSession({ asClient: true });
  assert.equal(canWrite(session(), nl()), false);
  setSession({ asClient: false });
});
await ok('a hands off brand: its calls show, none is decidable, none moves', async () => {
  const { calls } = await callsFor(ss());
  assert.ok(calls.length);
  assert.ok(calls.every(c => c.handsOff && !decidable(c) && moveOf(c) === null));
  assert.equal(sections(calls).count, 0);
});

/* ---------- 7. the hard rules hold in the panel ---------- */
for (const mode of ['rules', 'ai']) {
  await ok(`guards (${mode}): Too early never cuts, a New people set never shows Cut, no spend minimum`, async () => {
    setMode(mode);
    const { calls } = await callsFor(nl());
    const S = sections(calls);
    assert.ok(S.early.length, 'the fixture has a Wait row');
    assert.ok(S.early.every(c => c.kind === 'wait' && c.label !== 'Cut' && !decidable(c) && moveOf(c) === null));
    for (const c of calls.filter(x => (x.level === 'adset' || x.level === 'campaign') && /new people|prospect/i.test([x.objectName, x.parentName].join(' ')))) {
      assert.notEqual(c.kind, 'cut'); assert.notEqual(c.label, 'Cut'); assert.equal(moveOf(c), null); assert.equal(decidable(c), false);
    }
    assert.ok(!calls.some(c => c.id === 'bl_nl_5'), 'a minimum added is never suggested');
    assert.ok(calls.every(c => !/add .*minimum/i.test(c.label + ' ' + (c.reason || ''))));
    const mo = calls.find(c => c.id === 'bl_nl_7');
    assert.equal(moveOf(mo), 'minoff', 'taking a minimum off is allowed');
    /* the open list and the count: the rules' To decide plus a minimum to take off; decided rows sit apart */
    const open = (await toDecide(nl())).count;
    assert.equal(S.count, open + 1);
    assert.ok(S.decided.some(c => c.id === 'bl_nl_8'));
    assert.ok(S.toDecide.every(c => !c.decided && !c.expired && !c.handsOff));
  });
}
setMode('rules');
await ok('rows group by ad set, the set first', async () => {
  const { calls } = await callsFor(nl());
  const S = sections(calls);
  const np = S.groups.find(g => g.key === 'set:as_nl_np');
  assert.ok(np, 'the New people set is a group');
  assert.equal(np.rows[0].level, 'adset', 'the set line first');
  assert.ok(np.rows.slice(1).every(r => r.level === 'ad'));
  assert.equal(np.name, 'Black Friday | New people');
  const g = groupBySet([{ id: 'a', level: 'ad', objectId: '1', parentName: 'S', raw: { adset_id: 's1' } }, { id: 's', level: 'adset', objectId: 's1', objectName: 'S', raw: {} }]);
  assert.deepEqual(g[0].rows.map(r => r.id), ['s', 'a']);
});
await ok('every write goes through the reviewed names', async () => {
  const names = new Set();
  setWriter(async (name, body) => { names.add(name); return sampleWrite(name, body); });
  const c = actRow(await call('bl_nl_1'));
  const plan = await checkMove(write, c, { sample: true });
  const r = await makeMove(write, c, plan, 'x');
  await undoMoves(write, NL, r.writes); await clearDecision(write, c); await sayNoWrites(write, c, 'Not this one');
  const { WRITES } = await import('../write.js');
  for (const n of names) assert.ok(n in WRITES, n);
  setWriter(null); resetSample();
});


/* ---------- fix round: what the row shows is exactly what Yes sends ---------- */
const dollarsIn = t => { const m = /\$([\d,]+(?:\.\d+)?)/.exec(String(t || '')); return m ? +m[1].replace(/,/g, '') : null; };
for (const mode of ['rules', 'ai']) {
  await ok(`shown = sent for every fixture row, every brand (${mode})`, async () => {
    setMode(mode);
    const { calls } = await callsFor('all');
    let writes = 0;
    for (const c of calls) {
      const raw = c.raw || {};
      if (!decidable(c)) { assert.ok(!moveOf(c) || c.decided, c.id + ': a row with no Yes has no move'); continue; }
      const m = moveOf(c);
      if (!m) { assert.ok(!hasMove(raw), c.id + ': record only only when the row has no Meta move'); continue; }
      const row = actRow(c);
      const amount = m === 'budget' ? raw.suggested_budget || Math.round((raw.budget || 20) * 1.2) : undefined;
      const seen = recorder({ 'meta.check': b => sampleWrite('meta.check', b), 'meta.write': () => ({ ok: true, write: 'mw_x' + (++writes), summary: 'x' }) });
      const plan = await checkMove(write, row, { amount, sample: true });
      assert.ok(!plan.error, c.id + ': ' + plan.error);
      await makeMove(write, row, plan, 'x');
      const w = seen.find(s => s.name === 'meta.write').body;
      assert.equal(w.object, String(c.objectId), c.id + ': the write hits the object the row names');
      assert.equal(w.level, c.level, c.id + ': at the level the row names');
      if (c.kind === 'raise' || c.kind === 'scale') assert.ok(['budget', 'resume'].includes(w.kind), c.id);
      if (c.kind === 'cut') assert.ok(['pause', 'budget'].includes(w.kind), c.id);
      if (w.kind === 'budget') { const d = dollarsIn(c.action && c.action.summary); if (d != null) assert.equal(w.amount, d, c.id + ': the amount the row names'); }
      /* a name the move line prints is the row's own object, never the ad set printed as the ad */
      const printed = (/"([^"]+)"/.exec(moveText(row, amount)) || [])[1] || null;
      if (printed) assert.equal(printed, c.objectName, c.id + ': the move line names the object the row names');
      if (w.level === 'ad') assert.notEqual(printed, raw.adset, c.id + ': never the set as the ad');
      if (raw.changed) assert.equal(c.aiChanged, true);
      setWriter(null);
    }
    assert.ok(writes >= 3, 'the fixture rows were written');
  });
}
setMode('rules');
await ok('M1: an AI-changed row shows the AI words and move in rules mode, tagged', async () => {
  const c = await call('bl_nl_9');
  assert.equal(c.aiChanged, true); assert.equal(c.level, 'ad'); assert.equal(c.objectId, 'ad_nl_141');
  assert.match(c.action.summary, /Turn off ad Irons 3/); assert.match(c.rule, /The rule said "Turn off"/);
  assert.deepEqual(bodyOf(actRow(c)), { act: NL, kind: 'pause', level: 'ad', object: 'ad_nl_141', reason: 'From the Buyer list: Turn off ad Irons 3, keep the set. Irons 3 took most of the spend at 0.6x; the other two ads in the set sell.' });
  /* the second probe: the row names $120 but the row's amount is $400: no Yes */
  const odd = { ...c, kind: 'raise', action: { kind: 'raise', summary: 'Raise budget to $120/day' }, raw: { ...c.raw, do: 'budget', level: 'adset', ad_id: null, adset_id: 'as_nl_ir', suggested_budget: 400 }, level: 'adset', objectId: 'as_nl_ir' };
  assert.equal(moveOf(odd), null); assert.equal(decidable(odd), false); assert.equal(blocked(odd), true);
});
const base = { id: 'p1', brandId: NL, expired: false, handsOff: false, decided: null, expiresAt: null };
await ok('M2: the pause after a minimum never turns off a New people set; where it stays, both steps show', async () => {
  const np = { ...base, kind: 'hold', level: 'adset', objectId: 'as_nl_np', objectName: 'Black Friday | New people', action: null,
    raw: { kind: 'minoff', do: 'minoff', then: 'pause', act_id: NL, object: 'as_nl_np', level: 'adset', adset_id: 'as_nl_np', name: 'Black Friday | New people', action: 'Take the minimum off and pause' } };
  assert.equal(prospecting(np), true); assert.equal(moveOf(np), 'minoff');
  const row = actRow(np);
  assert.equal(row.then, null, 'the pause is dropped');
  assert.doesNotMatch(moveText(row), /turns it off/);
  const seen = recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'daily_min_spend_target', from: '2000', to: '0' }], before: { daily_min_spend_target: '2000' } }, 'meta.write': { ok: true, write: 'mw_m' } });
  await makeMove(write, row, await checkMove(write, row, { sample: true }), 'x');
  assert.deepEqual(seen.map(s => s.name + ':' + s.body.kind), ['meta.check:min_spend', 'meta.write:min_spend', 'buyer.decision:undefined']);
  setWriter(null);
  const wb = await call('bl_nl_7');
  assert.equal(wb.label, 'Take the minimum off and pause');
  assert.equal(actRow(wb).then, 'pause');
  assert.match(moveText(actRow(wb)), /takes the spend minimum off the ad set "Wedges \| Broad", then turns it off/);
});
await ok('S1: the New people guard looks at what the write hits, not the label level', async () => {
  const s1 = { ...base, kind: 'cut', level: 'ad', objectId: 'as_hol', objectName: 'Holiday | New people', action: { kind: 'cut', summary: 'Turn off' },
    raw: { kind: 'cut', do: 'pause', act_id: NL, object: 'as_hol', level: 'adset', adset_id: 'as_hol', name: 'Holiday | New people' } };
  assert.equal(moveOf(s1), null, 'the write would pause the set the row calls an ad');
  assert.equal(moveOf({ ...s1, level: 'adset' }), null, 'a New people set is never paused');
  assert.equal(decidable(s1), false); assert.equal(blocked(s1), true);
  assert.equal(moveOf({ ...s1, level: 'adset', objectName: 'Holiday | Broad', raw: { ...s1.raw, name: 'Holiday | Broad' } }), 'pause', 'any other set can be paused');
});
await ok('S2: a row whose move the rules blocked gets no Yes, not a silent record', async () => {
  const s2 = { ...base, kind: 'trim', level: 'adset', objectId: 'as_np', objectName: 'BF | New people', action: { kind: 'trim', summary: 'Lower budget to $60/day' },
    raw: { kind: 'trim', do: 'budget', act_id: NL, object: 'as_np', level: 'adset', adset_id: 'as_np', name: 'BF | New people', suggested_budget: 60 } };
  assert.equal(decidable(s2), false); assert.equal(blocked(s2), true);
  const keep = { ...s2, kind: 'keep', action: null, objectName: 'Wedges', raw: { ...s2.raw, kind: 'mixed', name: 'Wedges' } };
  assert.equal(decidable(keep), false, 'a Keep row with a budget move');
  const note = { ...keep, action: { kind: 'cut', summary: 'Look closer' }, kind: 'cut', raw: { ...keep.raw, do: 'brief' } };
  assert.equal(decidable(note), true, 'no Meta move at all: Yes records it'); assert.equal(moveOf(note), null);
});
await ok('v5 parity: a budget decrease and a stalled set pause can be written, never on New people', async () => {
  const dec = { ...base, kind: 'trim', level: 'adset', objectId: 'as_w', objectName: 'Wedges | Broad', action: { kind: 'trim', summary: 'Lower budget to $60/day' },
    raw: { kind: 'trim', do: 'budget', act_id: NL, object: 'as_w', level: 'adset', adset_id: 'as_w', name: 'Wedges | Broad', suggested_budget: 60, budget: 100 } };
  assert.equal(moveOf(dec), 'budget'); assert.equal(decidable(dec), true);
  const stalled = { ...base, kind: 'hold', level: 'adset', objectId: 'as_s', objectName: 'Old set', action: null,
    raw: { kind: 'stalled', do: 'pause', act_id: NL, object: 'as_s', level: 'adset', adset_id: 'as_s', name: 'Old set' } };
  assert.equal(moveOf(stalled), 'pause'); assert.equal(decidable(stalled), true);
  /* a New people set's budget is raised, never cut, whatever is typed */
  const raise = { ...dec, kind: 'raise', objectName: 'BF | New people', raw: { ...dec.raw, kind: 'scale', name: 'BF | New people', suggested_budget: 150 }, action: { kind: 'raise', summary: 'Raise budget to $150/day' } };
  assert.equal(moveOf(raise), 'budget');
  recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'daily_budget', from: '10000', to: '8000' }], before: { daily_budget: '10000' } } });
  const r = await checkMove(write, actRow(raise), { amount: 80, sample: true, noCut: prospecting(raise) });
  assert.match(r.error, /never cut/);
  setWriter(null);
});
await ok('S3: a suggestion past its window cannot be answered, even from a panel left open', async () => {
  const c = await call('bl_nl_3');
  assert.equal(decidable(c), true);
  const past = { ...c, expiresAt: new Date(Date.now() - 1000).toISOString() };
  assert.equal(decidable(past), false); assert.equal(moveOf(past), null);
  assert.equal(decidable(c, Date.parse(c.expiresAt) + 1), false, 'checked against the clock at the click');
});
await ok('a row with no real id is refused before any write outside the sample', async () => {
  const seen = recorder();
  const r = await checkMove(write, actRow(await call('bl_nl_7')), { sample: false });
  assert.match(r.error, /no id to change here/); assert.deepEqual(seen, []);
  setWriter(null);
});

await ok('an Undo from Changes clears a minimum and pause Yes only once both writes are undone', async () => {
  const { noteDecision, afterUndo, liveCall } = await import('../pages/ads/suggest.js');
  const c = await call('bl_nl_7');
  const seen = recorder();
  noteDecision(c, { decision: 'yes', writes: ['mw_p', 'mw_m'], by: 'sam@example.com' });
  assert.equal(liveCall(c).decided.decision, 'yes');
  await afterUndo('mw_m');
  assert.equal(liveCall(c).decided.decision, 'yes', 'the pause still stands');
  assert.deepEqual(seen, []);
  await afterUndo('mw_p');
  assert.equal(liveCall(c).decided, null, 'both undone: the suggestion is back');
  assert.deepEqual(seen.map(s => s.name + ':' + s.body.decision), ['buyer.decision:clear']);
  setWriter(null);
});

await ok('R2-1: an AI-changed row that moved to one ad names the ad, never the set as the ad', async () => {
  const c = await call('bl_nl_9');
  assert.equal(c.raw.name, 'Irons | Broad', 'the fixture is worker-shaped: name stays the set');
  assert.equal(c.objectName, 'Irons 3 | Static', 'the card names the ad');
  const t = moveText(actRow(c));
  assert.equal(t, 'Yes turns off the ad.');
  assert.doesNotMatch(t, /Irons \| Broad/);
  const plain = await call('bl_nl_1');
  assert.equal(moveText(actRow(plain)), 'Yes turns off the ad "Driver drop | UGC".', 'an ad row with its own name prints it');
});
await ok('R2-2: a Cut or Trim budget row with no number starts empty, refuses a raise, and never says raised', async () => {
  const trim = { ...base, kind: 'trim', level: 'adset', objectId: 'as_w', objectName: 'Wedges | Broad', action: { kind: 'trim', summary: 'Lower the budget' },
    raw: { kind: 'trim', do: 'budget', act_id: NL, object: 'as_w', level: 'adset', adset_id: 'as_w', name: 'Wedges | Broad', budget: 100 } };
  const row = actRow(trim);
  assert.equal(row.dir, 'down');
  assert.equal(startAmount(row, 100), null, 'no +20% seed');
  recorder({ 'meta.check': b => ({ ok: true, dry: true, step: [{ field: 'daily_budget', from: '10000', to: String(Math.round(b.amount * 100)) }], before: { daily_budget: '10000' } }) });
  assert.match((await checkMove(write, row, { amount: 120, sample: true })).error, /lowers the budget/);
  assert.match((await checkMove(write, row, { amount: 100, sample: true })).error, /lowers the budget/, 'the same amount is not a cut');
  const ok80 = await checkMove(write, row, { amount: 80, sample: true });
  assert.ok(!ok80.error); assert.equal(ok80.from, 100);
  assert.match(clientLine(row, 80, 100), /^We lowered the budget/);
  assert.match(clientLine(row, 120, 100), /^We lowered the budget/, 'a Trim row never says raised');
  assert.match(clientLine(row, 120, null), /^We lowered the budget/);
  /* the mirror: a Raise row typed lower is refused */
  const up = actRow(await call('bl_nl_3'));
  assert.equal(up.dir, 'up');
  assert.match((await checkMove(write, up, { amount: 50, sample: true })).error, /raises the budget/);
  setWriter(null);
});
await ok('a record-only row prints what Yes does before the click', () => {
  assert.equal(moveText({ ...ROWS.pauseAd, do: null }), 'Yes saves your answer, nothing changes in Meta.');
});
done('suggest');
