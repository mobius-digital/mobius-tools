// node tests/email-themes.mjs (from profit/v6). 2026-12-10: Email / SMS gets Themes, Health and
// Tests. Here: every label rule, the group math and sentences, the trend, subject lines and timing, the grades, the score
// and its tables, the test calls, the sample world, missing data as a note, the menu, router, Ask, What's new, DESIGN.md
// and the copy rules. The worker's what=campaign_tests read is tested in account-health/worker/test-klaviyo.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
const EM = String.fromCharCode(8212), EN = String.fromCharCode(8211);
await useFixtures();
const L = await import('../pages/email/more/label.js');
const M = await import('../pages/email/more/model.js');
const { sampleGet } = await import('../pages/email/sample.js');
const menu = await import('../menu.js');
const { BUILT } = await import('../router.js');

const lab = (subject, extra = {}) => L.labelSend({ subject, sent: '2026-11-20', ...extra });
const get = (what, act = NL) => sampleGet('/api/klaviyo?act=' + act + '&what=' + what);
const TODAY = '2026-12-10';

await ok('offer rules: one case per rule, the most specific first', () => {
  const cases = [
    ['Free gift with every order this week', 'gift'], ['A free towel with any wedge', 'gift'], ['GWP ends Sunday', 'gift'],
    ['BOGO on every belt', 'bogo'], ['Buy one, get one free', 'bogo'], ['Buy one belt get one half off', 'bogo'], ['Second belt half off', 'bogo'],
    ['The holiday bundle is here', 'bundle'], ['Gift sets are back', 'bundle'], ['3 for $99', 'bundle'],
    ['20% off everything', 'pct'], ['Half off the winter line', 'pct'], ['15 % sitewide', 'pct'],
    ['$10 off your next order', 'usd'], ['Save $25 today', 'usd'],
    ['Free shipping, today only', 'ship'],
    ['Early access starts now', 'early'], ['VIP access: shop before everyone', 'early'],
    ['B1G2 on polos', 'bogo'], ['Buy 1 Get 2 free', 'bogo'],
    ['Save 20% this week', 'pct'], ['20%off sitewide', 'pct'], ['1/2 off hats', 'pct'],
    ['10 dollars off', 'usd'],
    ['Ships free today', 'ship'], ['Free 2-day shipping', 'ship'], ['Free ground shipping on belts', 'ship'], ['Free shipping with every order', 'ship'],
    ['Free hat when you spend $75', 'gift'],
    ['The Mystery Box is back', 'bundle'], ['A combo deal for two', 'bundle'],
    ['Early Black Friday access', 'early'],
  ];
  for (const s of ['Feel free to reply with your questions', 'Free returns with every order', 'A free gift card with every order', 'Drinks are on the house', 'The combo everyone asked about'])
    assert.equal(lab(s).offer.id, 'none', s + ' is no offer');
  for (const [s, id] of cases) assert.equal(lab(s).offer.id, id, s);
  assert.equal(lab('Free gift and 20% off').offer.id, 'gift', 'gift beats percent off');
  assert.equal(lab('Our story').offer.id, 'none');
  assert.equal(lab('Our story').offerFrom, null);
});

await ok('angle rules: one case per rule, a deadline first, Not labeled when nothing matches', () => {
  const cases = [
    ['Ends tonight: 20% off', 'last'], ['Last chance for free shipping', 'last'], ['Hours left', 'last'],
    ['Through Sunday: the pair deal', 'time'], ['A pouch with any order, while they last', 'time'], ['Today only', 'time'],
    ['The holiday gift guide', 'holiday'], ['Black Friday starts now', 'holiday'], ['Christmas gift ideas', 'holiday'], ['Order by Dec 16 to arrive by Christmas', 'time'],
    ['Back in stock: the pink belt', 'restock'], ['The Carver is back', 'restock'],
    ['Introducing the Stryker', 'launch'], ['Just dropped', 'launch'], ['New: the waxed belt', 'launch'], ['New colors for fall', 'launch'], ['Meet the Ridgeline in Slate', 'launch'],
    ['4,812 golfers rated it 4.9', 'proof'], ['Our best sellers', 'proof'], ['Fan favorites', 'proof'], ['Real reviews from real golfers', 'proof'],
    ['Limited-time pricing', 'time'], ['48 hours only', 'time'], ['Sale ends 12/17', 'time'], ['Order by Dec 17', 'time'], ['Only 3 left in black', 'time'],
    ['How to pick a wedge', 'teach'], ['Why we cut to fit', 'teach'],
    ['Spotlight: the gold finish', 'product'], ['Shop the collection', 'product'],
  ];
  for (const [s, id] of cases) assert.equal(lab(s).angle.id, id, s);
  for (const s of ['Is back pain slowing your swing', 'Review your order', 'What is new with you', 'Meet our team'])
    assert.notEqual(lab(s).angle.id === 'restock' || lab(s).angle.id === 'proof' || lab(s).angle.id === 'launch', true, s + ': ' + lab(s).angle.id);
  assert.equal(lab('Hello').angle.id, 'unlabeled');
  assert.equal(lab('Hello').angle.label, 'Not labeled');
});

await ok('the words: tags first, then subject, preview and name; the calendar gives the offer only when the words name none', () => {
  assert.equal(L.labelSend({ subject: 'Hello', tags: ['BOGO'], sent: '2026-11-20' }).offer.id, 'bogo');
  assert.equal(L.labelSend({ subject: 'Hello', tags: [{ name: 'Free shipping' }], sent: '2026-11-20' }).offer.id, 'ship');
  assert.equal(L.labelSend({ subject: 'Hello', preview: 'Take 20% off', sent: '2026-11-20' }).offer.id, 'pct');
  assert.equal(L.labelSend({ subject: 'Hello', name: 'BF | Free gift', sent: '2026-11-20' }).offer.id, 'gift');
  const cal = [{ kind: 'sale', start: '2026-11-18', end: '2026-11-22', name: 'Early Black Friday', offer: 'Buy one get one' }, { kind: 'note', start: '2026-11-01', end: '2026-11-30', name: 'x', offer: '50% off' }];
  const a = L.labelSend({ subject: 'It is on', sent: '2026-11-20' }, cal);
  assert.equal(a.offer.id, 'bogo'); assert.equal(a.offerFrom, 'calendar'); assert.equal(a.sale, 'Early Black Friday');
  const b = L.labelSend({ subject: '20% off', sent: '2026-11-20' }, cal);
  assert.equal(b.offer.id, 'pct'); assert.equal(b.offerFrom, 'words', 'the words win over the calendar');
  assert.equal(L.labelSend({ subject: 'It is on', sent: '2026-11-25' }, cal).offer.id, 'none', 'outside the sale');
  assert.equal(L.calendarOn('2026-11-10', cal), null, 'a note is not a sale');
  assert.equal(L.calendarOn('bad', cal), null);
});

const camps = get('campaigns');
const rows = M.sendRows(camps, 'America/Chicago');
const W30 = { from: '2026-11-10', to: '2026-12-09' };

await ok('sample world: older sends give Klaviyo coverage, mixed offers and angles, texts too, no "Not labeled" pile', () => {
  assert.ok(rows.length >= 30, 'sends: ' + rows.length);
  assert.ok(rows.some(r => r.channel === 'sms'));
  const offers = new Set(rows.map(r => r.offer.id)), angles = new Set(rows.map(r => r.angle.id));
  assert.ok(offers.size >= 5, [...offers].join());
  assert.ok(angles.size >= 5, [...angles].join());
  assert.ok(rows.filter(r => r.angle.id === 'unlabeled').length <= rows.length / 4, 'most sends get an angle');
  assert.ok(rows.filter(r => r.channel === 'email').every(r => r.bounce_rate != null && r.spam_rate != null));
  assert.ok(rows.filter(r => r.channel === 'sms').every(r => r.open_rate == null && r.bounce_rate == null), 'texts have no opens or bounces');
  const T = get('campaign_tests');
  assert.equal(T.tests.length, 4);
  assert.ok(T.tests.every(t => rows.some(r => r.id === t.campaign_id)), 'every test is a real sample send');
  assert.deepEqual(get('campaigns', CK), get('overview', CK), 'Copper Kettle has no Klaviyo: the same not connected answer');
  assert.ok(get('campaigns', CK).error);
});

await ok('a failed results read is "not read", never 0', () => {
  const bad = M.sendRows({ campaigns: [{ id: 'x', name: 'X', send_time: '2026-11-20T15:00:00Z', recipients: 100 }], results_note: 'Results could not be read: 429' });
  assert.equal(bad[0].notRead, true); assert.equal(bad[0].sales, null); assert.equal(bad[0].recipients, null);
  const s = M.sumUp(bad);
  assert.equal(s.campaigns, 1); assert.equal(s.read, 0); assert.equal(s.sales, null); assert.equal(s.spr, null);
  const sms = M.sendRows({ campaigns: [{ id: 'y', channel: 'sms', name: 'Y', send_time: '2026-11-20T15:00:00Z', recipients: 100, conversion_value: 50 }], results_note: 'SMS results could not be read' });
  assert.equal(sms[0].notRead, true);
  assert.deepEqual(M.sendRows({ error: 'Klaviyo is not connected' }), []);
});

await ok('groups: weighted rates, the period before, No offer and Not labeled last, a sentence that names the leader', () => {
  const now = M.inside(rows, W30), before = M.beforeOf(W30);
  assert.deepEqual(before, { from: '2026-10-11', to: '2026-11-09' });
  const was = M.inside(rows, before);
  const G = M.groupsOf(now, 'offer', was);
  assert.ok(G.length >= 3);
  const last = G.findIndex(g => g.key === 'none');
  if (last >= 0) assert.equal(last, G.length - 1, 'No offer sorts last');
  const named = G.filter(g => g.key !== 'none');
  for (let i = 1; i < named.length; i++) assert.ok((named[i - 1].sales || 0) >= (named[i].sales || 0), 'biggest sales first');
  assert.equal(G.reduce((t, g) => t + g.campaigns, 0), now.length, 'every send is in one group');
  assert.ok(G.every(g => g.was), 'compared');
  const s = M.themeSentence(G, 'offer');
  assert.match(s, new RegExp('^' + named[0].label.replace(/[$%]/g, '\\$&') + ' sends sold the most'));
  const two = M.sumUp([{ recipients: 1000, delivered: 1000, open_rate: 0.5, sales: 100, orders: 2 }, { recipients: 3000, delivered: 3000, open_rate: 0.3, sales: 300, orders: 3 }]);
  assert.equal(+two.open.toFixed(4), 0.35, 'weighted by who got it');
  assert.equal(two.spr, 0.1); assert.equal(two.spc, 200); assert.equal(two.order, 5 / 4000);
  assert.equal(M.themeSentence([], 'offer'), null);
  assert.match(M.themeSentence([{ key: 'none', label: 'No offer', sales: 10 }], 'offer'), /No send in these dates named an offer/);
  const A = M.groupsOf(now, 'angle', null);
  assert.ok(A.every(g => g.was === null), 'nothing compared when the period before is outside Klaviyo');
});

await ok('coverage: Klaviyo results from 90 days back, and the period before is only compared inside it', () => {
  const c = M.coverFrom(rows, TODAY);
  assert.ok(c && c <= '2026-09-11', String(c));
  assert.equal(M.beforeOf(null), null);
});

await ok('over time: its own 12 Monday weeks, the 4 biggest groups, a week with no send is a gap', () => {
  const T = M.trendOf(rows, 'offer', 'sales', TODAY);
  assert.equal(T.weeks.length, 12);
  assert.equal(T.weeks[11], '2026-12-07'); assert.equal(T.weeks[0], '2026-09-21');
  assert.ok(T.weeks.every(w => new Date(w + 'T12:00:00Z').getUTCDay() === 1), 'Mondays');
  assert.ok(T.lines.length >= 2 && T.lines.length <= 4);
  assert.ok(T.lines.every(l => l.values.length === 12));
  assert.ok(T.lines.every(l => l.values.every(v => v != null && v >= 0)), 'sales: a week with no send is $0 inside Klaviyo\'s results');
  assert.ok(T.lines.some(l => l.values.some(v => v === 0)));
  const O = M.trendOf(rows, 'angle', 'open', TODAY);
  assert.ok(O.lines.some(l => l.values.some(v => v === null)), 'rates: gaps, not zeros');
  assert.ok(O.lines.every(l => l.values.every(v => v === null || (v > 0 && v < 1))), 'open rate is a fraction');
  const late = M.trendOf(rows.filter(r => r.sent >= '2026-11-20'), 'offer', 'sales', TODAY);
  assert.equal(late.lines[0].values[0], null, 'before the first send with results: no line, not $0');
  assert.equal(M.weekOf('2026-12-13'), '2026-12-07', 'Sunday belongs to the week before');
});

await ok('subject lines and timing: email sends to 500 or more by open rate; days and hours against the average', () => {
  const S = M.subjectRows(rows);
  assert.ok(S.length > 3 && S.length <= 10);
  for (let i = 1; i < S.length; i++) assert.ok(S[i - 1].open >= S[i].open);
  assert.ok(S.every(r => r.recipients >= M.SUBJECT_MIN));
  const D = M.timingOf(rows, 'day');
  assert.ok(D.rows.length >= 3 && D.rows.length <= 7);
  assert.ok(D.rows.every(r => /day$/.test(r.label)));
  assert.equal(D.rows.reduce((t, r) => t + r.campaigns, 0), rows.filter(r => !r.notRead).length);
  assert.ok(D.rows.some(r => r.enough) && D.rows.every(r => r.enough === (r.read >= M.TIMING_MIN)), 'a pill needs ' + M.TIMING_MIN + ' sends');
  assert.equal(M.timingOf(rows, 'day').local, 0, 'local sends still count by day');
  const S2 = M.subjectRows(rows, 40, new Set(['c1']));
  assert.ok(!S2.some(r => r.key === 'c1') && M.subjectRows(rows, 40).some(r => r.key === 'c1'), 'A/B test sends are left out of subject lines');
  const H = M.timingOf(rows, 'hour');
  assert.equal(H.local, 2, 'sends in each person\'s own time zone are left out of the hours');
  assert.equal(H.rows.reduce((t, r) => t + r.campaigns, 0), rows.filter(r => !r.notRead).length - 2);
  assert.ok(H.rows.length >= 2, 'older sends go out at other hours: ' + H.rows.map(r => r.label).join());
  assert.ok(H.rows.every(r => / (AM|PM)$/.test(r.label)));
  assert.ok(H.avg.spr > 0);
});

await ok('grades and lines: every metric graded both ways, the line written under it', () => {
  const [open, click, bounce, unsub, spam] = M.EMAIL_METRICS;
  assert.equal(M.gradeOf(open, 0.41).id, 'excellent'); assert.equal(M.gradeOf(open, 0.35).id, 'good'); assert.equal(M.gradeOf(open, 0.25).id, 'fair'); assert.equal(M.gradeOf(open, 0.1).id, 'poor');
  assert.equal(M.gradeOf(click, 0.025).id, 'excellent'); assert.equal(M.gradeOf(click, 0.015).id, 'good'); assert.equal(M.gradeOf(click, 0.008).id, 'fair'); assert.equal(M.gradeOf(click, 0.005).id, 'poor');
  assert.equal(M.thresholdText(click), 'Excellent 2.5% or more, Good 1.2 to 2.5%, Fair 0.6 to 1.2%, Poor under 0.6%');
  assert.equal(M.gradeOf(bounce, 0.004).id, 'excellent'); assert.equal(M.gradeOf(bounce, 0.015).id, 'fair'); assert.equal(M.gradeOf(bounce, 0.02).id, 'poor');
  assert.equal(M.gradeOf(unsub, 0.003).id, 'good');
  assert.equal(M.gradeOf(spam, 0.0001).id, 'excellent'); assert.equal(M.gradeOf(spam, 0.0012).id, 'poor');
  assert.equal(M.gradeOf(open, null), null);
  assert.equal(M.thresholdText(open), 'Excellent 40% or more, Good 30 to 40%, Fair 20 to 30%, Poor under 20%');
  assert.equal(M.thresholdText(spam), 'Excellent under 0.02%, Good 0.02 to 0.05%, Fair 0.05 to 0.1%, Poor 0.1% or more');
  assert.equal(M.thresholdText(M.SMS_METRICS[1]), 'Excellent under 1%, Good 1 to 2%, Fair 2 to 3%, Poor 3% or more');
});

await ok('small rates: three decimals under 0.1%, and a change under half a grade step is Flat', () => {
  assert.equal(M.pct(0.00012), '0.012%'); assert.equal(M.pct(0.0104), '1.04%'); assert.equal(M.pct(0.41), '41%');
  const spam = M.EMAIL_METRICS.find(m => m.id === 'spam');
  assert.ok(Math.abs(M.stepOf(spam) - 0.00015) < 1e-12);
  assert.ok(Math.abs(M.stepOf(M.EMAIL_METRICS.find(m => m.id === "open")) - 0.05) < 1e-12);
  assert.match(src('pages/email/more/view.js'), /Math\.abs\(\+now - \+before\) < step \? 0/);
  assert.match(src('pages/email/health.js'), /step: stepOf\(/);
});

await ok('score: the average of the grades, a missing count is named and left out, never a 0', () => {
  const S = M.scoreOf({ open: 0.45, click: 0.025, bounce: 0.003, unsub: 0.003, spam: 0.0006 });
  assert.equal(S.score, Math.round((100 + 100 + 100 + 80 + 55) / 5)); assert.equal(S.grade.id, 'excellent');
  const P = M.scoreOf({ open: 0.45, click: 0.025, bounce: null, unsub: 0.003, spam: null });
  assert.deepEqual(P.missing, ['Bounce rate', 'Spam complaint rate']); assert.equal(P.score, Math.round((100 + 100 + 80) / 3));
  assert.equal(M.scoreOf(null).score, null);
  assert.equal(M.bandOf(84).id, 'good'); assert.equal(M.bandOf(50).id, 'fair'); assert.equal(M.bandOf(49).id, 'poor');
  const T = M.scoreOf({ click: 0.06, unsub: 0.025 }, 'sms');
  assert.equal(T.rows.length, 2); assert.equal(T.score, Math.round((80 + 55) / 2));
});

await ok('daily counts: rates from Klaviyo by day, bounces over sent, a count that failed to read is named', () => {
  const daily = get('daily');
  const r = M.ratesFromDays(daily, W30, 'email');
  assert.ok(r.sent > 0);
  for (const k of ['open', 'click', 'bounce', 'unsub', 'spam']) assert.ok(r.rates[k] != null && r.rates[k] >= 0 && r.rates[k] < 1, k);
  const s = M.ratesFromDays(daily, W30, 'sms');
  assert.ok(s.sent > 0 && s.rates.click > 0);
  const failed = { ...daily, results_note: 'Marked Email as Spam: error' };
  assert.equal(M.ratesFromDays(failed, W30).rates.spam, null);
  assert.equal(M.dailyRead(failed).spam, false); assert.equal(M.dailyRead(failed).received, true);
  const gone = { ...daily, metrics_missing: ['bounced'] };
  assert.equal(M.ratesFromDays(gone, W30).rates.bounce, null);
  assert.deepEqual(M.ratesFromDays({ error: 'x' }, W30), { rates: null, sent: null, days: 0 });
  const empty = M.ratesFromDays({ ...daily, days: [] }, W30);
  assert.equal(empty.sent, 0); assert.equal(empty.rates, null, 'nothing sent = no rates, not 0%');
  const weeks = M.scoreWeeks(daily, TODAY);
  assert.equal(weeks.length, 12);
  assert.ok(weeks.filter(w => w.score != null).length >= 2);
});

await ok('problem tables: Fair or Poor only, worst first, small sends left out; flows split by channel', () => {
  const items = [
    { key: 'a', name: 'A', recipients: 5000, open: 0.45, click: 0.03, bounce: 0.003, unsub: 0.001, spam: 0.0001 },
    { key: 'b', name: 'B', recipients: 5000, open: 0.45, click: 0.03, bounce: 0.025, unsub: 0.001, spam: 0.0001 },
    { key: 'c', name: 'C', recipients: 5000, open: 0.25, click: 0.03, bounce: 0.003, unsub: 0.001, spam: 0.0001 },
    { key: 'd', name: 'D', recipients: 100, open: 0.05, click: 0, bounce: 0.2, unsub: 0.1, spam: 0.01 },
  ];
  items.push({ key: 'e', name: 'E', recipients: 5000, open: 0.15, click: 0.03, bounce: 0.003, unsub: 0.001, spam: 0.0001 });
  const P = M.problemRows(items);
  assert.deepEqual(P.map(x => x.key), ['b', 'e'], 'a Fair open rate (c) is not listed; a Poor one (e) is');
  assert.equal(P[0].cells.bounce.grade.id, 'poor');
  assert.deepEqual(P[0].flagged, ['bounce']);
  const unsub = M.problemRows([{ key: 'u', recipients: 5000, open: 0.45, click: 0.03, bounce: 0.003, unsub: 0.005, spam: 0.0001 }]);
  assert.deepEqual(unsub[0].flagged, ['unsub'], 'a Fair unsubscribe rate is listed');
  const smsP = M.problemRows([{ key: 's', recipients: 5000, click: 0.04, unsub: 0.005 }, { key: 't', recipients: 5000, click: 0.02, unsub: 0.005 }], 'sms');
  assert.deepEqual(smsP.map(x => x.key), ['t'], 'a Fair text click rate is not listed');
  const sample = get('flows_report');
  const F = sample.flows.map(f => M.flowRates(f, 'email')).filter(Boolean);
  assert.ok(F.length >= 3);
  assert.ok(M.problemRows(F).length >= 1, 'a sample flow has a high spam rate');
  const mixed = { id: 'm', name: 'Mixed', channels: ['email', 'sms'], spam_rate: 0.01, messages: [
    { channel: 'email', recipients: 1000, delivered: 1000, open_rate: 0.5, click_rate: 0.03, unsubscribe_rate: 0.001, bounce_rate: 0.002 },
    { channel: 'sms', recipients: 1000, delivered: 1000, click_rate: 0.1, unsubscribe_rate: 0.01 }] };
  const e = M.flowRates(mixed, 'email'), t = M.flowRates(mixed, 'sms');
  assert.equal(e.open, 0.5); assert.equal(e.spam, null, 'a mixed flow spam rate is not pinned on its emails');
  assert.equal(t.open, null); assert.equal(t.click, 0.1);
  assert.equal(M.flowRates({ id: 'z', channels: ['sms'] }, 'email'), null);
  assert.equal(M.hasSms(rows, [], null), true);
  assert.equal(M.hasSms([], [], null), false);
});

await ok('tests: versions joined to their sends, a winner or too early with why', () => {
  const T = M.testsOf(get('campaign_tests'), rows);
  assert.equal(T.length, 4);
  for (let i = 1; i < T.length; i++) assert.ok(String(T[i - 1].sent) >= String(T[i].sent), 'newest first');
  const by = id => T.find(t => t.id === id);
  assert.equal(M.callTest(by('c1')).state, 'winner');
  assert.match(M.callTest(by('c1')).why, /won on sales per recipient, \d+% ahead/);
  assert.equal(M.callTest(by('o13')).state, 'winner');
  assert.equal(M.callTest(by('o5')).state, 'leading');
  assert.match(M.callTest(by('o5')).why, /could still be chance/);
  assert.equal(M.callTest(by('c11')).state, 'early');
  assert.match(M.callTest(by('c11')).why, /needs 1,000 recipients/);
  const o13open = M.callTest(by('o13'), 'open');
  assert.equal(o13open.state, 'leading', 'the pair photo wins sales, not opens');
  const few = { variants: [{ key: 'a', name: 'A', recipients: 5000, orders: 3, order: 3 / 5000, spr: 0.2 }, { key: 'b', name: 'B', recipients: 5000, orders: 2, order: 2 / 5000, spr: 0.1 }] };
  assert.equal(M.callTest(few).state, 'leading', 'double the sales on 5 orders is not a winner');
  assert.match(M.callTest(few).why, /30 orders on every version/);
  assert.equal(M.callTest(few, 'click').state, 'early', 'no click rate');
  assert.match(M.callTest(few, 'click').why, /no click rate/);
  /* the two-proportion test: 42% vs 40% on 5,000 each passes (z about 2), on 1,000 each it does not */
  assert.ok(M.zOf(0.42, 5000, 0.40, 5000) > 1.645); assert.ok(M.zOf(0.42, 1000, 0.40, 1000) < 1.645);
  const rate = n => ({ variants: [{ key: 'a', name: 'A', recipients: n, open: 0.42 }, { key: 'b', name: 'B', recipients: n, open: 0.40 }] });
  assert.equal(M.callTest(rate(5000), 'open').state, 'winner'); assert.equal(M.callTest(rate(1000), 'open').state, 'leading');
  const many = { variants: [{ key: 'a', name: 'A', recipients: 5000, orders: 40, order: 0.008, spr: 0.5 }, { key: 'b', name: 'B', recipients: 5000, orders: 38, order: 0.0076, spr: 0.4 }] };
  assert.equal(M.callTest(many).state, 'winner', '30 orders on every version carries sales per recipient');
  assert.match(M.HOW.tests.join(' '), /sends the winner to the rest/);
  assert.deepEqual(M.testsOf({ tests: [{ campaign_id: 'q', variants: [{ id: 'v' }] }] }, rows), [], 'one version is not a test');
});

await ok('tests state: ok, not connected, refused (kept), busy (not kept)', () => {
  assert.equal(M.testsState(get('campaign_tests'), null).state, 'ok');
  assert.equal(M.testsState(null, 'Klaviyo is not connected for this brand').state, 'nokey');
  assert.equal(M.testsState(null, 'HTTP 500').state, 'error');
  assert.equal(M.testsState({ tests: [], tests_error: 'Klaviyo did not return test versions' }).state, 'refused');
  assert.equal(M.testsState({ tests: [], results_note: 'Test results could not be read: 429' }).state, 'busy');
  assert.equal(M.testsState({ tests: [], results_note: 'A/B test results per version, open_rate and click_rate are fractions' }).state, 'ok', 'a note that says rate is not a failure');
  assert.equal(M.testsState({ tests: [], results_note: 'No email campaigns in the last 90 days.' }).state, 'ok');
});

await ok('menu, router, Ask and What\'s new: Themes and tests, then Health after Flows, built, the old look keeps its three', () => {
  /* the tab cuts (Dec 10 2026): Tests lives inside Themes and tests */
  assert.deepEqual(menu.EMAIL_V7.tabs.map(t => t.id), ['overview', 'campaigns', 'flows', 'growth', 'themes', 'health']);
  assert.deepEqual(menu.EMAIL_V7.tabs.slice(4).map(t => t.label), ['Themes and tests', 'Health']);
  for (const k of ['themes', 'health', 'tests']) assert.ok(BUILT.has('email/' + k), k + ' is built');
  for (const k of ['themes', 'health', 'tests']) assert.match(src('pages/ask/model.js'), new RegExp(`'email/${k}': 'email/${k}'`));
  for (const k of ['themes', 'health', 'tests']) assert.match(src('pages/email/' + k + '.js'), new RegExp(`if \\(!isV7\\(\\)\\) \\{ try \\{ location\\.replace\\(String\\(location\\.hash\\)\\.replace\\('/email/${k}', '/email/overview'\\)\\)`), k + ' sends the old look to Overview');
  assert.match(src('whatsnew.js'), /id: 'email-themes'[\s\S]*?link: \{ line: 'email', tab: 'themes' \}/);
  assert.doesNotMatch(src('whatsnew.js').match(/id: 'email-themes'[\s\S]*?link:/)[0], /who: '(team|owner)'/, 'everyone sees it');
  assert.match(fs.readFileSync(path.join(here, '../../DESIGN.md'), 'utf8'), /## 5m\. Email \/ SMS: themes, health and tests/);
});

await ok('words and rules: no dashes, American English, no AI, no team controls, every page has its question, frame and fold', () => {
  const files = ['pages/email/more/label.js', 'pages/email/more/model.js', 'pages/email/more/reads.js', 'pages/email/more/view.js',
    'pages/email/themes.js', 'pages/email/health.js', 'pages/email/tests.js'];
  for (const f of files) {
    const s = src(f);
    assert.ok(!s.includes(EM) && !s.includes(EN), f + ' has a dash');
    assert.doesNotMatch(s, /\b(behaviour|colour|analyse|favourite|favour)\b/i, f + ' is American English');
    const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /Hiro/, f);
    assert.doesNotMatch(code, /Math\.(min|max)\(\.\.\./, f + ' spreads into Math.min or max');
    assert.doesNotMatch(code, /\bfetch\b|innerHTML|\bmethod\s*:/, f + ' is read only');
  }
  assert.doesNotMatch(src('pages/email/more/label.js').replace(/\/\*[\s\S]*?\*\//g, ''), /\bimport\b|\bAI\b|claude|anthropic/i, 'labels are plain rules');
  for (const f of ['pages/email/themes.js', 'pages/email/health.js', 'pages/email/tests.js']) {
    const s = src(f);
    assert.match(s, /howFold\(/, f + ' has How it\'s calculated');
    assert.match(s, /emFrame\(/, f + ' loads with grey shapes and words');
    assert.match(s, /ask\('/, f + ' opens with its question');
    assert.match(s, /attrLine: FLOWS_ATTR/, f + ' says whose sales');
    assert.doesNotMatch(s, /\bsync\b|role ===|isTeam|asClient/i, f + ' has no team only control');
  }
  assert.match(src('pages/email/themes.js'), /controls: \['range'\]/);
  assert.match(src('pages/email/health.js'), /controls: \['range'\]/);
  assert.match(src('pages/email/tests.js'), /controls: \[\]/, 'Tests is Klaviyo\'s last 90 days: no date picker');
  assert.match(src('pages/email/tests.js'), /param\('test_by'\)/, 'Tests keeps its own ?test_by=, apart from Themes ?by=');
  assert.doesNotMatch(src('pages/email/tests.js'), /param\('by'\)/);
  assert.match(src('pages/email/tests.js'), /S\.state === 'busy'[\s\S]*?try again in about a minute/i, 'a busy Klaviyo is said as busy');
  assert.match(src('pages/email/tests.js'), /Flow splits are not read yet/);
  assert.match(src('pages/email/health.js'), /Text clicks can include link previews/);
  assert.match(src('pages/email/health.js'), /if \(!texts\) out\.push\(weeksCard/, 'texts get no score over time');
  assert.match(M.HOW.common[0], /Klaviyo's own credit/);
  assert.match(src('pages/email/more/view.js'), /This brand sends with Attentive/);
  assert.match(src('pages/email/more/view.js'), /No Klaviyo on this brand/);
});

done('email-themes');
