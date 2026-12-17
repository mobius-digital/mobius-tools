// node tests/checkin.mjs (from profit/v6). The Buying check-in (agency, owner only), step 2: the pure model (the
// amounts at a picked percent and the over 50% rule, what "Yes, all" covers, the CPA tone with a thin CPA never
// colored, No data never fine, the afternoon holding raises, the pill and the phone line, what a Yes sends), the sample
// world answering every read and write for three brands with Dartee's Dec 11 numbers, and that every write goes
// through write.js names with no dashes and no innerHTML anywhere in the folder.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as M from '../pages/checkin/model.js';
import * as S from '../pages/checkin/sample.js';
import { WRITES } from '../write.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const camp = (act, id) => S.sampleCalls(act).account.campaigns.find(c => c.id === id);
const HOL = () => camp('brand_dartee', 'cmp_da_hol');
const CRE = () => camp('brand_dartee', 'cmp_da_cre');

await ok('the percent picker: to = from x (1 + pct) rounded to $5', () => {
  assert.equal(M.raiseTo(935, 20), 1120);
  assert.equal(M.raiseTo(430, 20), 515);
  assert.equal(M.raiseTo(125, 20), 150);
  assert.equal(M.raiseTo(935, 30), 1215);
  assert.equal(M.raiseTo(100, 50), 150);
  assert.equal(M.basePct(HOL().call), 20);
});
await ok('a picked percent rewrites the lines, the headline and the Yes labels; cuts stay', () => {
  const call = HOL().call;
  assert.equal(M.headline(call, 20), 'Raise 3 ad sets 20%: $1,490 to $1,785');
  const at30 = M.scaled(call, 30);
  assert.deepEqual(at30.map(w => w.to), [1215, 560, 165]);
  assert.equal(M.headline(call, 30), 'Raise 3 ad sets 30%: $1,490 to $1,940');
  assert.equal(M.yesAllLabel(M.yesAll(at30).length), 'Yes, all 3');
  assert.ok(M.hasPicker(call));
  assert.ok(!M.hasPicker(CRE().call), 'a restructure has no How much');
  const mixed = { kind: 'raise', writes: [{ kind: 'budget', from: 100, to: 120 }, { kind: 'budget', from: 50, to: 40 }, { kind: 'pause', from: 10 }] };
  assert.deepEqual(M.scaled(mixed, 50).map(w => w.to), [150, 40, undefined]);
});
await ok('over 50% in one step asks twice, 50% does not', () => {
  assert.equal(M.isBigPct(50), false);
  assert.equal(M.isBigPct(51), true);
  assert.ok(M.scaled(HOL().call, 60).every(w => w.big));
  assert.ok(M.scaled(HOL().call, 50).every(w => !w.big));
});
await ok('"Yes, all" never includes a suggestion', () => {
  const cut = camp('brand_summit_sticks', 'cmp_ss_test').call;
  assert.equal(cut.writes.length, 2);
  assert.ok(cut.writes.some(w => w.suggest));
  const all = M.yesAll(cut.writes);
  assert.equal(all.length, 1);
  assert.ok(all.every(w => !w.suggest));
  assert.equal(M.stripOf(camp('brand_summit_sticks', 'cmp_ss_test'), 'am').count, 1);
  assert.equal(M.yesAllLabel(1), 'Yes');
  assert.equal(M.yesAllLabel(6), 'Yes, all 6');
});
await ok('a thin CPA is never colored; under or at the line is good, over is bad', () => {
  assert.equal(M.cpaTone({ cpa: 30, thin: true }, 44), null);
  assert.equal(M.cpaTone({ cpa: 90, thin: true }, 44), null);
  assert.equal(M.cpaTone({ cpa: 44 }, 44), 'good');
  assert.equal(M.cpaTone({ cpa: 45 }, 44), 'bad');
  assert.equal(M.cpaTone({ cpa: null }, 44), null);
  assert.equal(M.cpaTone({ cpa: 30 }, null), null);
  for (const b of S.SAMPLE_ACTS) for (const c of S.sampleCalls(b).account.campaigns) for (const w of [c.y, c.d3, c.d7]) if (w && w.thin) assert.equal(M.cpaTone(w, 1e9), null);
});
await ok('No data is never fine: red pill, no Yes, a red line', () => {
  const nd = camp('brand_summit_sticks', 'cmp_ss_broad');
  assert.ok(M.isNoData(nd));
  assert.equal(M.isFine(nd), false);
  assert.deepEqual(M.pillOf(nd), { tone: 'bad', text: 'No data' });
  const s = M.stripOf(nd, 'am');
  assert.equal(s.mode, 'nodata'); assert.equal(s.yes, false);
  assert.equal(M.isFine({ pill: { tone: 'good', text: 'No data' } }), false, 'a good tone on No data is still not fine');
  assert.deepEqual(M.pillOf({ pill: { tone: 'good', text: 'No data' } }), { tone: 'bad', text: 'No data' });
  assert.equal(M.isFine(camp('brand_summit_sticks', 'cmp_ss_np')), true);
  assert.equal(M.isFine(camp('brand_dartee', 'cmp_da_cbo2')), false, 'the campaign that could not be read is not fine');
  assert.equal(M.filterCampaigns(S.sampleCalls('brand_summit_sticks').account.campaigns, { need: true }).some(c => c.id === 'cmp_ss_broad'), true, 'No data shows under Needs a call');
});
await ok('the afternoon: a raise waits, a cut does not, and a cut never goes under today\'s spend', () => {
  const am = M.stripOf(HOL(), 'am'), pm = M.stripOf(HOL(), 'pm');
  assert.equal(am.yes, true); assert.equal(am.wait, null);
  assert.equal(pm.yes, false); assert.ok(pm.wait);
  assert.equal(M.stripOf(camp('brand_summit_sticks', 'cmp_ss_test'), 'pm').yes, true);
  const cre = M.stripOf(CRE(), 'pm');
  assert.equal(cre.wait, null, 'a reset to the floors is not a scale call: it can go in the afternoon');
  assert.equal(cre.writes.length, 6, 'every line of the reset can be tapped, so the headline is what Yes does');
  /* the worker marks the lines itself: a late cut waits for midnight, a marked raise for the morning */
  const mixed = { id: 'x', need: true, call: { id: 'call:x', kind: 'cut', yes: true, line: 'Cut 2', wait: 'B already spent more than the new budget. Make this cut at midnight.', writes: [
    { kind: 'budget', level: 'adset', object: 'a', name: 'A', from: 100, to: 80, spent_today: 20 }, { kind: 'budget', level: 'adset', object: 'b', name: 'B', from: 100, to: 80, spent_today: 90, late: true }] } };
  const mx = M.stripOf(mixed, 'pm');
  assert.deepEqual(mx.writes.map(w => w.name), ['A']); assert.equal(mx.yes, true); assert.ok(/midnight/.test(mx.wait));
  assert.equal(M.lineWaits(mixed.call.writes[1], mixed.call, 'pm'), 'At midnight');
  assert.equal(M.lineWaits({ kind: 'budget', from: 10, to: 12, wait: true }, { kind: 'raise' }, 'am'), 'Waits');
  assert.equal(M.addsOf([{ writes: [{ kind: 'budget', from: 100, to: 120 }, { kind: 'pause', from: 10 }] }]), 10);
  assert.deepEqual(M.cardOf({ id: 'card_456', n: 456, name: 'Lizard stills' }), { id: 'card_456', label: '456 Lizard stills' });
  assert.equal(M.stripOf(CRE(), 'am').writes.length, 6);
  assert.equal(M.safeCut({ kind: 'budget', from: 60, to: 45, spent_today: 50 }), 51);
  assert.equal(M.safeCut({ kind: 'budget', from: 60, to: 45, spent_today: 10 }), 45);
  assert.equal(M.nextAmount({ from: 935, to: 1120 }, 1000), 1200);
  assert.equal(M.nextAmount({ from: 60, to: 45, spent_today: 50 }, 80), 60);
});
await ok('the strip: orange Yes only for a real write, a plain link, Got it, a grey none line', () => {
  const liz = M.stripOf(camp('brand_dartee', 'cmp_da_liz'), 'am');
  assert.equal(liz.yes, false); assert.equal(liz.link.text, 'Open the 2 briefs'); assert.deepEqual(liz.link.cards.map(k => M.cardOf(k).id), ['card_456', 'card_457']);
  assert.equal(liz.line, 'Keep $100. Change the ads: 2 new batches being made.');
  const none = M.stripOf(camp('brand_summit_sticks', 'cmp_ss_np'), 'am');
  assert.equal(none.mode, 'none'); assert.equal(none.yes, false);
  assert.equal(M.stripOf(camp('brand_dartee', 'cmp_da_cbo2'), 'am').mode, 'nodata');
  assert.equal(M.stripOf({ call: { id: 'x', kind: 'fix', line: 'Check the page', writes: [] } }, 'am').gotit, true);
  const cre = M.stripOf(CRE(), 'am');
  assert.equal(cre.yesLabel, 'Yes, all 6'); assert.equal(cre.line, 'Reset 6 small ad sets: $108 to $125 a day');
});
await ok('each write line: name, old to new, the note, cuts marked', () => {
  const ls = CRE().call.writes.map(M.writeLine);
  assert.deepEqual(ls.map(l => [l.name, l.from, l.to]), [['Pool', '$15', '$50'], ['Caleb', '$11', '$25'], ['Jesse', '$10', '$25'], ['Evan', '$45', '$25'], ['Jett', null, 'Off'], ['Anthony', null, 'Off']]);
  assert.deepEqual(ls.map(l => l.cut), [false, false, false, true, true, true]);
  assert.equal(ls[3].note, 'CPA $80, 7 days. This one is a cut');
});
await ok('what a Yes sends: meta.check / meta.write body and the move id', () => {
  const w = HOL().call.writes[0];
  assert.deepEqual(M.bodyFor('brand_dartee', w, 1120), { act: 'brand_dartee', kind: 'budget', level: 'adset', object: 'as_da_vid', reason: 'CPA $35 yesterday, $44 over 3 days', amount: 1120 });
  assert.equal(M.moveId(w), 'w:budget:as_da_vid');
  const off = CRE().call.writes[4];
  const b = M.bodyFor('brand_dartee', off);
  assert.equal(b.kind, 'pause'); assert.equal(b.amount, undefined);
  assert.equal(M.moveId(off), 'w:pause:as_da_jett');
  assert.match(M.clientWhy(w, 1120), /raised the budget/);
  assert.match(M.clientWhy(off), /turned off/);
  assert.ok(!/Jett|Dartee/.test(M.clientWhy(off)), 'no names in the client line');
  assert.deepEqual(M.launchBody('a', 'card_1', { launch_on: '2026-12-17' }), { act: 'a', card: 'card_1', launch_on: '2026-12-17' });
  assert.deepEqual(M.briefBody('a', 'k', 'make'), { act: 'a', key: 'k', answer: 'make' });
  assert.equal(M.briefBody('a', 'k', 'anything').answer, 'no');
});
await ok('the pill, the phone line, the header words, callOn, Ads Manager', () => {
  assert.deepEqual(M.pillOf(HOL()), { tone: 'good', text: 'Raise 20%' });
  assert.equal(M.phoneLine(HOL()), '$1,490 a day. Spent $1,299, 36 sales, CPA $36. CPA 3 days $44, 7 days $50.');
  const acc = S.sampleCalls('brand_dartee').account;
  assert.equal(M.countLine(acc), '3 campaigns need a call');
  assert.equal(M.goalWords(S.sampleCalls('brand_dartee').goal), 'CPA goal $44.');
  assert.equal(M.goalWords({ says: 'Goal ROAS 2.00x' }), 'Goal ROAS 2.00x.');
  assert.match(M.addsLine(acc.adds), /^Yes to all adds \$\d+ a day\.$/);
  assert.equal(M.callOn(HOL().call, HOL()), '3 ad sets. Each ad set has its own budget');
  assert.equal(M.callOn({ writes: [] }, { type: 'CBO' }), 'the whole campaign. One budget for all its ad sets');
  assert.equal(M.adsManagerUrl('act_1001', 'cmp_da_hol'), 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1001&selected_campaign_ids=cmp_da_hol');
  assert.equal(M.adsManagerUrl(null, 'x'), null);
  const ch = M.changedLine({ who: 'Justin', via: 'Ads Manager', hours_ago: 18 }, 3);
  assert.equal(ch.text, 'Justin changed this 18 hours ago in Ads Manager'); assert.equal(ch.flag, '3 changes in 2 days');
  assert.equal(M.changedLine({ who: 'Cole', hours_ago: 2 }, 1).flag, null);
  assert.deepEqual(M.merPill(3.06, 2.5), { tone: 'good', text: 'Above the 2.50x floor' });
  assert.equal(M.merPill(2.1, 2.5).tone, 'bad');
});
await ok('search and sort at 10 or more campaigns, needs a call first', () => {
  const list = S.sampleCalls('brand_copper_kettle_pets').account.campaigns;
  assert.equal(list.length, 12); assert.ok(list.length >= M.SEARCH_AT);
  assert.equal(M.sortCampaigns(list, 'need')[0].id, 'cmp_ck_2');
  assert.equal(M.filterCampaigns(list, { q: 'puppy' }).length, 1);
  assert.equal(M.filterCampaigns(list, { need: true }).length, 1);
  const bySpend = M.sortCampaigns(list, 'spend');
  assert.ok(bySpend[0].y.spend >= bySpend[1].y.spend);
});
await ok('See why: the 8 funnel steps in order, the chart series, the ads grouped', () => {
  const d = S.sampleCamp('brand_dartee', 'cmp_da_hol');
  assert.deepEqual(M.orderSteps(d.steps).map(s => s.key), M.STEP_ORDER);
  assert.equal(M.stepValue('pct2', 0.0124), '1.24%');
  assert.equal(M.stepValue('money', 36), '$36');
  assert.equal(M.series(d.days, 'atc').length, 6);
  assert.equal(M.series(d.days, 'cpa')[5].value, 36);
  assert.equal(d.goal_cpa, 44); assert.equal(d.marks.length, 2);
  const g = M.byAdSet(d.ads.top);
  assert.deepEqual(g.map(x => x.name), ['Holiday | Video', 'Holiday | Stills', 'Holiday | Cutoff Dec 16']);
  assert.equal(M.adBars(d.ads.top[0], M.adsMax(d.ads.top))[2].share, 1);
  assert.equal(M.sortAds(d.ads.all, 'cpa').at(-1).cpa, null);
});
await ok('the sample answers every read for 3 brands, Dartee carries Dec 11', () => {
  assert.equal(S.SAMPLE_ACTS.length, 3);
  const chips = S.sampleChips();
  assert.equal(chips.brands.length, 3); assert.equal(chips.brands[0].name, 'Dartee');
  for (const act of S.SAMPLE_ACTS) {
    const c = S.sampleCalls(act, '2026-12-11:am');
    assert.ok(c.store && c.goal && c.account && Array.isArray(c.account.campaigns));
    for (const k of c.account.campaigns) { const d = S.sampleCamp(act, k.id); if (M.isNoData(k)) { assert.ok(d.error, 'a campaign that was not read has no See why numbers'); continue; } assert.ok(Array.isArray(d.days) && Array.isArray(d.steps) && d.ads, act + ' ' + k.id); }
    const l = S.sampleLaunch(act); assert.ok(Array.isArray(l.rows) && Array.isArray(l.days) && l.creative);
    assert.ok(S.sampleChannels(act).channels.length);
    assert.ok(Array.isArray(S.sampleChanges(act).rows));
    assert.ok(Array.isArray(S.sampleScore(act).items));
    assert.ok(S.sampleNow(act).now);
  }
  const da = S.sampleCalls('brand_dartee');
  /* Dartee is judged on MER with Amazon (3.71x); the online store only read sits under it, in the worker's shape */
  assert.equal(da.store.y.mer, 3.71); assert.equal(da.store.online.y.mer, 3.06); assert.equal(da.store.online.d3.mer, 2.49); assert.equal(da.store.online.d7.mer, 2.36); assert.equal(da.store.floor, 2.5);
  assert.equal(da.goal.goal, 2.0); assert.equal(da.goal.cpa_line, 44);
  assert.deepEqual(HOL().call.writes.map(w => [w.from, w.to]), [[935, 1120], [430, 515], [125, 150]]);
  assert.equal(HOL().call.your_call, false, 'above the floor is not a Your call');
  const s2 = S.sampleCalls('brand_summit_sticks').account.campaigns;
  assert.ok(s2.some(M.isNoData)); assert.ok(s2.some(c => c.call && c.call.kind === 'cut'));
  const l = S.sampleLaunch('brand_dartee');
  assert.ok(l.rows.filter(r => r.stage === 'Ready').every(r => r.can_launch));
  assert.ok(l.creative.fresh.some(x => x.state));
});
await ok('the sample answers every write in memory', async () => {
  S._resetSample();
  const act = 'brand_dartee';
  const dry = await S.sampleWrite('meta.check', { act, kind: 'budget', level: 'adset', object: 'as_da_vid', amount: 1120, dry: true });
  assert.equal(dry.before.daily_budget, 93500);
  const w = await S.sampleWrite('meta.write', { act, kind: 'budget', object: 'as_da_vid', amount: 1120 });
  assert.ok(w.write);
  assert.equal((await S.sampleWrite('meta.check', { act, kind: 'budget', object: 'as_da_vid', amount: 1200, dry: true })).before.daily_budget, 112000);
  assert.ok((await S.sampleWrite('meta.undo', { act, write: w.write })).ok);
  await S.sampleWrite('checkin.decide', { act, slot: '2026-12-11:am', move_id: 'w:budget:as_da_vid', decision: 'yes', write_id: w.write });
  assert.equal(S.sampleCalls(act).decisions['w:budget:as_da_vid'].decision, 'yes');
  await S.sampleWrite('checkin.decide', { act, move_id: 'w:budget:as_da_vid', decision: 'clear' });
  assert.equal(S.sampleCalls(act).decisions['w:budget:as_da_vid'], undefined);
  await S.sampleWrite('checkin.rule', { key: 'mon_thu', answer: 'yes' });
  await S.sampleWrite('checkin.launch', { act, card: 'card_457', launch_on: '2026-12-15', campaign_id: 'cmp_da_liz', adset_id: 'as_da_liz' });
  const r = S.sampleLaunch(act).rows.find(x => x.id === 'card_457');
  assert.equal(r.launch_on, '2026-12-15'); assert.equal(r.goes.campaign_id, 'cmp_da_liz');
  await S.sampleWrite('checkin.brief', { act, key: 'w:ad_da_j01', answer: 'make' });
  await S.sampleWrite('checkin.brief', { act, key: 'w:ad_da_291b', answer: 'no' });
  const cr = S.sampleLaunch(act).creative;
  assert.equal(cr.winners.length, 1); assert.ok(cr.winners[0].state);
  S._resetSample();
});
await ok('a creative row with a state is in the works; launch words', () => {
  assert.equal(M.creativeState({ state: '456 and 457 are in brief' }), '456 and 457 are in brief');
  assert.equal(M.creativeState({}), null);
  assert.equal(M.dueText({ due: '2026-12-08', late: true }, '2026-12-11'), 'Dec 8, late');
  assert.equal(M.dueText({ due: '2026-12-11' }, '2026-12-11'), 'today');
  assert.equal(M.whenWho('2026-12-10T19:07:00Z', 'Cole', 'Ads Manager'), 'Dec 10, 1:07pm, Cole in Ads Manager');
  assert.deepEqual(M.scoreOf('did_not'), ['bad', 'Did not']);
  assert.equal(M.cardHref('dartee', 456), '#/brand/dartee/creative/production?card=456');
});
await ok('the rules say the order, the step, the floor note and the floors', () => {
  const t = M.RULES.map(r => r.join(' ')).join(' ');
  for (const re of [/Raise first, then fix, then cut/, /20% and at least \$20/, /Your call/, /2x the goal cost of a sale/, /never cut/, /\$50 a day, a creator \$50/, /first click/, /Raises wait/]) assert.match(t, re);
  assert.equal(M.QUESTIONS.length, 4);
});

await ok('every write is a write.js name; reads.js has one function per part; no innerHTML, no dashes, no fetch', () => {
  const dir = new URL('../pages/checkin/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.js'));
  const src = files.map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const names = [...src.matchAll(/write\('([a-z.]+)'/g)].map(m => m[1]);
  for (const k of ['meta.check', 'meta.write', 'meta.undo', 'checkin.decide', 'checkin.rule', 'checkin.launch', 'checkin.brief']) assert.ok(names.includes(k), k + ' is used');
  for (const k of names) assert.ok(WRITES[k], k + ' is in write.js');
  assert.equal(WRITES['checkin.launch'].path, '/api/buying-checkin/launch');
  assert.equal(WRITES['checkin.brief'].path, '/api/buying-checkin/brief');
  assert.ok(!/innerHTML|insertAdjacentHTML|fetch\(/.test(src));
  assert.ok(!DASH.test(src), 'no em or en dash in the folder');
  assert.ok(!DASH.test(readFileSync(new URL('./checkin.mjs', import.meta.url), 'utf8')));
  const reads = readFileSync(new URL('reads.js', dir), 'utf8');
  for (const p of ['camp', 'launch', 'channels', 'changes', 'score', 'now']) assert.ok(reads.includes(`'${p}'`), 'reads ' + p);
  const style = readFileSync(new URL('style.js', dir), 'utf8');
  assert.ok(!/(background|color):\s*#|linear-gradient|border-radius/.test(style), 'style.js is layout only');
  assert.ok(!/label: 'Creative' \}/.test(readFileSync(new URL('index.js', dir), 'utf8')), 'no Creative tab');
});

await ok('since a change and budget use: campaign lines first, a set carries its name, thin reads flagged, at most 4', () => {
  assert.deepEqual(M.sinceLines(null), []);
  assert.deepEqual(M.sinceLines({ changed: { who: 'Cole' } }), []);
  const c = { changed: { since: { text: 'Since Dec 11: $1,680 spent, 43 sales, CPA $39.', thin: false } }, pace_read: { text: 'Spent $2,400 of its $4,000 budget yesterday.' },
    sets: [{ name: 'Broad', changed: { since: { text: 'Changed today: no full day to read yet.', thin: true } } }, { name: 'B', pace_read: { text: null } }] };
  const L = M.sinceLines(c);
  assert.equal(L.length, 3);
  assert.equal(L[0].text, 'Since Dec 11: $1,680 spent, 43 sales, CPA $39.');
  assert.equal(L[2].text, 'Broad: Changed today: no full day to read yet.');
  assert.equal(L[2].thin, true);
  const many = { sets: Array.from({ length: 9 }, (_, i) => ({ name: 'S' + i, changed: { since: { text: 'x' } } })) };
  assert.equal(M.sinceLines(many).length, 4);
});

await ok('Brand settings buying model: blank keeps the standard, only changed keys save, lines name each change', async () => {
  const B = await import('../pages/settings/buying-model.js');
  const before = B.buyingSheet({ mer_floor: 2.5, min_step: 0, no_cuts: '', drop_campaigns: [{ id: 12, name: 'Mystery Box', from: '2026-12-08' }, { id: null }] });
  assert.equal(before.min_step, null);
  assert.equal(before.creator_offs, 'auto');
  assert.deepEqual(before.drop_campaigns, [{ id: '12', from: '2026-12-08', name: 'Mystery Box' }]);
  const after = { ...before, mer_floor: null, no_cuts: 'Better ads and a better offer', creator_offs: 'suggest', drop_campaigns: [] };
  assert.deepEqual(B.buyingChanges(before, after), { mer_floor: 0, no_cuts: 'Better ads and a better offer', creator_offs: 'suggest', drop_campaigns: [] });
  assert.deepEqual(B.buyingChanges(before, before), {});
  const L = B.buyingLines(before, after, { goalRoas: 3 });
  assert.equal(L[0], 'Break-even MER: 2.5x to the goal ROAS (3x)');
  assert.ok(L.includes('No longer a new drop: Mystery Box'));
  assert.equal(B.badBuying('mer_floor', ''), null);
  assert.ok(B.badBuying('mer_floor', '25'));
  assert.ok(B.badBuying('min_step', '-1'));
  assert.equal(B.badBuying('min_step', '40'), null);
});

await ok('an ad row says its ATC and checkouts (Meta pixel), and nothing when the read has none', () => {
  assert.equal(M.funnelText({ atc: 120.4, checkouts: 41 }), '120 ATC, 41 checkouts (34.1%)');
  assert.equal(M.funnelText({ atc: 347, checkouts: 160, clicks: 3850 }), '347 ATC (9.0%), 160 checkouts (46.1%)');
  assert.equal(M.funnelText({ atc: 4, checkouts: 2, clicks: 40 }), '4 ATC (10.0%), 2 checkouts', 'no share on a base under 10');
  assert.equal(M.funnelText({ atc: 3, checkouts: 1 }), '3 ATC, 1 checkout');
  assert.equal(M.funnelText({ atc: 0, checkouts: 0 }), '0 ATC, 0 checkouts');
  assert.equal(M.funnelText({ spend: 10 }), null);
  assert.deepEqual(M.funnelSteps({ atc: 347, checkouts: 160, clicks: 3850 }), [{ label: 'ATC', value: 347, share: '9.0%', of: 'of link clicks', short: 'of link clicks', low: false }, { label: 'Checkouts', value: 160, share: '46.1%', of: 'of ATC', short: 'of ATC', low: false }]);
  assert.equal(M.funnelSteps({ atc: 4, checkouts: 2, clicks: 40 })[1].share, null, 'no share on a base under 10');
  assert.equal(M.funnelSteps({ spend: 10 }), null);
  const norms = M.funnelNorms([{ atc: 90, clicks: 1000, checkouts: 40 }, { atc: 100, clicks: 1000, checkouts: 50 }, { atc: 120, clicks: 1000, checkouts: 60 }, { atc: 5, clicks: 5 }]);
  assert.equal(norms.atc, 0.1, 'median over bases of 10 or more');
  assert.equal(M.funnelSteps({ atc: 13, clicks: 1000, checkouts: 6 }, norms)[0].low, true, '1.3% against a 10% norm is low');
  assert.equal(M.funnelSteps({ atc: 80, clicks: 1000, checkouts: 40 }, norms)[0].low, false);
  assert.equal(M.funnelNorms([{ atc: 9, clicks: 100 }]).atc, null, 'no norm under 3 ads');
  assert.equal(M.cvrText({ sales: 0, clicks: 40, cvr: 0 }), '-', 'no sale on few clicks is a dash');
  assert.equal(M.cvrText({ sales: 0, clicks: 400, cvr: 0 }), '0.0%');
  assert.equal(M.cvrText({ sales: 85, clicks: 3850, cvr: 0.0221 }), '2.2%');
  assert.equal(M.shareText(347, 3850), '9.0%'); assert.equal(M.shareText(3, 0), null); assert.equal(M.shareText(0, 40), null, 'a zero count shows no share');
  assert.equal(M.thinBase(4), true); assert.equal(M.thinBase(347), false);
  const src = readFileSync(new URL('../pages/checkin/index.js', import.meta.url), 'utf8');
  for (const k of ["key: 'atc', label: 'ATC'", "key: 'checkouts', label: 'Checkouts'", "key: 'cvr', label: 'CVR'", 'Meta pixel', 'atc: a.atc, checkouts: a.checkouts']) assert.ok(src.includes(k), k);
});

await ok('no goal: said, and a goal body with ROAS 2.5 by default', () => {
  assert.equal(M.noGoal({ goal: { goal: null } }), true);
  assert.equal(M.noGoal({ goal: { goal: 47 } }), false);
  assert.equal(M.noGoal({}), false, 'not read is not "no goal"');
  assert.deepEqual(M.goalBody('brand_x', '25', ''), { act: 'brand_x', target_cpa: 25, target_roas: 2.5 });
  assert.deepEqual(M.goalBody('brand_x', '31.456', '3'), { act: 'brand_x', target_cpa: 31.46, target_roas: 3 });
  assert.match(M.goalBody('brand_x', '', '2.5').error, /cost per sale/);
  assert.match(M.goalBody('brand_x', '20', 'abc').error, /ROAS/);
});
await ok('launch step: ready rows, pre-ticked ads, the default ad set and the go body', () => {
  assert.equal(M.isReadyRow({ stage: 'Ready' }), true);
  assert.equal(M.isReadyRow({ stage: 'Making', waiting: { n: 2 } }), true, 'waiting to go on stays in the ready list');
  assert.equal(M.isReadyRow({ stage: 'Review' }), false);
  const ads = [{ file_id: 'a', missing: [], launched: [] }, { file_id: 'b', missing: ['headline'], launched: [] }, { file_id: 'c', missing: [], launched: [{ eff_status: 'ACTIVE' }] }, { file_id: 'd', missing: [], launched: [{ eff_status: 'ARCHIVED' }] }];
  assert.deepEqual(M.preTicked(ads), ['a', 'd'], 'no copy or already live = not ticked');
  const T = [{ adset_id: '1' }, { adset_id: '2' }];
  assert.deepEqual(M.defaultSet({ goes: { adset_id: '2', guessed: false } }, { suggested: '1', why: 'x' }, T), { id: '2', why: 'Picked on the card.' });
  assert.equal(M.defaultSet({ goes: { adset_id: '9', guessed: false } }, { suggested: '1', why: 'Last launch' }, T).id, '1', 'a card pick that is not live falls back');
  assert.equal(M.defaultSet({}, { suggested: '7' }, T).id, '', 'never a set that is not live');
  const now = new Date('2026-12-17T15:00:00Z');
  assert.deepEqual(M.goBody('brand_x', 'b1', '1', ['a'], 'now', null, now), { act: 'brand_x', card: 'b1', adset_id: '1', file_ids: ['a'], when: 'now' });
  const t = M.goBody('brand_x', 'b1', '1', ['a'], 'tonight', null, now);
  assert.equal(t.when, 'tonight', 'the server works out Central midnight, never the browser clock');
  assert.equal(M.goWhenText(t, now), 'Fri, Dec 18, 12:00 AM CT');
  const p = M.goBody('brand_x', 'b1', '1', ['a'], 'pick', '2026-12-18T09:30', now);
  assert.deepEqual([p.when, p.at_local, M.goWhenText(p, now)], ['at', '2026-12-18T09:30', 'Fri, Dec 18, 9:30 AM CT']);
  assert.match(M.goBody('brand_x', 'b1', '1', ['a'], 'pick', '2026-12-17T08:00', now).error, /passed/, '8 AM Central is before 9 AM Central now');
  assert.match(M.goBody('brand_x', 'b1', '1', Array.from({ length: 13 }, (_, i) => 'f' + i), 'now', null, now).error, /12/);
  assert.equal(M.centralNow(now), '2026-12-17T09:00');
  assert.match(M.goBody('brand_x', 'b1', '', ['a'], 'now', null, now).error, /ad set/);
  assert.match(M.goBody('brand_x', 'b1', '1', [], 'now', null, now).error, /Tick/);
  assert.match(M.goBody('brand_x', 'b1', '1', ['a'], 'pick', '', now).error, /day and time/);
  assert.equal(M.goLabel(6, 'now'), 'Launch 6 ads now'); assert.equal(M.goLabel(1, 'tonight'), 'Schedule 1 ad');
});
await ok('the sample world answers the launch prep, a launch and a stop', async () => {
  const p = await S.sampleWrite('launch.prep', { act: 'brand_dartee', card_id: 'card_459' });
  assert.equal(p.ads.length, 4);
  const g = await S.sampleWrite('checkin.go', { act: 'brand_dartee', card: 'card_459', adset_id: 'as_da_vid', file_ids: ['f1', 'f2'] });
  assert.equal(g.on, 2);
  assert.equal((await S.sampleWrite('checkin.goStop', { act: 'brand_dartee', card: 'card_459' })).stopped, 1);
  for (const k of ['checkin.go', 'checkin.goStop', 'checkin.goRetry', 'checkin.goDismiss']) assert.ok(WRITES[k], k);
  assert.equal(WRITES['checkin.go'].path, '/api/buying-checkin/go');
});

await ok('steps 4 to 7 in the sample world: pipeline board, What changed window, Google and TikTok, creators', () => {
  const p = S.samplePipeline('brand_dartee');
  assert.deepEqual(p.cols.map(c => c.stage), ['Brief', 'Making', 'Review', 'Ready', 'Scheduled']);
  assert.equal(p.cols.reduce((t, c) => t + c.cards.length, 0), p.total, 'every card in one column');
  assert.ok(p.read.length < 400);
  const c1 = S.sampleChanges('brand_dartee', 1), c7 = S.sampleChanges('brand_dartee', 7);
  assert.ok(c1.rows.length < c7.rows.length && c1.rows.every(r => r.at.slice(0, 10) >= c1.from), 'the window filters');
  const o = S.sampleOther('brand_dartee');
  assert.equal(o.channels[0].rows.find(r => r.call.write).call.write.kind, 'budget');
  assert.deepEqual(S.sampleOther('brand_copper_kettle_pets').channels, [], 'a brand without the channel shows nothing');
  assert.ok(S.sampleCreators('brand_dartee').rows.some(r => r.need));
  assert.deepEqual(S.sampleCreators('brand_summit_sticks').rows, [], 'no creators = no block');
  for (const k of ['google.check', 'google.write']) assert.ok(WRITES[k], k);
  const all = JSON.stringify([p, c7, o, S.sampleCreators('brand_dartee')]);
  assert.ok(!/[\u2013\u2014]/.test(all));
});
console.log(`\ncheckin: ${n} passed`);
