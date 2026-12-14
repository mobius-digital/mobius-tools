/* The one calls engine (src/buyingcalls.js): the rules, then the saved morning of 2026-12-11 for every brand.
 * Offline. node test-buyingcalls.mjs */
import assert from 'node:assert/strict';
import { goalFor, judge, callsFor, movesFrom, reconcileRows, merNote } from './src/buyingcalls.js';
import { replay, loadFixtures } from './replay-calls.mjs';

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };
const W = (spend, sales, revenue, first) => ({ spend, sales, revenue, ...(first == null ? {} : { first }) });
const cpa = goalFor({ target_cpa: 30, target_roas: 2.5 }, {});   // $30 a sale, store floor 2.5x
const store = { y: { mer: 3 }, d3: { mer: 3 }, d7: { mer: 3 } };
const run = (campaigns, extra = {}) => callsFor({ goal: cpa, store, today: '2026-12-11', half: 'am', campaigns, ...extra });

/* ---------- one goal ---------- */
ok('one goal per brand: Brand settings decide, the bare account numbers do not', () => {
  const g = goalFor({ target_cpa: 47, target_roas: 2.5 }, { goal_metric: 'roas', goal_meta: 2 }, { aov: 88 });
  assert.equal(g.measure, 'roas'); assert.equal(g.goal, 2); assert.equal(g.goalRoas, 2); assert.equal(g.cpaLine, 44);
  assert.equal(g.floor, 2.5, 'target_roas is the store MER floor, never an ad goal');
  assert.match(g.says, /2\.00x ROAS on Meta/);
  const c = goalFor({ target_cpa: 30, target_roas: 2.5 }, {});
  assert.equal(c.measure, 'cpa'); assert.equal(c.goal, 30); assert.equal(c.cpaLine, 30);
  assert.equal(goalFor({}, {}).goal > 0, false, 'no goal set = no goal, never a guess');
});

/* ---------- the verdict ---------- */
ok('judge: steady raise, recent raise on a young budget, miss, thin', () => {
  assert.equal(judge({ y: W(100, 4), d3: W(300, 12), d7: W(700, 28) }, cpa).v, 'raise');
  /* 3 and 7 days still just over goal, yesterday on goal: a young budget raises on the recent days */
  const young = { y: W(300, 11), d3: W(900, 26), d7: W(2100, 61) };
  assert.equal(judge(young, cpa, { ageDays: 6 }).basis, 'recent');
  assert.equal(judge(young, cpa, { ageDays: 60 }).v, 'ok', 'an old budget that is only flat needs the 7 days too');
  assert.equal(judge({ y: W(100, 1), d3: W(300, 3), d7: W(700, 7) }, cpa).v, 'miss');
  assert.equal(judge({ y: W(10, 0), d3: W(30, 0), d7: W(50, 0) }, cpa).v, 'thin', 'under 2x the goal cost says nothing yet');
});

/* ---------- the calls ---------- */
ok('a call sits where the budget lives and lists its exact Meta writes', () => {
  const r = run([
    { id: 'C1', name: 'Scaling CBO', status: 'ACTIVE', budget: 300, sets: [{ id: 'A1', name: 'Broad', status: 'ACTIVE', budget: null, y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] },
    { id: 'C2', name: 'Testing ABO', status: 'ACTIVE', budget: null, sets: [
      { id: 'S1', name: 'Angle one', status: 'ACTIVE', budget: 200, y: W(200, 8), d3: W(600, 24), d7: W(1400, 56) },
      { id: 'S2', name: 'Angle two', status: 'ACTIVE', budget: 200, y: W(200, 2), d3: W(600, 6), d7: W(1400, 14) }] },
  ]);
  const [a, b] = r.calls;
  assert.deepEqual(r.calls.map(c => c.id), ['call:C2', 'call:C1'].sort((x, y) => (x === a.id ? -1 : 1)));
  const cbo = r.calls.find(c => c.id === 'call:C1'), abo = r.calls.find(c => c.id === 'call:C2');
  assert.deepEqual(cbo.writes.map(w => [w.kind, w.level, w.object, w.from, w.to]), [['budget', 'campaign', 'C1', 300, 360]]);
  assert.equal(abo.kind, 'move', 'one campaign, one call: the raise and the cut are one move');
  assert.deepEqual(abo.writes.map(w => [w.level, w.object, w.from, w.to]), [['adset', 'S1', 200, 240], ['adset', 'S2', 200, 160]]);
  assert.equal(r.calls.length, 2); assert.ok(r.calls.every(c => c.yes && c.yes_label));
  assert.ok(b);
});

ok('order: raises, then fixes, then cuts; one call per campaign; nothing written twice', () => {
  const r = run([
    { id: 'K', name: 'Old CBO', budget: 400, sets: [{ id: 'k1', name: 'Broad', y: W(400, 3), d3: W(1200, 9), d7: W(2800, 21, null, 20) }] },
    { id: 'F', name: 'Links Collection | Drop', budget: 100, first_day: '2026-12-01', sets: [{ id: 'f1', name: 'Broad', y: W(100, 1), d3: W(300, 3), d7: W(700, 7) }] },
    { id: 'R', name: 'Winner CBO', budget: 300, sets: [{ id: 'r1', name: 'Broad', y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] },
  ]);
  assert.deepEqual(r.calls.map(c => c.kind), ['raise', 'fix', 'cut']);
  assert.equal(new Set(r.calls.map(c => c.campaign.id)).size, r.calls.length);
  const objs = r.calls.flatMap(c => c.writes.map(w => `${w.level}:${w.object}`));
  assert.equal(new Set(objs).size, objs.length);
});

ok('a new drop is never cut: keep the budget, change the ads, link the cards being made', () => {
  const drop = { id: 'D', name: 'Links Lizard Collection | Drop', budget: 100, first_day: '2026-12-01', cards: [456, 457],
    sets: [{ id: 'd1', name: 'Broad US', y: W(105, 1), d3: W(350, 3), d7: W(990, 9) }] };
  const c = run([drop]).calls[0];
  assert.equal(c.kind, 'fix'); assert.deepEqual(c.writes, []); assert.equal(c.yes, false);
  assert.match(c.line, /^Keep \$100\. Change the ads: 2 new batches being made\.$/); assert.equal(c.yes_label, 'Open the 2 briefs');
  /* a drop that is on goal still raises */
  const good = run([{ ...drop, sets: [{ id: 'd1', name: 'Broad US', y: W(100, 4), d3: W(300, 12), d7: W(700, 28) }] }]).calls[0];
  assert.equal(good.kind, 'raise');
});

ok('no tiny moves: a raise is at least the step, a cut too small to matter is a fix call', () => {
  const small = run([{ id: 'S', name: 'Small CBO', budget: 72, sets: [{ id: 's1', name: 'Broad', y: W(72, 3), d3: W(216, 9), d7: W(504, 21) }] }]).calls[0];
  assert.equal(small.kind, 'raise'); assert.equal(small.writes[0].to, 95, '$72 plus 20% is $14: the step is $20 or more');
  const weak = run([{ id: 'T', name: 'Evergreen', budget: 50, sets: [{ id: 't1', name: 'Everyone', y: W(50, 0), d3: W(150, 1), d7: W(350, 3, null, 3) }] }]).calls[0];
  assert.equal(weak.kind, 'fix'); assert.deepEqual(weak.writes, []); assert.match(weak.line, /needs new ads/);
  for (const c of [small, weak]) for (const w of c.writes) assert.ok(Math.abs(w.to - w.from) >= 20);
});

ok('a New people budget is never cut for a weak read', () => {
  const c = run([{ id: 'N', name: 'Holiday 2026', budget: 400, sets: [{ id: 'n1', name: 'New people', y: W(400, 3), d3: W(1200, 9), d7: W(2800, 21) }] }]).calls[0];
  assert.equal(c.kind, 'fix'); assert.deepEqual(c.writes, []);
});

ok('the MER floor is information: a raise under it is still a raise, marked your call', () => {
  const low = { y: { mer: 2.6 }, d3: { mer: 2.2 }, d7: { mer: 2.1 } };
  const c = run([{ id: 'C', name: 'Winner CBO', budget: 300, sets: [{ id: 'a', name: 'Broad', y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] }], { store: low }).calls[0];
  assert.equal(c.kind, 'raise'); assert.equal(c.yes, true); assert.equal(c.your_call, true);
  assert.match(c.why, /Under the floor is your call, not a block/); assert.equal(c.writes[0].to, 360);
  const m = merNote({ ...low, channels: ['amazon'] }, cpa);
  assert.equal(m.under, true); assert.match(m.text, /store plus amazon/, "the brand's own MER channels name the scope");
});

ok('creators: one reset call at the floors, never a $9 to $11 move', () => {
  const sets = [
    { id: 'p', name: 'Creator Pool', budget: 15, y: W(15, 0), d3: W(45, 0), d7: W(170, 1), d14: W(260, 3) },
    { id: 'a', name: 'Creator | Holds', budget: 11, y: W(13, 1), d3: W(41, 1), d7: W(105, 4), d14: W(200, 8) },
    { id: 'b', name: 'Creator | Over and missing', budget: 45, y: W(49, 0), d3: W(178, 1), d7: W(557, 6), d14: W(650, 7) },
    { id: 'c', name: 'Creator | No sale', budget: 15, y: W(23, 0), d3: W(72, 0), d7: W(72, 0), d14: W(137, 0) },
    { id: 'd', name: 'Creator | New', budget: 15, y: W(15, 0), d3: W(30, 0), d7: W(30, 0), d14: W(30, 0) },
  ];
  const c = run([{ id: 'CR', name: '[MD] ABO | Creator Campaign', budget: null, sets }]).calls[0];
  assert.equal(c.kind, 'restructure');
  assert.deepEqual(c.writes.map(w => [w.object, w.kind, w.from, w.to]), [['p', 'budget', 15, 50], ['a', 'budget', 11, 25], ['b', 'budget', 45, 25], ['c', 'pause', 15, 0]]);
  assert.match(c.why, /Left alone, too little spend to judge: Creator \| New/);
  assert.equal(c.your_call, false, 'floors are not a scale call, so the MER note does not apply');
  for (const w of c.writes.filter(x => x.kind === 'budget')) assert.ok(w.to === 25 || w.to === 50);
});

ok('standing answers are settings: no cuts holds a cut, hands off holds everything', () => {
  const camp = [{ id: 'K', name: 'Old CBO', budget: 400, sets: [{ id: 'k1', name: 'Broad', y: W(400, 3), d3: W(1200, 9), d7: W(2800, 21, null, 20) }] }];
  const noCut = callsFor({ goal: goalFor({ target_cpa: 30, target_roas: 2.5 }, { no_cuts: 'Spend stays for now.' }), store, today: '2026-12-11', campaigns: camp }).calls[0];
  assert.equal(noCut.kind, 'fix'); assert.deepEqual(noCut.writes, []); assert.equal(noCut.held, 'Spend stays for now.'); assert.match(noCut.why, /^Held call: Cut \$400 to \$320/);
  const up = [{ id: 'C', name: 'Winner CBO', budget: 300, sets: [{ id: 'a', name: 'Broad', y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] }];
  const off = callsFor({ goal: goalFor({ target_cpa: 30, target_roas: 2.5 }, { hands_off: 'Read only here.' }), store, today: '2026-12-11', campaigns: up }).calls[0];
  assert.deepEqual(off.writes, []); assert.equal(off.yes, false); assert.equal(off.held, 'Read only here.');
});

ok('afternoon: raises wait for the morning; a cut never goes under what was spent today', () => {
  const up = [{ id: 'C', name: 'Winner CBO', budget: 300, spentToday: 120, sets: [{ id: 'a', name: 'Broad', y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] }];
  const pm = run(up, { half: 'pm' }).calls[0];
  assert.equal(pm.wait, 'Raises happen at the morning check-in.');
  assert.equal(movesFrom([pm], { half: 'pm' })[0].yes, false);
  const down = [{ id: 'K', name: 'Old CBO', budget: 400, spentToday: 350, sets: [{ id: 'k1', name: 'Broad', y: W(400, 3), d3: W(1200, 9), d7: W(2800, 21, null, 20) }] }];
  const cut = run(down, { half: 'pm' }).calls[0];
  assert.equal(cut.kind, 'cut'); assert.equal(cut.yes, false); assert.match(cut.wait, /already spent \$350 today/);
  assert.equal(run([{ ...down[0], spentToday: 40 }]).calls[0].yes, true);
});

ok('no goal, no data: no calls, and it says why', () => {
  const none = callsFor({ goal: goalFor({}, {}), store, today: '2026-12-11', campaigns: [{ id: 'C', name: 'X', budget: 100, sets: [{ id: 'a', name: 'A', y: W(100, 4), d3: W(300, 12), d7: W(700, 28) }] }] });
  assert.equal(none.calls.length, 0); assert.match(none.notes[0], /No goal is set/);
  assert.deepEqual(none.covered.campaigns, ['C'], 'still covered, so the other list cannot make its own call there');
  const quiet = run([{ id: 'Q', name: 'Quiet', budget: 100, sets: [{ id: 'q', name: 'A' }] }]).calls[0];
  assert.equal(quiet.kind, 'none'); assert.equal(quiet.nodata, true);
});

ok('the buyer list cannot disagree: rows on a judged campaign or ad set leave it, ad rows and other rows stay', () => {
  const engine = run([{ id: 'C1', name: 'Scaling CBO', budget: 300, sets: [{ id: 'A1', name: 'Broad', y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] }]);
  const rows = [
    { key: '1', kind: 'cut', level: 'adset', object: 'A1', adset_id: 'A1', campaign_id: 'C1', action: 'Pause this ad set', name: 'Broad' },
    { key: '2', kind: 'ai', ai_type: 'budget', level: 'campaign', object: 'C1', campaign_id: 'C1', do: 'budget', action: 'Lower budget', name: 'Scaling CBO' },
    { key: '3', kind: 'trim', level: 'ad', object: 'AD9', ad_id: 'AD9', adset_id: 'A1', campaign_id: 'C1', action: 'Pause this ad', name: 'Ad 9' },
    { key: '4', kind: 'ai', ai_type: 'other', level: 'adset', object: 'A1', adset_id: 'A1', action: 'Launch the Christmas batch', name: 'Broad' },
    { key: '5', kind: 'scale', level: 'adset', object: 'Z9', adset_id: 'Z9', campaign_id: 'ZZ', action: 'Raise budget 20%', name: 'A paused campaign the engine did not judge' },
    { key: '6', kind: 'launch', object: 'A1', action: 'Load batch 12', name: 'Batch 12' },
  ];
  const r = reconcileRows(rows, engine);
  assert.deepEqual(r.rows.map(x => x.key), ['3', '4', '5', '6']); assert.deepEqual(r.dropped.map(x => x.key), ['1', '2']);
  assert.deepEqual(reconcileRows(rows, null).rows.length, 6, 'no engine read = the list is left alone');
});

ok('no em dashes in anything a person reads', () => {
  const r = run([{ id: 'C', name: 'Winner — CBO', budget: 300, sets: [{ id: 'a', name: 'Broad', y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] }]);
  for (const c of r.calls) for (const t of [c.line, c.why, c.risk, c.yes_label, c.wait]) assert.ok(!/—/.test(t || ''));
});

/* ---------- the saved morning of 2026-12-11 ---------- */
const FX = loadFixtures();
const dartee = FX.find(f => f.act_id === 'brand_dartee_golf');

ok('Dartee, Dec 11: the goal is one number (ROAS 2.0x on Meta from Brand settings), not $47 in one list and 2.0x in the other', () => {
  const { goal } = replay(dartee);
  assert.equal(goal.measure, 'roas'); assert.equal(goal.goal, 2); assert.equal(goal.floor, 2.5);
  assert.equal(dartee.old_goal.checkin.goal_cpa, 47); assert.equal(dartee.old_goal.rule_rows.goal_roas, 2);
});

ok('Dartee, Dec 11: raise Holiday Video, Stills and Cutoff; Links Lizard keeps $100; creators are one reset; no contradictions', () => {
  const { engine, rows_left, rows_gone } = replay(dartee);
  const by = n => engine.calls.find(c => c.campaign.name.includes(n));
  const hol = by('Holiday 2026');
  assert.equal(hol.kind, 'raise'); assert.equal(hol.yes, true); assert.equal(hol.yes_label, 'Yes, all 3');
  assert.deepEqual(hol.writes.map(w => [w.name, w.from, w.to]), [['Holiday | Video', 935, 1120], ['Holiday | Stills', 430, 515], ['Holiday | Cutoff', 125, 150]]);
  assert.equal(hol.your_call, true, 'store MER 3 and 7 days sit under the 2.5x floor: said on the call, not a block');
  const liz = by('Links Lizard');
  assert.equal(liz.kind, 'fix'); assert.deepEqual(liz.writes, []); assert.match(liz.line, /^Keep \$100\. Change the ads: 2 new batches being made\.$/);
  const cr = by('Creator Campaign');
  assert.equal(cr.kind, 'restructure'); assert.match(cr.line, /^Reset 6 small ad sets: \$108 to \$125 a day$/);
  const w = Object.fromEntries(cr.writes.map(x => [x.name, x.kind === 'pause' ? 'off' : `${x.from}>${x.to}`]));
  assert.deepEqual(w, { 'Creator | Evan Olbricht': '45>25', 'Creator | Anthony Kaminski': 'off', 'Creator | Jett Slepak': 'off', 'Creator Pool': '15>50', 'Creator | Caleb Griffin': '11>25', 'Creator | Jesse Stinnett': '10>25' });
  assert.deepEqual(engine.calls.map(c => c.kind), ['raise', 'fix', 'restructure', 'none']);
  /* no contradictory rows: nothing left on the buyer list touches a campaign or ad set the check-in judged */
  const cov = new Set([...engine.covered.campaigns, ...engine.covered.adsets]);
  for (const r of rows_left) assert.ok(r.level === 'ad' || !cov.has(String(r.object)), `left a row on ${r.name}`);
  assert.ok(rows_gone.some(r => /Jesse Stinnett/.test(r.name) && /Raise/.test(r.action)) && rows_gone.some(r => /Jesse Stinnett/.test(r.name) && /Turn off/.test(r.action)),
    'the old list both raised and turned off Jesse; both rows leave');
});

ok('every brand, Dec 11: one call per campaign, every write at least the step, drops and New people never cut, holds kept', () => {
  assert.equal(FX.length, 8);
  for (const fx of FX) {
    const { engine, goal, rows_left } = replay(fx);
    assert.equal(new Set(engine.calls.map(c => c.campaign.id)).size, engine.calls.length, fx.name);
    const objs = engine.calls.flatMap(c => c.writes.map(w => `${w.level}:${w.object}`));
    assert.equal(new Set(objs).size, objs.length, `${fx.name}: an object written twice`);
    for (const c of engine.calls) {
      assert.ok(c.line && !/—/.test(c.line + c.why), fx.name);
      assert.equal(c.yes, c.writes.length > 0 && !c.wait, `${fx.name}: ${c.campaign.name}`);
      /* a creator reset moves a set to its floor ($25 or $50), which is the one move allowed under the step */
      for (const w of c.writes.filter(x => x.kind === 'budget')) assert.ok(c.kind === 'restructure' ? [25, 50].includes(w.to) : Math.abs(w.to - w.from) >= goal.minStep, `${fx.name}: tiny move on ${w.name}`);
      if (/drop/i.test(c.campaign.name)) assert.ok(!c.writes.some(w => w.kind === 'pause' || w.to < w.from), `${fx.name}: cut a drop`);
    }
    if (goal.handsOff || goal.noCuts) assert.ok(!engine.calls.some(c => c.writes.some(w => w.kind === 'pause' || w.to < w.from)), `${fx.name}: a held brand got a cut`);
    if (goal.handsOff) assert.ok(engine.calls.every(c => !c.writes.length), `${fx.name}: hands off`);
    const cov = new Set([...engine.covered.campaigns, ...engine.covered.adsets]);
    for (const r of rows_left) if (['cut', 'scale', 'trim', 'mixed'].includes(r.kind)) assert.ok(r.level === 'ad' || !cov.has(String(r.object)), `${fx.name}: left ${r.name}`);
  }
});

/* ---------- step 2 (2026-12-11): new campaigns, notes, creator offs as suggestions ---------- */
ok('a new campaign (under 14 days of spend) is never a cut: keep the budget, change the ads; raises stay allowed', () => {
  const miss = [{ id: 'm1', name: 'Broad', first_day: '2026-12-04', y: W(100, 1), d3: W(300, 3), d7: W(700, 7) }];
  const young = run([{ id: 'Y', name: 'Mystery Box | 3 Polos', budget: 105, first_day: '2026-12-04', sets: miss }]).calls[0];
  assert.equal(young.kind, 'fix'); assert.equal(young.line, 'Keep $105. Change the ads.'); assert.equal(young.writes.length, 0);
  assert.match(young.why, /A new campaign \(7 days old\) is never cut/);
  const old = run([{ id: 'O', name: 'Mystery Box | 3 Polos', budget: 105, first_day: '2026-10-01', sets: [{ ...miss[0], first_day: '2026-10-01' }] }]).calls[0];
  assert.equal(old.kind, 'cut', 'the same numbers on an old campaign are a cut');
  const cards = run([{ id: 'Y2', name: 'New CBO', budget: 105, first_day: '2026-12-04', cards: [{ id: 412 }], sets: miss }]).calls[0];
  assert.equal(cards.line, 'Keep $105. Change the ads: 1 new batch being made.'); assert.deepEqual(cards.link.cards, [{ id: 412 }]);
  /* ABO: the missing set is not cut down on a new campaign; the winner is still raised */
  const abo = run([{ id: 'A', name: 'Testing ABO', budget: null, first_day: '2026-12-05', sets: [
    { id: 'w', name: 'Winner', budget: 200, first_day: '2026-12-05', y: W(200, 8), d3: W(600, 24), d7: W(1400, 56) },
    { id: 'l', name: 'Loser', budget: 200, first_day: '2026-12-05', y: W(200, 2), d3: W(600, 6), d7: W(1400, 14) }] }]).calls[0];
  assert.deepEqual(abo.writes.map(w => [w.object, w.to > w.from]), [['w', true]]);
  const aboMiss = run([{ id: 'A2', name: 'Testing ABO', budget: null, first_day: '2026-12-05', sets: [
    { id: 'l', name: 'Loser', budget: 200, first_day: '2026-12-05', y: W(200, 2), d3: W(600, 6), d7: W(1400, 14) }] }]).calls[0];
  assert.equal(aboMiss.kind, 'fix'); assert.equal(aboMiss.writes.length, 0); assert.match(aboMiss.line, /^Keep \$200\. Change the ads/);
});

ok('every write carries one short reason', () => {
  const r = run([
    { id: 'C1', name: 'Scaling CBO', budget: 300, sets: [{ id: 'A1', name: 'Broad', y: W(300, 12), d3: W(900, 36), d7: W(2100, 84) }] },
    { id: 'K', name: 'Old CBO', budget: 400, sets: [{ id: 'k1', name: 'Broad', y: W(400, 3), d3: W(1200, 9), d7: W(2800, 21, null, 20) }] },
  ]);
  const w = r.calls.flatMap(c => c.writes);
  assert.ok(w.length >= 2 && w.every(x => x.note && !/[–—]/.test(x.note)));
  assert.equal(r.calls.find(c => c.id === 'call:C1').writes[0].note, 'CPA $25, 7 days');
  assert.equal(r.calls.find(c => c.id === 'call:K').writes[0].note, 'CPA $133, 7 days');
});

ok('creator offs on a "suggest" brand are suggestions: your call, each its own Yes, never in "Yes, all"', () => {
  const sets = [
    { id: 'p', name: 'Creator Pool', budget: 15, y: W(15, 0), d3: W(45, 0), d7: W(170, 1), d14: W(260, 3) },
    { id: 'c', name: 'Creator | No sale', budget: 15, y: W(23, 0), d3: W(72, 0), d7: W(72, 0), d14: W(137, 0) },
    { id: 'e', name: 'Creator | Also no sale', budget: 20, y: W(23, 0), d3: W(72, 0), d7: W(90, 0), d14: W(160, 0) },
  ];
  const G = goalFor({ target_cpa: 30, target_roas: 2.5 }, { creator_offs: 'suggest' });
  assert.equal(G.creatorOffs, 'suggest');
  const c = callsFor({ goal: G, store, today: '2026-12-11', half: 'am', campaigns: [{ id: 'CR', name: '[MD] ABO | Creator Campaign', budget: null, sets }] }).calls[0];
  assert.equal(c.kind, 'restructure'); assert.equal(c.your_call, true);
  assert.deepEqual(c.writes.map(w => [w.object, w.kind, !!w.suggest]), [['p', 'budget', false], ['c', 'pause', true], ['e', 'pause', true]]);
  assert.equal(c.yes_label, 'Yes', 'only the pool write is a plain Yes');
  assert.match(c.line, /The 2 offs are suggestions waiting on the creator review$/);
  assert.equal(c.writes[0].note, 'Takes the pool to its floor'); assert.equal(c.writes[1].note, '0 sales in 14 days. Its ads go back into the pool');
  /* any other brand: unchanged */
  const plain = run([{ id: 'CR', name: '[MD] ABO | Creator Campaign', budget: null, sets }]).calls[0];
  assert.ok(plain.writes.every(w => !w.suggest)); assert.equal(plain.yes_label, 'Yes, 3 changes'); assert.equal(plain.your_call, false);
});

ok('Dec 11 replay: Grunk Mystery Box keeps $105 and fixes the ads; Lucky creator offs are suggestions', () => {
  const grunk = replay(FX.find(f => /grunk/i.test(f.name))).engine.calls.find(c => /Mystery Box/.test(c.campaign.name));
  assert.equal(grunk.kind, 'fix'); assert.equal(grunk.line, 'Keep $105. Change the ads.');
  const lucky = replay(FX.find(f => /lucky/i.test(f.name))).engine.calls.find(c => c.kind === 'restructure');
  assert.equal(lucky.your_call, true); assert.ok(lucky.writes.filter(w => w.kind === 'pause').every(w => w.suggest));
  for (const fx of FX) for (const c of replay(fx).engine.calls) for (const w of c.writes) assert.ok(w.note, `${fx.name}: ${w.name} has no note`);
});

ok('one budget move a day: a budget that already changed today gets no second raise or cut', () => {
  const good = { y: W(100, 4), d3: W(300, 12), d7: W(700, 28) }, bad = { y: W(300, 2), d3: W(900, 6), d7: W(2100, 14) };
  const camps = [
    { id: 'C1', name: 'Scaling CBO', status: 'ACTIVE', budget: 4700, first_day: '2026-06-01', sets: [{ id: 'A1', name: 'Broad', status: 'ACTIVE', budget: null, ...good }], ...good },
    { id: 'C2', name: 'Testing ABO', status: 'ACTIVE', budget: null, first_day: '2026-06-01', sets: [
      { id: 'S1', name: 'A', status: 'ACTIVE', budget: 150, ...good }, { id: 'S2', name: 'B', status: 'ACTIVE', budget: 115, ...good }] },
    { id: 'C3', name: 'Old CBO', status: 'ACTIVE', budget: 500, first_day: '2026-06-01', sets: [{ id: 'A3', name: 'Everyone', status: 'ACTIVE', budget: null, ...bad }], ...bad },
  ];
  const free = run(camps).calls;
  assert.deepEqual(free.map(c => c.kind).sort(), ['cut', 'raise', 'raise'], 'with nothing moved today all three are calls');
  const r = run(camps, { moved: { 'campaign:C1': { from: 3906, to: 4700 }, 'adset:S2': { from: 94, to: 115 }, 'campaign:C3': { from: 600, to: 500 } } }).calls;
  const c1 = r.find(c => c.campaign.id === 'C1'), c2 = r.find(c => c.campaign.id === 'C2'), c3 = r.find(c => c.campaign.id === 'C3');
  assert.equal(c1.kind, 'none'); assert.equal(c1.yes, false); assert.deepEqual(c1.writes, []);
  assert.equal(c1.line, 'Nothing to do today. The budget already changed today: $3,906 to $4,700.');
  assert.equal(c3.kind, 'none'); assert.deepEqual(c3.writes, [], 'no second cut the same day either');
  /* the ad set that did not move still raises; the one that moved is named and left alone */
  assert.equal(c2.kind, 'raise'); assert.deepEqual(c2.writes.map(w => w.object), ['S1']);
  assert.match(c2.why, /Left alone, already changed today: B \$94 to \$115\./);
  const both = run(camps, { moved: { 'adset:S1': { from: 94, to: 150 }, 'adset:S2': { from: 94, to: 115 } } }).calls.find(c => c.campaign.id === 'C2');
  assert.equal(both.kind, 'none'); assert.equal(both.line, 'Nothing to do today. 2 budgets already changed today.'); assert.deepEqual(both.writes, []);
});

ok('a creator off cites the read that failed, never the one that held', () => {
  const sets = [
    { id: 'p', name: 'Creator Pool', budget: 15, y: W(15, 0), d3: W(45, 0), d7: W(170, 1), d14: W(260, 3) },
    /* on goal over 14 days, a clear miss on the last 7 */
    { id: 'j', name: 'Creator | Fading', budget: 12, y: W(15, 0), d3: W(41, 0), d7: W(118, 1), d14: W(230, 9) },
  ];
  const c = run([{ id: 'CR', name: '[MD] ABO | Creator Campaign', budget: null, sets }]).calls[0];
  const off = c.writes.find(w => w.object === 'j');
  assert.equal(off.kind, 'pause'); assert.match(off.note, /^CPA \$118, 7 days\. Its ads go back into the pool$/);
});

console.log(`\n${pass} passed`);

ok('new campaign = a fair read, not just days: 3 days AND 3x the goal cost of a sale spent ends the protection', async () => {
  const { isNewCampaign } = await import('./src/buyingcalls.js');
  const G = { cpaLine: 100 };
  assert.equal(isNewCampaign({ id: 'a', name: 'Test', d14: { spend: 300 } }, 3, G), false, '$100 goal, $100 a day: read on day 3');
  assert.equal(isNewCampaign({ id: 'a', name: 'Test', d14: { spend: 200 } }, 3, G), true, 'day 3, only 2x spent: still new');
  assert.equal(isNewCampaign({ id: 'a', name: 'Test', d14: { spend: 900 } }, 2, G), true, 'under 3 days: still new');
  assert.equal(isNewCampaign({ id: 'a', name: 'Test' }, 10, G), true, 'no spend known: days decide');
  assert.equal(isNewCampaign({ id: 'a', name: 'Test', d14: { spend: 50 } }, 20, G), false, 'past 14 days: read');
  assert.equal(isNewCampaign({ id: 'a', name: 'Fall Drop', d14: { spend: 9000 } }, 10, G), true, 'a drop stays protected');
});
