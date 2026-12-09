// node tests/checkin.mjs (from profit/v6). The Buying check-in (agency, owner only): the off line on the page side
// (the same rule as the worker), which Buyer list calls show and which can be tapped, the afternoon holding raises,
// the mid-day amount when Meta's budget moved, the words, the sample world, and that every write goes through
// write.js names with no dashes and no innerHTML.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as M from '../pages/checkin/model.js';
import { sampleChips, sampleBrand, sampleCalls, sampleWhy, sampleWrite, sampleDay, sampleNow, _resetSample } from '../pages/checkin/sample.js';
import { WRITES } from '../write.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const G = { goalCpa: 40, goalRoas: 2.5 };

ok('off at 2x goal spent and 3 days with no sale, and not before', () => {
  assert.equal(M.offLine({ level: 'ad', spend: 79, sales: 0 }, G).ok, false);
  assert.equal(M.offLine({ level: 'ad', spend: 80, sales: 0, days: 2 }, G).ok, false);
  assert.equal(M.offLine({ level: 'ad', spend: 80, sales: 0, days: 3 }, G).ok, true);
  assert.match(M.offLine({ level: 'ad', spend: 50, sales: 0 }, G).why, /\$30 more spend/);
});
ok('off at 3x goal spent over 1.5x goal a sale', () => {
  assert.equal(M.offLine({ level: 'ad', spend: 121, sales: 2, roas: 1 }, G).ok, true);
  assert.equal(M.offLine({ level: 'ad', spend: 120, sales: 2, roas: 1 }, G).ok, false);
  assert.equal(M.offLine({ level: 'ad', spend: 119, sales: 1, roas: 1 }, G).ok, false);
  assert.equal(M.offLine({ level: 'ad', spend: 200, sales: 4, roas: 1 }, G).ok, false);
});
ok('never off while ROAS beats goal, never a New people set, never with no goal', () => {
  assert.equal(M.offLine({ level: 'ad', spend: 300, sales: 2, roas: 2.6 }, G).ok, false);
  assert.equal(M.offLine({ level: 'adset', name: 'Black Friday | New people', spend: 900, sales: 0 }, G).ok, false);
  assert.equal(M.offLine({ level: 'ad', name: 'x', spend: 900, sales: 0 }, { goalCpa: null }).ok, false);
});

ok('the Buyer list calls: turn off only at the line, budget calls left to the budget card', () => {
  const bl = JSON.parse(readFileSync(new URL('../pages/_sample/buyer-list.json', import.meta.url)));
  const calls = bl.rows.filter(r => r.act_id === 'brand_northlake_golf').map(r => ({ id: r.key, level: r.level, raw: r }));
  const rows = M.onOffRows(calls, { goal_cpa: 35, goal_roas: 2.5 });
  const by = Object.fromEntries(rows.map(r => [r.call.raw.key, r]));
  assert.equal(by.bl_nl_3, undefined, 'a budget call is not an on / off row');
  assert.equal(by.bl_nl_1.tag, 'off');                  // $1,400 for 24 sales: $58 a sale over $52.50, spent 3x
  assert.equal(by.bl_nl_2.tag, 'hold');                 // the New people set itself
  assert.match(by.bl_nl_2.why, /New people/);
  assert.equal(by.bl_nl_4.tag, 'hold');                 // $40, no sale: under 2x goal
  assert.equal(by.bl_nl_8.tag, 'off');                  // $310, no sale
  assert.equal(by.bl_nl_8.ad, 'ad_nl_109');
  assert.deepEqual(rows.map(r => r.tag), [...rows.map(r => r.tag)].sort((a, b) => ({ off: 0, on: 1, hold: 2 })[a] - ({ off: 0, on: 1, hold: 2 })[b]));
  assert.equal(M.toTap({ budget_open: 2, decided_budget: 1 }, rows), 1 + rows.filter(r => r.yes).length);
});

ok('one list of calls: cuts and ads off first, then raises and ads on; holds and afternoon raises are held', () => {
  const moves = [{ id: 'budget:campaign:1', kind: 'raise', yes: true, name: 'Holiday | CBO', from: 200, to: 250, why: '$20 a sale' },
    { id: 'budget:adset:2', kind: 'cut', yes: true, name: 'Test 412', from: 60, to: 45, why: '$103 a sale' },
    { id: 'budget:adset:3', kind: 'hold', yes: false, name: 'New people', from: 150, to: 150, why: 'never cut' }];
  const rows = [{ call: { id: 'a', raw: { key: 'bl_1' } }, tag: 'off', title: 'Turn off Ad 9', why: '$310 with no sale', yes: true, ad: 'ad_9' },
    { call: { id: 'b', raw: { key: 'bl_2' } }, tag: 'on', title: 'Turn on Ad 4', why: 'back', yes: true },
    { call: { id: 'c', raw: { key: 'bl_3' } }, tag: 'hold', title: 'Keep Ad 2', why: 'not at its line', yes: false }];
  const am = M.callList(moves, rows, 'am');
  assert.deepEqual(am.tap.map(x => x.kind), ['cut', 'off', 'raise', 'on']);
  assert.equal(am.tap[2].title, 'Raise Holiday | CBO $200 to $250');
  assert.equal(am.tap[1].id, 'call:bl_1'); assert.equal(am.tap[1].ad, 'ad_9');
  assert.deepEqual(am.held.map(x => x.kind), ['hold', 'hold']);
  const pm = M.callList(moves, rows, 'pm');
  assert.deepEqual(pm.tap.map(x => x.kind), ['cut', 'off', 'on']);
  assert.match(pm.held.find(x => x.kind === 'raise').why, /morning/);
  assert.equal(M.kindWord('off'), 'Turn off');
});

ok('the afternoon check-in holds raises; cuts stay', () => {
  const moves = [{ kind: 'raise', yes: true, why: 'a' }, { kind: 'cut', yes: true, why: 'b' }];
  const pm = M.slotView(moves, 'pm');
  assert.equal(pm[0].yes, false); assert.match(pm[0].wait, /morning/);
  assert.equal(pm[1].yes, true);
  assert.equal(M.slotView(moves, 'am')[0].yes, true);
});

ok('when Meta holds another budget, the same share again and never under today’s spend', () => {
  const cut = { kind: 'cut', from: 100, to: 75, spentToday: 80.2 };
  assert.equal(M.nextAmount(cut, 100), 75);
  assert.equal(M.nextAmount(cut, 120), 90);
  assert.equal(M.nextAmount(cut, 90), 82, 'not under the $80 already spent today');
  assert.equal(M.nextAmount({ kind: 'raise', from: 100, to: 125 }, 200), 250);
});

ok('a budget move becomes the row the shared Meta helpers read', () => {
  assert.deepEqual(M.budgetRow('brand_x', { kind: 'cut', level: 'adset', object: '123', name: 'T', why: 'w' }).adset_id, '123');
  const c = M.budgetRow('brand_x', { kind: 'raise', level: 'campaign', object: '9', name: 'C', why: 'w' });
  assert.equal(c.campaign_id, '9'); assert.equal(c.dir, 'up'); assert.equal(c.do, 'budget');
});

ok('the words: values, notes, the hero line, a move title', () => {
  assert.equal(M.stepValue({ key: 'ctr', value: 0.0175 }), '1.75%');
  assert.equal(M.stepValue({ key: 'cpm', value: 28.04 }), '$28.04');
  assert.equal(M.stepValue({ key: 'freq', value: 2.814 }), '2.81');
  assert.equal(M.stepNote({ key: 'checkouts', value: null, src: null }, ['checkouts']), 'Not wired');
  assert.equal(M.stepNote({ key: 'visits', value: null, src: 'tw' }, []), 'No Triple Whale');
  assert.equal(M.stepNote({ key: 'atc', value: 300, rate: 0.021, rateLabel: 'of visits' }, []), '2.1% of visits');
  assert.match(M.heroSay({ mer: 2.2, floor: 2.5 }, [{ kind: 'cut', yes: true }]), /^Under the 2\.50x floor\. No raises today\. Cut what is over goal: 1/);
  assert.match(M.heroSay({ mer: 3.1, floor: 2.5 }, [{ kind: 'raise', yes: true }]), /^Over the 2\.50x floor\. 1 can take more money\.$/);
  assert.match(M.heroSay({ mer: null, floor: 2.5 }, []), /not read/);
  assert.equal(M.moveTitle({ kind: 'raise', name: 'CBO', from: 2100, to: 2625 }), 'Raise CBO $2,100 to $2,625');
  assert.equal(M.QUESTIONS.length, 4);
  assert.deepEqual(M.QUESTIONS.map(q => q.key), ['cbo_testing', 'test_minimum', 'atc_in_cut', 'mon_thu']);
});

ok('the sample world: made up brands, one without Triple Whale, writes kept in memory', () => {
  _resetSample();
  const c = sampleChips();
  assert.deepEqual(c.brands.map(b => b.name), ['Northlake Golf', 'Summit Sticks', 'Copper Kettle Pets']);
  const b = sampleBrand('brand_copper_kettle_pets');
  assert.equal(b.hero.mer, null); assert.ok(b.missing.length);
  assert.equal(b.funnel.cur.find(s => s.key === 'visits').value, null);
  const nl = sampleBrand('brand_northlake_golf');
  assert.equal(nl.funnel.weak.key, 'atc');
  assert.ok(!DASH.test(JSON.stringify([c, b, nl])));
  const calls = sampleCalls('brand_northlake_golf'), why = sampleWhy('brand_northlake_golf');
  assert.equal(calls.part, 'calls'); assert.equal(calls.funnel, undefined, 'the calls half carries no funnel');
  assert.equal(calls.hero.goal_cpa, 47); assert.ok(calls.moves.length);
  assert.equal(why.part, 'why'); assert.equal(why.funnel.weak.key, 'atc'); assert.equal(why.moves, undefined);
});

ok('the page: built from v7 parts, no title of its own, calls before the why, the why read after the calls', () => {
  const src = readFileSync(new URL('../pages/checkin/index.js', import.meta.url), 'utf8');
  const style = readFileSync(new URL('../pages/checkin/style.js', import.meta.url), 'utf8');
  assert.match(src, /btn\('Yes', \{ kind: 'yes'/, 'Yes is the shared primary button');
  assert.ok(!/h\('h1'/.test(src), 'no second page title');
  assert.ok(!/Buying check-in: /.test(src), 'the head says Buying check-in once');
  assert.ok(src.indexOf("id: 'ci7-calls'") < src.indexOf("id: 'ci7-whyw'"), 'calls first');
  const open = src.slice(src.indexOf('async function openBrand'));
  assert.ok(open.indexOf('DATA = r.data') > 0 && open.indexOf('DATA = r.data') < open.indexOf('loadWhy(act)'), 'the why half is asked for after the calls paint');
  assert.ok(!/callsFor\('all'/.test(src), 'never every brand Buyer list in one read');
  assert.ok(!/(background|color):\s*#|linear-gradient|border-radius/.test(style), 'style.js is layout only');
  const morning = readFileSync(new URL('../pages/morning/index.js', import.meta.url), 'utf8');
  assert.ok(!/quickYes|sayNo|answerBox/.test(morning), 'the Morning report answers no ad call');
  assert.match(morning, /checkin\/index/, 'the Morning report links to the check-in');
});

await (async () => {
  _resetSample();
  const dry = await sampleWrite('meta.check', { kind: 'budget', object: 'cmp_ss_cbo2', amount: 2625, dry: true });
  assert.equal(dry.before.daily_budget, 210000);
  const w = await sampleWrite('meta.write', { kind: 'budget', object: 'cmp_ss_cbo2', amount: 2625 });
  assert.match(w.write, /^mw_sample/);
  await sampleWrite('checkin.decide', { act: 'brand_summit_sticks', slot: '2026-12-09:am', move_id: 'budget:campaign:cmp_ss_cbo2', decision: 'yes', write_id: w.write });
  assert.equal(sampleBrand('brand_summit_sticks').decisions['budget:campaign:cmp_ss_cbo2'].decision, 'yes');
  assert.equal(sampleChips().brands.find(b => b.act_id === 'brand_summit_sticks').decided_budget, 1);
  await sampleWrite('checkin.rule', { key: 'mon_thu', answer: 'no' });
  assert.equal(sampleBrand('brand_summit_sticks').rules.mon_thu.decision, 'no');
  n++; console.log('PASS  the sample writes: dry run, write, decision, rule');
})();

ok('the morning read: yesterday is the headline, the tree carries 3 and 7 days, the line names the goal', () => {
  const d = sampleDay('brand_northlake_golf');
  const rows = M.treeRows(d.campaigns);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'campaign:cmp_1');
  assert.equal(rows[0].children.length, 2);
  const set = rows[0].children[0];
  assert.equal(set.children.length, 2);
  assert.equal(set.spend, set.children.reduce((a, r) => a + r.spend, 0));
  const v = set.children.find(r => r.video);
  assert.ok(v.tired && v.cpa7 != null && v.hook != null);
  assert.ok(rows[0].children[1].children[0].wait);
  const say = M.daySay(d);
  assert.match(say, /yesterday/); assert.match(say, /goal/);
  assert.ok(!DASH.test(say));
  assert.equal(M.daySay({ ads: {} }), 'No Meta spend yesterday.');
  assert.equal(M.trend({ cpa: 40 }, null, 'cpa', M.money), '3d $40 · 7d -');
  assert.equal(M.goalTone(30, 40, true), 'good'); assert.equal(M.goalTone(3, 2.5), 'good'); assert.equal(M.goalTone(null, 40, true), null);
});

ok('the afternoon read: today against normal by now, the first sign is the line', () => {
  const nw = sampleNow('brand_northlake_golf');
  const t = M.nowTiles(nw.now);
  assert.deepEqual(t.map(x => x.key), ['revenue', 'orders', 'spend', 'mer']);
  assert.equal(t[0].now, '$1,120'); assert.equal(t[0].normal, '$1,810'); assert.equal(t[0].vs, 0.62);
  assert.match(M.nowSay(nw), /No orders in the last 3 hours/);
  assert.match(M.nowSay({ now: { vs: { revenue: 0.95 }, share_of_day: 0.5 }, signs: [] }), /95% of a normal day/);
  assert.equal(M.nowSay(null), 'Today is not read yet for this brand.');
  assert.ok(nw.budgets.some(b => b.flag));
});

ok('every write the page sends is a write.js name; no innerHTML, no dashes', () => {
  const dir = new URL('../pages/checkin/', import.meta.url);
  const src = readdirSync(dir).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const names = [...src.matchAll(/write\('([a-z.]+)'/g)].map(m => m[1]);
  assert.ok(names.length >= 5);
  for (const k of names) assert.ok(WRITES[k], k + ' is in write.js');
  assert.ok(WRITES['checkin.decide'] && WRITES['checkin.rule']);
  assert.ok(!/innerHTML|insertAdjacentHTML|fetch\(/.test(src));
  assert.ok(!DASH.test(src));
});

console.log(`\ncheckin: ${n} passed`);
