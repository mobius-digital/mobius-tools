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

await ok('the wait window: 2x the goal cost per sale on every ad and 3 days, said in plain words', () => {
  assert.equal(V.waitOf({ ads: [{ spend: 80 }, { spend: 90 }], goalCpa: 35, started: '2026-12-01', today: '2026-12-05' }), null);
  assert.match(V.waitOf({ ads: [{ spend: 80 }, { spend: 41 }], goalCpa: 35, started: '2026-12-01', today: '2026-12-05' }), /^Each ad needs \$70 spent \(2x the \$35 goal cost per sale\) and 3 days\. The lowest has \$41\.$/);
  assert.match(V.waitOf({ ads: [{ spend: 80 }, { spend: 41 }], goalCpa: 35, started: '2026-12-04', today: '2026-12-05' }), /The lowest has \$41, after 1 day\./);
  assert.match(V.waitOf({ ads: [{ spend: 500 }], goalCpa: 35, started: '2026-12-04', today: '2026-12-05' }), /needs 3 days .* has run 1 day/);
  assert.equal(V.waitOf({ ads: [{ spend: 5 }], goalCpa: null, started: '2026-11-01', today: '2026-12-05' }), null, 'no goal: only the days are checked');
  assert.match(V.waitOf({ ads: [{ spend: 500, age: 2 }, { spend: 500, age: 1 }], goalCpa: 35 }), /has run 2 days/, 'no start day: the oldest ad');
});

await ok('status: Read beats everything; a read day says Read on, then Ready to read once the wait is over; an email that sent is over', () => {
  const T = '2026-12-10';
  assert.equal(V.statusOf({ named: { read_at: '2026-12-08T10:00:00Z', read_on: '2026-12-20' }, today: T }).id, 'read');
  const soon = V.statusOf({ named: { read_on: '2026-12-14' }, today: T });
  assert.deepEqual([soon.id, soon.words, soon.line], ['running', 'Running', 'Read on Dec 14.']);
  const due = V.statusOf({ named: { read_on: '2026-12-09' }, today: T });
  assert.deepEqual([due.id, due.words], ['ready', 'Ready to read']);
  assert.equal(V.statusOf({ named: { read_on: '2026-12-09' }, today: T, early: 'Each ad needs' }).id, 'running', 'the read day came, but it is too early');
  assert.equal(V.statusOf({ today: T, call: { state: 'winner' } }).id, 'ready');
  assert.equal(V.statusOf({ today: T, call: { state: 'leading' } }).id, 'running');
  assert.equal(V.statusOf({ today: T, call: { state: 'early' }, done: true }).id, 'ready');
  assert.deepEqual(V.statusCounts([{ status: { id: 'ready' } }, { status: { id: 'read' } }, { status: { id: 'ready' } }]), { all: 3, running: 0, ready: 2, read: 1 });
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
