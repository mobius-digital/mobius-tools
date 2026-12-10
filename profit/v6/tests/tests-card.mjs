// node tests/tests-card.mjs (from profit/v6). Hiro game plan step 8 (2026-12-10): one test card used by Email / SMS >
// Tests and Creative > Tests, one verdict engine (pages/testcard/verdict.js), named tests (pages/testcard/named.js, the
// account-health abtests.js route; the sample world keeps them in memory). Read day, wait window, status chips.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
await useFixtures();
const V = await import('../pages/testcard/verdict.js');
const EM = await import('../pages/email/more/model.js');
const CM = await import('../pages/creative/all/model.js');
const N = await import('../pages/testcard/named.js');
const { everythingFor } = await import('../pages/creative/all/reads.js');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const { write, setWriter, WRITES } = await import('../write.js');
const { sampleToday } = await import('../data.js');

const v = (key, o) => ({ key, name: 'Ad ' + key, ...o });

await ok('the engine: a rate winner needs the two-proportion test at about 90%; a close gap is leading, with how many more', () => {
  assert.ok(Math.abs(V.zOf(0.05, 2000, 0.04, 2000) - 1.533) < 0.01);
  assert.equal(V.zOf(0.05, 0, 0.04, 100), 0);
  const ctr = { id: 'ctr', label: 'CTR', base: 'impressions', minBase: 1000, baseWord: 'impressions', unitWord: 'clicks' };
  const R = { src: 'Triple Whale', unit: 'ad' };
  const win = V.callVersions([v('a', { ctr: 0.02, impressions: 20000 }), v('b', { ctr: 0.015, impressions: 20000 })], ctr, R);
  assert.equal(win.state, 'winner'); assert.equal(win.winner, 'a'); assert.match(win.why, /Ad a won on CTR, 33% ahead/);
  const close = V.callVersions([v('a', { ctr: 0.021, impressions: 3000 }), v('b', { ctr: 0.019, impressions: 3000 })], ctr, R);
  assert.equal(close.state, 'leading'); assert.equal(close.leader, 'a'); assert.match(close.why, /could still be chance\. About [\d,]+ more clicks per ad would settle it\./);
  assert.ok(close.more.n > 0);
  const small = V.callVersions([v('a', { ctr: 0.05, impressions: 400 }), v('b', { ctr: 0.01, impressions: 5000 })], ctr, R);
  assert.equal(small.state, 'early'); assert.match(small.why, /Each ad needs 1,000 impressions\. The smallest had 400\./);
  assert.equal(V.callVersions([v('a', { ctr: 0.02, impressions: 5000 })], ctr, R).state, 'early', 'one version is nothing to compare');
  assert.match(V.callVersions([v('a', { ctr: 0.02, impressions: 5000 }), v('b', { impressions: 5000 })], ctr, R).why, /Triple Whale has no CTR for every ad/);
  const level = V.callVersions([v('a', { ctr: 0.02, impressions: 5000 }), v('b', { ctr: 0.02, impressions: 5000 })], ctr, R);
  assert.equal(level.state, 'leading'); assert.match(level.why, /level/);
});

await ok('the engine: money per needs the gate rate to pass or the minimum count; a leader needs 3 sales; cost per sale is lower is better', () => {
  const roas = CM.cxTestMetricOf('roas'), cpa = CM.cxTestMetricOf('cpa');
  const ad = (k, spend, clicks, sales, rev) => ({ key: k, name: 'Ad ' + k, spend, clicks, purchases: sales, revenue: rev, roas: rev / spend, cpa: sales ? spend / sales : Infinity, cvr: sales / clicks });
  const big = [ad('a', 1000, 2000, 60, 4000), ad('b', 1000, 2000, 30, 2000)];
  assert.equal(V.callVersions(big, roas, CM.CX_TEST_RULES).state, 'winner');
  const cheap = V.callVersions(big, cpa, CM.CX_TEST_RULES);
  assert.equal(cheap.state, 'winner'); assert.equal(cheap.winner, 'a'); assert.match(cheap.why, /50% cheaper/);
  const lumpy = [ad('a', 300, 600, 4, 800), ad('b', 300, 600, 3, 300)];
  const l = V.callVersions(lumpy, roas, CM.CX_TEST_RULES);
  assert.equal(l.state, 'leading'); assert.match(l.why, /needs a clear gap in sales per click, or 20 sales on every ad\. About [\d,]+ more sales per ad would settle it\./);
  const tiny = V.callVersions([ad('a', 100, 300, 2, 400), ad('b', 100, 300, 1, 50)], roas, CM.CX_TEST_RULES);
  assert.equal(tiny.state, 'early'); assert.match(tiny.why, /Ad a is best on ROAS but has 2 sales\. A lead needs 3\./);
  const none = V.callVersions([ad('a', 300, 600, 5, 900), ad('b', 300, 600, 0, 0)], cpa, CM.CX_TEST_RULES);
  assert.notEqual(none.state, 'early', 'an ad with spend and no sale loses on cost per sale, the test is still called');
  assert.match(none.why, /the only one with any sales/);
});

await ok('Email tests keep their calls and words through the shared engine', () => {
  const t = vs => ({ variants: vs });
  const e = (k, rec, o) => ({ key: k, name: k, recipients: rec, ...o });
  const few = t([e('A', 5000, { orders: 10, sales: 1000, spr: 0.2, order: 0.002, open: 0.4, click: null }), e('B', 5000, { orders: 5, sales: 500, spr: 0.1, order: 0.001, open: 0.38, click: null })]);
  assert.equal(EM.callTest(few).state, 'leading'); assert.match(EM.callTest(few).why, /30 orders on every version/);
  assert.equal(EM.callTest(few, 'click').state, 'early'); assert.match(EM.callTest(few, 'click').why, /^Klaviyo has no click rate for every version\.$/);
  assert.match(EM.callTest(t([e('A', 900, { open: 0.4 }), e('B', 5000, { open: 0.3 })]), 'open').why, /^Each version needs 1,000 recipients\. The smallest had 900\.$/);
  const won = EM.callTest(t([e('A', 5000, { open: 0.45 }), e('B', 5000, { open: 0.40 })]), 'open');
  assert.equal(won.state, 'winner'); assert.equal(won.why, 'A won on open rate, 13% ahead.');
});

await ok('the wait window: the two ads the call compares each spend 2x the goal cost per sale, and 3 days, said in plain words', () => {
  const T = '2026-12-05';
  assert.equal(V.waitOf({ ads: [{ spend: 80 }, { spend: 90 }], goalCpa: 35, started: '2026-12-01', today: T }), null);
  assert.equal(V.waitOf({ ads: [{ spend: 41 }, { spend: 80 }], goalCpa: 35, started: '2026-12-01', today: T, spendWords: ' in these dates' }),
    'The two ads the call compares each need $70 spent in these dates (2x the $35 goal cost per sale) and 3 days. The lower has $41.');
  assert.match(V.waitOf({ ads: [{ spend: 80 }, { spend: 41 }], goalCpa: 35, started: '2026-12-04', today: T }), /The lower has \$41, after 1 day\.$/);
  assert.match(V.waitOf({ ads: [{ spend: 500 }], goalCpa: 35, started: '2026-12-04', today: T }), /needs 3 days before it is read\. This one has run 1 day\.$/);
  assert.equal(V.waitOf({ ads: [{ spend: 5 }], goalCpa: null, started: '2026-11-01', today: T }), null, 'no goal: only the days are checked');
});

await ok('days: the longer of the oldest ad and the day the team set, never below 0; no age: the first day, else the dates read', () => {
  const T = '2026-12-10';
  assert.equal(V.waitDays({ ads: [{ age: 40 }], started: '2026-12-10', today: T }), 40, 'naming a running test never resets its clock');
  assert.equal(V.waitDays({ ads: [{ age: 1 }], started: '2026-12-01', today: T }), 9);
  assert.equal(V.waitDays({ ads: [{ age: null, firstSpend: '2026-12-08' }], today: T }), 2);
  assert.equal(V.waitDays({ ads: [{ age: null }], from: '2026-12-04', today: T }), 7, 'Google and TikTok: from the first day read');
  assert.equal(V.waitDays({ ads: [], started: '2026-12-11', today: T }), 0, 'a start day after today (another time zone) is 0, never -1');
  assert.equal(V.waitDays({ ads: [{ age: null }], today: T }), null);
  assert.equal(V.waitOf({ ads: [{ spend: 24868, age: 60 }], goalCpa: 35, started: T, today: T }), null, 'a big running set named today is past the wait');
});

await ok('the wait judges the leader and the next, else the two that spent most; with no cost goal a ROAS goal and the test\'s own order sets the line', async () => {
  const { waitAds, waitGoal } = await import('../pages/creative/tests.js');
  const t = { rows: [{ key: 'a', spend: 900 }, { key: 'b', spend: 5 }, { key: 'c', spend: 300 }], sales: 1000, purchases: 10 };
  assert.deepEqual(waitAds(t, { leader: 'b', runner: 'c' }).map(r => r.key), ['b', 'c']);
  assert.deepEqual(waitAds(t, { leader: null }).map(r => r.key), ['a', 'c'], 'a starved ad never holds the test back');
  assert.deepEqual(waitGoal({ goalCpa: 35 }), { cpa: 35, from: 'cpa' });
  assert.deepEqual(waitGoal({ goalRoas: 2.5, t }), { cpa: 40, from: 'roas' });
  assert.deepEqual(waitGoal({ goalRoas: 2.5, t: { purchases: 0 } }), { cpa: null, from: null });
});

await ok('a winner on money per needs a 10% lead; how many more only when the leader\'s gate rate is ahead; one more is singular', () => {
  const roas = CM.cxTestMetricOf('roas');
  const ad = (k, spend, clicks, sales, rev) => ({ key: k, name: 'Ad ' + k, spend, clicks, purchases: sales, revenue: rev, roas: rev / spend, cpa: sales ? spend / sales : Infinity, cvr: sales / clicks });
  const tie = V.callVersions([ad('a', 1000, 2000, 40, 2050), ad('b', 1000, 2000, 40, 2000)], roas, CM.CX_TEST_RULES);
  assert.equal(tie.state, 'leading', '2.5% ahead with 40 sales each is not a winner'); assert.match(tie.why, /a lead of 10% or more/);
  const lower = V.callVersions([ad('a', 1000, 2000, 5, 900), ad('b', 1000, 2000, 8, 500)], roas, CM.CX_TEST_RULES);
  assert.equal(lower.state, 'leading'); assert.equal(lower.more, null, 'its sales per click is behind: more of the same never settles it');
  assert.doesNotMatch(lower.why, /more sales per ad/);
  const em = EM.callTest({ variants: [{ key: 'A', name: 'A', recipients: 100000, orders: 300, sales: 30000, spr: 0.3, order: 0.003 }, { key: 'B', name: 'B', recipients: 100000, orders: 292, sales: 29000, spr: 0.29, order: 0.00292 }] });
  assert.equal(em.state, 'leading', 'email: 3% ahead with 300 orders is not a winner either');
  const near = V.moreNeeded(0.30, 1000, 0.25, 1000);
  assert.ok(near == null || near >= 1);
  const one = V.callVersions([{ key: 'a', name: 'A', ctr: 0.0101, impressions: 2e6 }, { key: 'b', name: 'B', ctr: 0.0099, impressions: 2e6 }], CM.cxTestMetricOf('ctr'), CM.CX_TEST_RULES);
  if (one.more && one.more.n === 1) assert.match(one.why, /About 1 more click per/);
});

await ok('status: Read beats everything; a read day says Read on, then Ready to read once the wait is over; a sent email is Over unless named', () => {
  const T = '2026-12-10';
  assert.equal(V.statusOf({ named: { read_at: '2026-12-08T10:00:00Z', read_on: '2026-12-20' }, today: T }).id, 'read');
  const soon = V.statusOf({ named: { read_on: '2026-12-14' }, today: T });
  assert.deepEqual([soon.id, soon.words, soon.line], ['running', 'Running', 'Read on Dec 14.']);
  const due = V.statusOf({ named: { read_on: '2026-12-09' }, today: T });
  assert.deepEqual([due.id, due.words], ['ready', 'Ready to read']);
  assert.equal(V.statusOf({ named: { read_on: '2026-12-09' }, today: T, early: 'Each ad needs' }).id, 'running', 'the read day came, but it is too early');
  assert.equal(V.statusOf({ named: { read_on: '2026-12-09' } }).id, 'running', 'no today: never Ready');
  assert.equal(V.statusOf({ call: { state: 'winner' } }).id, 'running', 'no today: never Ready');
  assert.equal(V.statusOf({ today: T, call: { state: 'winner' } }).id, 'ready');
  assert.equal(V.statusOf({ today: T, call: { state: 'leading' } }).id, 'running');
  assert.deepEqual([V.statusOf({ today: T, done: true }).id, V.statusOf({ today: T, done: true }).words], ['over', 'Over'], 'an unnamed sent email is quietly over');
  assert.equal(V.statusOf({ named: { question: 'q' }, today: T, done: true }).id, 'ready', 'a named one asks for a read');
  assert.equal(V.statusOf({ named: { read_on: '2026-12-01' }, today: T, done: true, early: 'Each version needs 1,000 recipients.' }).id, 'over', 'never Ready beside Too early to call');
  assert.deepEqual(V.statusCounts([{ status: { id: 'ready' } }, { status: { id: 'read' } }, { status: { id: 'ready' } }, { status: { id: 'over' } }]), { all: 4, running: 0, ready: 2, over: 1, read: 1 });
});

await ok('named tests in the sample world: one Ready to read, one Read with its takeaway, one Running, all on real Northlake ads', async () => {
  N.resetSampleNamed();
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const d = await everythingFor({ brand: b, win, attribution: null });
  const named = (await N.loadNamed(NL)).tests;
  const { testsWithCalls } = await import('../pages/creative/tests.js');
  const today = sampleToday();
  const all = testsWithCalls({ rows: d.rows, tiktokRows: d.tiktokRows, named, by: 'roas', goalCpa: b.target_cpa, today });
  const at = k => all.find(x => x.t.key === k);
  assert.ok(at('meta:as_nl_test'), 'the Test | Hook set'); assert.ok(at('meta:as_nl_cr'), 'a set named in the app, not by its name');
  assert.equal(at('meta:as_nl_cr').t.level, 'ad set');
  assert.equal(at('meta:as_nl_test').status.id, 'ready', at('meta:as_nl_test').early || '');
  assert.equal(at('meta:as_nl_cr').status.id, 'running'); assert.match(at('meta:as_nl_cr').status.line, /^Read on /);
  const g = at('google:Search | Wedges|Test | Price vs spin headlines');
  assert.equal(g.status.id, 'read'); assert.match(g.rec.takeaway, /Price first won/);
  assert.ok(N.sampleList('brand_summit_sticks').length === 0, 'other brands have none');
});

await ok('naming, marking read and stopping in the sample world change the in-memory store only, through the write door', async () => {
  N.resetSampleNamed();
  const sent = [];
  setWriter((name, body) => { sent.push(name); return { ok: true, sample: true }; });
  try {
    const r = await N.saveNamed({ act: NL, test_key: 'meta:as_nl_pb', platform: 'meta', level: 'ad set', object_name: 'Past buyers', question: 'Does a gift angle bring back past buyers?', read_on: '2026-12-24' });
    assert.equal(r.test.question, 'Does a gift angle bring back past buyers?');
    assert.ok(N.sampleList(NL).some(t => t.test_key === 'meta:as_nl_pb'));
    await N.markRead({ act: NL, id: r.test.id, takeaway: 'Gift angle won.' });
    assert.equal(N.sampleList(NL).find(t => t.id === r.test.id).takeaway, 'Gift angle won.');
    await N.markRead({ act: NL, id: r.test.id, unread: true });
    assert.equal(N.sampleList(NL).find(t => t.id === r.test.id).read_at, null);
    await N.removeNamed({ act: NL, id: r.test.id });
    assert.ok(!N.sampleList(NL).some(t => t.id === r.test.id));
    assert.deepEqual(sent, ['tests.save', 'tests.read', 'tests.read', 'tests.remove']);
  } finally { setWriter(null); }
  /* the three doors: worker, verb, route (readonly.mjs owns the method keys) */
  assert.deepEqual(['tests.save', 'tests.read', 'tests.remove'].map(n => Object.values(WRITES[n]).join(' ')),
    ['ah POST /api/abtests', 'ah POST /api/abtests/read', 'ah DELETE /api/abtests']);
});

await ok('test targets: every Meta ad set and campaign and Google ad group, biggest spend first, keys the same as findTests', async () => {
  const b = session().brands.find(x => x.id === NL);
  const d = await everythingFor({ brand: b, win: windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW), attribution: null });
  const t = CM.testTargets(d.rows, d.tiktokRows);
  assert.ok(t.some(x => x.key === 'meta:as_nl_test' && x.level === 'ad set'));
  assert.ok(t.some(x => x.level === 'campaign' && x.platform === 'meta'));
  assert.ok(t.some(x => x.key === 'google:Search | Wedges|Test | Price vs spin headlines' && x.level === 'ad group'));
  for (let i = 1; i < t.length; i++) assert.ok(t[i - 1].spend >= t[i].spend);
  const keys = new Set(CM.findTests(d.rows, d.tiktokRows).map(x => x.key));
  assert.ok(keys.has('meta:as_nl_test'));
  assert.equal(CM.findTests(d.rows, d.tiktokRows, { keys: new Set(['meta:as_nl_cr']) }).filter(x => x.key === 'meta:as_nl_cr').length, 1, 'a named set becomes a test');
});

await ok('test keys use the platform ids when the read has them, so a renamed set or campaign keeps its test', () => {
  assert.equal(CM.metaCampKey({ campaign: 'BFCM 2026', campaignId: '120' }), 'meta:c120');
  assert.equal(CM.metaCampKey({ campaign: 'BFCM 2026' }), 'meta:BFCM 2026');
  assert.equal(CM.googleSetKey({ campaign: 'Search', set: 'Wedges', setId: '77' }), 'google:g77');
  assert.equal(CM.googleCampKey({ campaign: 'Search', campaignId: '9' }), 'google:c9');
  const rows = [{ platform: 'meta', key: 'meta:1', setId: 's1', set: 'Test | A', campaign: 'Evergreen', campaignId: '5', spend: 10 }];
  assert.equal(CM.findTests(rows, [])[0].key, 'meta:s1');
  assert.equal(CM.findTests([{ ...rows[0], set: 'Broad', campaign: 'Test | New' }], [])[0].key, 'meta:c5', 'found by name uses the same key');
});

await ok('the pages: one card for both, team controls only for the team, plain words, no dashes, no spread into Math.min or max', () => {
  const files = ['pages/testcard/card.js', 'pages/testcard/verdict.js', 'pages/testcard/named.js', 'pages/creative/tests.js', 'pages/email/tests.js'];
  for (const f of files) {
    const s = src(f);
    assert.ok(!s.includes(String.fromCharCode(8212)) && !s.includes(String.fromCharCode(8211)), f + ' has a dash');
    const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /Hiro/, f);
    assert.doesNotMatch(code, /Math\.(min|max)\(\.\.\./, f);
    assert.doesNotMatch(code, /\bfetch\(|innerHTML/, f);
    assert.doesNotMatch(s, /\b(behaviour|colour|analyse|favourite)\b/i, f);
  }
  for (const f of ['pages/creative/tests.js', 'pages/email/tests.js']) {
    const s = src(f);
    assert.match(s, /testCard\(/, f + ' uses the shared card'); assert.match(s, /winnerBy\(/, f); assert.match(s, /statusChips\(/, f);
    assert.match(s, /const team = can\(session\(\)\)/, f + ' gates the team controls with can()');
    assert.match(s, /Landing page tests come later/, f);
    assert.match(s, /howFold\(/, f);
  }
  assert.match(src('pages/testcard/card.js'), /ic\('trophy'\)/);
});

done('tests-card');
