// node tests/customers-lifecycle.mjs (from profit/v6). Hiro game plan step 5 (2026-12-10): Customers gets Lifecycle,
// Retention, Product paths and Groups after its Overview, Channel overlap kept. The numbers come from the workers'
// lifecycle module (profit/worker/src/lifecycle.js, tested in profit/worker/test-lifecycle.mjs); here: the words and rows
// the pages draw, the sample world, missing data as a note, the menu, the router and the copy rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK, SS } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
const EM = String.fromCharCode(8212), EN = String.fromCharCode(8211);
await useFixtures();
const M = await import('../pages/customers/life/model.js');
const { sampleCustomers } = await import('../pages/customers/sample.js');
const { sampleLifecycle } = await import('../pages/customers/life/sample.js');
const core = await import('../pages/customers/life/core.js');
const menu = await import('../menu.js');
const { BUILT } = await import('../router.js');
const { session } = await import('../session.js');

const FROM = '2026-11-10', TO = '2026-12-09';
const answer = act => sampleCustomers(act, FROM, TO);
const brandOf = id => (session().brands || []).find(b => b.id === id);
const L = answer(NL).journey.lifecycle;

await ok('the sample world: Northlake has a full, believable lifecycle; Summit differs; Copper Kettle has no Triple Whale', () => {
  assert.ok(L && L.window && L.before && L.retention && L.paths && L.groups, 'every part is there');
  assert.equal(L.paying_only, true);
  assert.ok(L.customers > 2000, 'thousands of customers');
  const s = L.window.stages;
  assert.ok(s.first.orders > s.second.orders && s.second.orders > 0 && s.third.orders > 0, 'first orders lead, repeat orders exist');
  for (const k of ['first', 'second', 'third']) assert.equal(s[k].ads + s[k].email + s[k].none, s[k].orders, k + ' splits add up');
  const m90 = L.retention.marks.find(m => m.days === 90);
  assert.ok(m90.rate > 0.1 && m90.rate < 0.4, 'a believable 3 month come back: ' + m90.rate);
  assert.ok(L.paths.steps[0].length >= 3 && L.paths.rows.length > 5, 'paths to follow');
  assert.equal(L.groups.groups.length, core.GROUPS.length, 'every group, even an empty one');
  const S = answer(SS).journey.lifecycle;
  assert.notEqual(S.customers, L.customers, 'Summit is its own brand');
  const C = answer(CK);
  assert.ok(!C.journey || C.journey.have === false || !C.journey.lifecycle, 'Copper Kettle has no order history to follow');
});

await ok('missing data is a note with why and what next, never a zero', () => {
  const ck = M.lifeOf(answer(CK), brandOf(CK));
  assert.notEqual(ck.state, 'ok');
  assert.ok(ck.note && ck.note.length > 30, 'a sentence says why');
  assert.equal(M.lifeOf({ journey: { have: false, reason: 'No Triple Whale' } }).state, 'not_connected');
  assert.match(M.lifeOf({ journey: { have: false } }).note, /Triple Whale/);
  const old = M.lifeOf({ journey: { have: true, history: {} } });
  assert.equal(old.state, 'missing'); assert.match(old.note, /next read/);
  const empty = M.lifeOf({ journey: { have: true, lifecycle: { ...L, customers: 0 } } });
  assert.equal(empty.state, 'empty'); assert.match(empty.note, /\$0/);
  assert.equal(M.lifeOf(answer(NL), brandOf(NL)).state, 'ok');
  assert.equal(M.lifeOf(answer(NL), { id: 'x', connections: ['shopify'] }).state, 'no_history', 'Shopify only: the Value page\'s own rule');
});

await ok('Lifecycle: one row per order number with the click split; the sentence counts the repeat orders', () => {
  const rows = M.stageRows(L);
  assert.deepEqual(rows.map(r => r.id), ['first', 'second', 'third']);
  assert.equal(M.stageTotal(rows), rows.reduce((t, r) => t + r.orders, 0));
  for (const r of rows) { assert.equal(r.click, r.ads + r.email); assert.equal(typeof r.before, 'number', 'the period before is there for the pill'); }
  assert.ok(Math.abs(rows.reduce((t, r) => t + r.share, 0) - 1) < 1e-9, 'shares add to 100%');
  const s = M.stageSentence(rows);
  assert.match(s, /^Of [\d,]+ orders, [\d,]+ were first orders and [\d,]+ came from people who bought before\. \d+% of those repeat orders had an ad or email click first\.$/);
  assert.equal(M.stageSentence(rows.map(r => ({ ...r, orders: 0, click: 0 }))), 'No paying orders in these dates.');
});

await ok('Lifecycle views: four, picked by ?view=, each a row of tiles with a before', () => {
  assert.deepEqual(M.VIEWS.map(v => v.id), ['first', 'returning', 'gaps', 'winbacks']);
  assert.equal(M.viewOf('gaps'), 'gaps'); assert.equal(M.viewOf('nope'), 'first'); assert.equal(M.viewOf(null), 'first');
  for (const v of [M.firstView(L), M.returningView(L), M.gapView(L), M.winbackView(L)]) {
    assert.ok(v.sentence && !/NaN|undefined|null/.test(v.sentence), v.sentence);
    for (const f of v.figs) assert.ok('before' in f && f.label, f.id);
  }
  const f = M.firstView(L);
  assert.equal(f.figs[0].now, L.window.first_time.customers);
  assert.match(f.sentence, /bought for the first time/);
  const g = M.gapView(L);
  assert.equal(g.orders, L.window.gaps.buckets.reduce((t, b) => t + b.orders, 0));
  assert.deepEqual(g.buckets.map(b => b.label), ['1 to 30 days', '31 to 60 days', '61 to 90 days', '91 to 180 days', '181 to 365 days', 'Over a year']);
  assert.ok(g.figs.every(x => x.neutral), 'days between orders are neither good nor bad');
  const w = M.winbackView(L);
  assert.match(w.sentence, /more than 90 days/);
  assert.ok(w.products.every(p => p.name), 'winback products have names');
  assert.equal(M.fmtOf('money')(1234), '$1,234'); assert.equal(M.fmtOf('pct')(0.213), '21%'); assert.equal(M.fmtOf('days')(1), '1 day');
  assert.equal(M.fmtOf('count')(null), 'No data', 'a missing number says so');
});

await ok('Retention: the curve, its marks, a sentence, and month rows with dashes when too new', () => {
  const R = L.retention;
  const pts = M.curvePoints(R);
  assert.ok(pts.length >= 40, 'about a year of weeks');
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i].week > pts[i - 1].week);
  assert.match(M.retentionSentence(R), /^Of first-time buyers, \d+% within a month, \d+% within 3 months and \d+% within 6 months order again\.$/);
  assert.equal(M.retentionSentence({ marks: [] }), 'Too few first-time buyers are old enough to say yet.');
  const rows = M.monthRows(R);
  assert.ok(rows.length >= 6);
  assert.ok(rows.every(r => r.cells.length === M.MONTH_COLS.length));
  assert.ok(rows.some(r => r.cells.some(c => c == null)), 'the newest months are too new for some columns (a dash)');
  assert.deepEqual(M.MONTH_LABELS, ['1 month', '2 months', '3 months', '6 months', '12 months']);
  assert.match(M.monthSentence(R), /The stronger the color, the better\. Customers who first bought in \w+ \d{4} came back best: \d+% within 3 months\./);
  assert.equal(M.monthName('2026-03'), 'Mar 2026');
  assert.equal(M.histWinOf(L.history), 'All orders, ' + M.monthName(L.history.from.slice(0, 7)) + ' to ' + M.monthName(L.history.to.slice(0, 7)), 'the window line has years');
  assert.equal(M.histWinOf(null), 'All order history');
  assert.ok(R.trend && R.trend.now && R.trend.before, 'the 3 month change has its two groups of buyers');
});

await ok('Product paths: three columns that follow the picks, a sentence, and a table of 5+ people', () => {
  const P = L.paths;
  const C = M.pathColumns(P);
  assert.equal(C.first.pick, P.steps[0][0].id, 'no pick: the most bought first product');
  assert.ok(C.second.rows.length > 0 && C.second.rows.every(r => r.people >= M.MIN_PATH));
  assert.match(M.pathSentence(C), /^Of the [\d,]+ first-time .+ buyers who came back, \d+% next bought .+\./);
  const other = P.steps[0][1].id;
  const C2 = M.pathColumns(P, other);
  assert.equal(C2.first.pick, other, 'a pick moves the second column');
  assert.ok(C2.second.rows.every(r => P.rows.some(x => x.step === 1 && x.from === other && x.to === r.id)));
  assert.equal(M.pathColumns(P, 'no-such').first.pick, C.first.pick, 'a stale pick falls back');
  const T = M.pathRows(P, 1);
  assert.ok(T.length > 0 && T.every(r => r.people >= M.MIN_PATH && r.from && r.to && r.share > 0 && r.share <= 1));
  assert.ok(Object.values(P.retired || {}).length > 0, 'the sample has a product no longer sold');
  const empty = M.pathColumns({ first_buyers: 0, steps: [[], [], []], rows: [], chains: [], names: {} });
  assert.equal(empty.first.pick, null); assert.equal(M.pathSentence(empty), 'No first order has products to follow yet.');
});

await ok('Groups: plain names, now against before, a sentence, and moves in and out', () => {
  const rows = M.groupRows(L.groups);
  assert.deepEqual(rows.map(r => r.id), core.GROUPS.map(g => g.id));
  assert.ok(rows.every(r => r.name && r.rule && typeof r.before === 'number'));
  assert.ok(Math.abs(rows.reduce((t, r) => t + r.share, 0) - 1) < 1e-9);
  assert.match(M.groupSentence(rows), /best customers/);
  const mv = M.movesFor(L.groups, 'best');
  assert.ok(mv.into.length > 0, 'people moved into Best customers');
  assert.ok(mv.into.every(x => x.id !== 'best' && x.name));
  const now = rows.find(r => r.id === 'best').people;
  assert.equal(mv.stayed + mv.into.reduce((t, x) => t + x.people, 0), now, 'who stayed plus who came in is the group now');
  assert.equal(M.groupName('none'), 'Had not bought yet');
  assert.ok(!core.GROUPS.some(g => /klaviyo|sync/i.test(g.name + g.rule)), 'no sync, read only');
});

await ok('menu, router and Ask: four Customers tabs in the new look (the tab cuts), the pages built, old look falls back', () => {
  assert.deepEqual(menu.TABS_V7.customers.map(t => t.id), ['value', 'repeat', 'paths', 'groups']);
  assert.deepEqual(menu.TABS_V7.customers.map(t => t.label), ['Overview', 'Repeat buyers', 'What they buy next', 'Groups']);
  assert.ok(BUILT.has('customers/repeat'), 'Repeat buyers is built');
  assert.equal(menu.TABS_V7.customers[0].label, 'Overview');
  for (const k of ['lifecycle', 'retention', 'paths', 'groups']) assert.ok(BUILT.has('customers/' + k), k + ' is built');
  assert.match(src('router.js'), /'customers\/lifecycle': 'customers'/, 'the old look sends the new tabs to its Customers page');
  assert.match(src('pages/ask/model.js'), /'customers\/groups': 'customers\/groups'/);
  assert.ok(menu.CLIENT_LINES ? menu.CLIENT_LINES.includes('customers') : true, 'clients see Customers');
});

await ok('words and rules: no em or en dashes, no team controls, no sync button, paying orders said, every page has its fold', () => {
  const files = ['pages/customers/life/model.js', 'pages/customers/life/view.js', 'pages/customers/life/sample.js', 'pages/customers/life/core.js',
    'pages/customers/lifecycle.js', 'pages/customers/retention.js', 'pages/customers/paths.js', 'pages/customers/groups.js'];
  for (const f of files) {
    const s = src(f);
    assert.ok(!s.includes(EM) && !s.includes(EN), f + ' has a dash');
    assert.doesNotMatch(s, /\b(behaviour|colour|analyse)\b/, f + ' is American English');
  }
  for (const f of files.slice(4)) {
    const s = src(f);
    assert.match(s, /howFold\(/, f + ' has How it\'s calculated');
    assert.match(s, /lifeFrame\(/, f + ' loads with grey shapes and words');
    assert.match(s, /lifeAsk\(/, f + ' opens with its question');
    assert.doesNotMatch(s, /sync|role ===|isTeam|asClient/i, f + ' has no team only control and no sync');
  }
  assert.match(src('pages/customers/life/model.js'), /Paying orders only/);
  assert.equal(src('pages/customers/life/core.js'), fs.readFileSync(path.join(here, '../../worker/src/lifecycle.js'), 'utf8'), 'the browser copy is the worker\'s');
});

await ok('sample is quick and the same each time', () => {
  const t = Date.now();
  const a = sampleLifecycle(NL, FROM, TO), b = sampleLifecycle(NL, FROM, TO);
  assert.ok(Date.now() - t < 3000);
  assert.deepEqual(a.window.stages, b.window.stages);
});

await ok('review fixes: points not a percent of a percent, one 3 month group, retired per cell, a failed build has its own note', () => {
  /* 3 month tile: the newest grown group with its change only when both groups have 20+, else no change */
  const R = L.retention, t = M.threeMonth(R);
  if (R.trend.now.customers >= 20 && R.trend.before.customers >= 20) { assert.equal(t.trend, true); assert.equal(t.value, R.trend.now.rate); assert.match(t.sub, /^First bought /); }
  const thin = M.threeMonth({ marks: [{ days: 90, customers: 5, back: 1, rate: 0.2 }], trend: { now: { customers: 5, rate: 0.2 }, before: { customers: 50, rate: 0.1 } } });
  assert.equal(thin.trend, false); assert.equal(thin.value, null);
  assert.match(src('pages/customers/retention.js'), /ptsPill\(t3\.value, t3\.before/);
  assert.match(src('pages/customers/life/view.js'), /f\.fmt === 'pct' \? ptsPill/);
  assert.match(src('pages/customers/life/view.js'), / pt' : ' pts'/);
  /* retired per cell */
  const rows = M.pathRows({ rows: [{ step: 1, from: 'a', to: 'b', people: 9, starting: 20, share: 0.45 }], names: { a: 'Alpha', b: 'Beta' }, retired: { a: true } });
  assert.equal(rows[0].fromRetired, true); assert.equal(rows[0].toRetired, false);
  /* shares that add to 100 */
  assert.deepEqual(M.shares100([1, 1, 1]).reduce((a, v) => a + v, 0), 100);
  assert.deepEqual(M.shares100([0, 0, 0]), [0, 0, 0]);
  /* a caught build crash */
  const f = M.lifeOf({ journey: { have: true, lifecycle: { error: true } } }, brandOf(NL));
  assert.equal(f.state, 'failed'); assert.doesNotMatch(f.note, /few minutes/);
  /* winback buckets */
  assert.equal(M.gapView(L).buckets.at(-1).label, 'Over a year');
  /* Retention and Paths read all history: no date picker */
  for (const p of ['retention', 'paths']) { assert.match(src('pages/customers/' + p + '.js'), /controls: \[\]/); assert.match(src('pages/customers/' + p + '.js'), /allHistory: true/); }
  /* no competitor named in anything a client reads */
  for (const p of ['lifecycle', 'retention', 'paths', 'groups', 'life/model', 'life/view']) {
    const code = src('pages/customers/' + p + '.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /Hiro/, p);
  }
  assert.doesNotMatch(src('pages/customers/retention.js'), /cohort table/);
  /* the arrow rule: up, above and over point up */
  assert.match(src('kit/v7.js'), /\^\(up\|above\|over\)\\b/);
  assert.ok(!src('pages/changes/changes7.js').includes(String.fromCharCode(8)), 'no backspace characters in the Changes regex');
});

done('customers-lifecycle.mjs');
