// node tests/email.mjs (from profit/v6). Email and SMS: Klaviyo's credit read two ways (through Triple Whale, from
// Klaviyo) is never added and the timing difference shows only when it means something; share is cur.email over
// cur.revenue; the flows and campaigns split falls back to Klaviyo and says so; send times are UTC and are dated in
// Klaviyo's zone; a failed Klaviyo results read is never zeros; coverage is said; the flows table ignores the dates;
// no Klaviyo key is "not connected" and a Klaviyo failure keeps the Triple Whale blocks; the menu line sits after
// Store with three tabs for every role; the folder is read only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';
import { session } from '../session.js';
import { windowFor, addDays } from '../window.js';
import { menuFor, lineOf, canOpen } from '../menu.js';
import { twoCount, shareOf, splitOf, klSums, overviewModel, campaignsModel, flowsModel, isNoKey, listOf, salesByDay, localOf, HOW_COUNTED, TW_TIP, DIFF_WHY } from '../pages/email/model.js';
import { PATHS, hubFor, klaviyoFor } from '../pages/email/reads.js';
import { readOverview, compareFor } from '../pages/email/overview.js';
import { readCampaigns } from '../pages/email/campaigns.js';
import { readFlows, LAST_90 } from '../pages/email/flows.js';
import overviewPage from '../pages/email/overview.js';
import campaignsPage from '../pages/email/campaigns.js';
import flowsPage from '../pages/email/flows.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'email');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
await useFixtures();
const brand = id => session().brands.find(b => b.id === id);
const ctxOf = (id, compare = 'previous', preset = '7d') => ({ brand: brand(id), win: windowFor(brand(id), { preset, compare }), compare });
const mark = () => PATHS.length;
const since = n => PATHS.slice(n);
const W = (from, to, partial = false) => ({ from, to, partial });

await ok('the two reads: through Triple Whale leads, from Klaviyo second, a difference between them; never one summed figure', () => {
  const t = twoCount(1000, 920, { win: W('2026-11-01', '2026-11-07') });
  assert.deepEqual(t, { lead: 1000, second: 920, diff: 80, diffShare: 0.08, why: null });
  assert.ok(!Object.values(t).includes(1920), 'no field adds the two');
  assert.equal(twoCount(null, 500).why, 'not-read');
  assert.equal(twoCount(500, null).diff, null);
});
await ok('the timing difference hides on a window with today in it, under the small line, and outside coverage', () => {
  assert.equal(twoCount(1000, 900, { win: W('2026-11-01', '2026-11-07', true) }).why, 'today');
  assert.equal(twoCount(1000, 990, { win: W('2026-11-01', '2026-11-07') }).why, 'small', '$10 is under $50');
  assert.equal(twoCount(100000, 99000, { win: W('2026-11-01', '2026-11-07') }).why, 'small', '1% is under 2%');
  assert.equal(twoCount(1000, 900, { win: W('2026-11-01', '2026-11-07'), covered: false }).why, 'coverage');
  for (const k of ['not-read', 'coverage', 'today', 'small']) assert.ok(DIFF_WHY[k]);
});
await ok('the overview and campaign models carry the two reads apart, with no total of both', async () => {
  const d = await readOverview(ctxOf(NL));
  const s = d.model.sales;
  assert.ok(s.lead > 0 && s.second > 0 && s.lead !== s.second);
  assert.ok(!JSON.stringify(d.model).includes(String(Math.round((s.lead + s.second) * 100) / 100)), 'lead plus second appears nowhere');
  const c = (await readCampaigns(ctxOf(NL, 'none', '30d'))).model.totals;
  assert.ok(c.lead > 0 && c.second > 0);
});
await ok('labels: both numbers are Klaviyo credit; the lead is read through Triple Whale, never the pixel', () => {
  assert.match(HOW_COUNTED.lead, /^Read through Triple Whale: Klaviyo's placed order credit/);
  assert.match(HOW_COUNTED.lead, /not Triple Whale's pixel/);
  assert.match(HOW_COUNTED.second, /^Read from Klaviyo/);
  assert.match(HOW_COUNTED.never, /never added/);
  assert.match(TW_TIP, /not Triple Whale's pixel/);
  const all = ['overview.js', 'campaigns.js', 'flows.js', 'sheet.js', 'model.js'].map(src).join('\n');
  assert.ok(!/Two counts, never added|Triple Whale carries|\bGap\b/.test(all), 'no wording that reads as two sources');
  assert.match(src('overview.js'), /Klaviyo's credit, read through Triple Whale/);
  assert.match(src('overview.js'), /Timing difference/);
  assert.match(src('sheet.js'), /srcIcon\('triple_whale', \{ size: 12, tip: TW_TIP \}\)/, 'the logo tooltip does not say pixel');
});
await ok('share of store sales = cur.email / cur.revenue, labeled all Shopify sales without tax; a missing store read says so', () => {
  assert.equal(shareOf({ email: 250, revenue: 1000 }), 0.25);
  assert.equal(shareOf({ email: 250, revenue: null }), null);
  assert.equal(shareOf({ email: 250, revenue: 0 }), null);
  const win = W('2026-11-01', '2026-11-07');
  const m = overviewModel({ hub: { cur: { email: 100, revenue: 0 }, series: [] }, cmp: null, daily: { error: 'x' }, ov: { error: 'x' }, win });
  assert.equal(m.share.value, null); assert.equal(m.share.state, 'store-not-read');
  assert.equal(overviewModel({ hub: { error: 'down' }, cmp: null, daily: null, ov: null, win }).share.state, 'tw-not-read');
  assert.equal(overviewModel({ hub: { cur: { email: null, revenue: 900 } }, cmp: null, daily: null, ov: null, win }).share.state, 'email-not-read');
  const o = src('overview.js');
  assert.match(o, /all Shopify sales \(not tax\)/); assert.match(o, /'store-not-read': 'Store sales not read/);
  assert.match(HOW_COUNTED.share, /tax and shipping/);
});
await ok('flows against campaigns: the Triple Whale read first; empty, Klaviyo daily, and the note says so', () => {
  const win = W('2026-11-01', '2026-11-02');
  const kl = klSums({ from: '2026-06-01', days: [{ date: '2026-11-01', rev_campaign: 300, rev_flow: 100 }, { date: '2026-11-02', rev_flow: 100 }, { date: '2026-11-03', rev_campaign: 999, rev_flow: 999 }] }, win);
  assert.deepEqual([kl.campaigns, kl.flows], [300, 200], 'only days in the window');
  assert.equal(splitOf({ campaigns: 70, flows: 30 }, kl).by, 'tw');
  const fb = splitOf({ campaigns: 0, flows: 0 }, kl);
  assert.equal(fb.by, 'klaviyo'); assert.deepEqual([fb.campaigns, fb.flows], [300, 200]);
  assert.match(fb.note, /Triple Whale has no split/);
  assert.equal(splitOf({ campaigns: null, flows: null }, null), null);
});
await ok('send times: Klaviyo answers in UTC; dates and times are the account zone, and the window uses that date', () => {
  assert.deepEqual(localOf('2026-11-10T03:00:00+00:00', 'America/Chicago'), { date: '2026-11-09', local: '2026-11-09T21:00' });
  assert.deepEqual(localOf('2026-11-29T23:00:00+00:00', 'America/Los_Angeles'), { date: '2026-11-29', local: '2026-11-29T15:00' });
  assert.deepEqual(localOf('2026-11-29T17:00:00', 'America/Chicago'), { date: '2026-11-29', local: '2026-11-29T17:00' }, 'no zone: already local');
  const camps = { timezone: 'America/Chicago', campaigns: [
    { id: 'late', name: 'Late night', send_time: '2026-11-10T03:00:00+00:00', sent: '2026-11-10', conversion_value: 40 },
    { id: 'in', name: 'In', send_time: '2026-11-10T18:00:00+00:00', sent: '2026-11-10', conversion_value: 60 }],
    upcoming: [{ id: 'u', name: 'Next', status: 'Scheduled', send_at: '2026-12-02T23:00:00+00:00' }] };
  const m = campaignsModel({ camps, hub: null, win: W('2026-11-10', '2026-11-12') });
  assert.deepEqual(m.sent.map(r => r.id), ['in'], 'a 9pm Nov 9 Central send is not in a window that starts Nov 10');
  assert.equal(m.sent[0].send_local, '2026-11-10T12:00');
  assert.equal(m.upcoming[0].send_local, '2026-12-02T17:00');
  assert.match(src('sample.js'), /\+00:00/, 'the sample answers in UTC too');
});
await ok('a Klaviyo results read that failed (HTTP 200 with results_note) is dashes and a reason, never zeros', () => {
  const win = W('2026-11-01', '2026-11-30');
  const camps = { campaigns: [{ id: 'a', name: 'A', channel: 'email', send_time: '2026-11-05T18:00:00+00:00' }, { id: 'b', name: 'B', channel: 'sms', send_time: '2026-11-06T18:00:00+00:00', conversion_value: 0, recipients: 0 }],
    results_note: 'Results could not be read: 429 Too many requests' };
  const c = campaignsModel({ camps, hub: { cur: { campaigns: 500 } }, win });
  assert.ok(c.sent.every(r => r.notRead && r.sales === null && r.recipients === null));
  assert.equal(c.totals.second, null); assert.equal(c.totals.diff, null); assert.equal(c.totals.orders, null);
  assert.match(c.reason, /did not return results/);
  const sms = campaignsModel({ camps: { ...camps, results_note: 'conversion_value is revenue. SMS results could not be read: 500' }, hub: null, win });
  assert.equal(sms.sent.find(r => r.id === 'b').notRead, true); assert.ok(!sms.sent.find(r => r.id === 'a').notRead);
  assert.match(sms.reason, /text sends/);
  assert.equal(campaignsModel({ camps: { ...camps, results_note: 'open_rate is a fraction; conversion_value is revenue attributed by Klaviyo.' }, hub: null, win }).reason, null, 'a healthy note says nothing');
  const f = flowsModel({ flows: [{ id: 'w', name: 'Welcome', status: 'live', recipients: 0, revenue: 0, conversions: 0 }], results_note: 'Flow results could not be read: 502' });
  assert.equal(f.failed, true); assert.equal(f.rows[0].sales, null); assert.equal(f.rows[0].recipients, null);
  assert.equal(f.core[0].flow.notRead, true); assert.match(f.reason, /did not return flow results/);
  assert.equal(flowsModel({ flows: [], results_note: 'Klaviyo placed-order attribution, last 90 days. Rates are fractions.' }).reason, null);
  const kl = klSums({ from: '2026-06-01', days: [{ date: '2026-11-02', gained: 5 }], results_note: 'Some lines could not be read: Placed Order: 500' }, win);
  assert.equal(kl.salesRead, false); assert.equal(kl.sales, null); assert.equal(kl.email, null); assert.equal(kl.joined, 5);
  const om = overviewModel({ hub: { cur: { email: 800, revenue: 4000 } }, cmp: null, daily: { from: '2026-06-01', days: [], results_note: 'Some lines could not be read: Placed Order: 500' }, ov: null, win });
  assert.equal(om.sales.second, null); assert.equal(om.sales.why, 'not-read'); assert.match(om.klaviyo.reason, /did not return its sales/);
  assert.ok(!/Klaviyo says/.test(src('flows.js')), 'no raw note on a healthy read');
});
await ok('Klaviyo coverage: a window before the daily read or the campaign results says "covers from" and prints no difference', () => {
  const kl = klSums({ from: '2026-06-04', days: [{ date: '2026-06-04', rev_email: 10 }] }, W('2026-05-01', '2026-06-30'));
  assert.equal(kl.covered, false); assert.equal(kl.coverFrom, '2026-06-04');
  const om = overviewModel({ hub: { cur: { email: 5000, revenue: 9000 } }, cmp: null, daily: { from: '2026-06-04', days: [{ date: '2026-06-10', rev_email: 4000 }] }, ov: null, win: W('2026-05-01', '2026-06-30') });
  assert.equal(om.sales.diff, null); assert.equal(om.sales.why, 'coverage'); assert.equal(om.klaviyo.coverFrom, '2026-06-04');
  const camps = { campaigns: [{ id: 'a', name: 'A', send_time: '2026-11-20T18:00:00+00:00', conversion_value: 100 }] };
  const c = campaignsModel({ camps, hub: { cur: { campaigns: 900 } }, win: W('2026-07-01', '2026-11-30'), today: '2026-12-01' });
  assert.equal(c.coverFrom, addDays('2026-12-01', -90)); assert.equal(c.coverWhy, 'days'); assert.equal(c.covered, false); assert.equal(c.totals.diff, null); assert.equal(c.totals.why, 'coverage');
  const full = { campaigns: Array.from({ length: 60 }, (_, i) => ({ id: 'c' + i, name: 'C', send_time: addDays('2026-11-30', -i) + 'T18:00:00+00:00', conversion_value: 1 })) };
  const capped = campaignsModel({ camps: full, hub: null, win: W('2026-11-01', '2026-11-30'), today: '2026-12-01' });
  assert.equal(capped.coverFrom, addDays('2026-11-30', -59), '60 sends: the oldest listed send'); assert.equal(capped.coverWhy, 'cap');
  assert.match(src('overview.js'), /Klaviyo covers from/);
  assert.match(src('campaigns.js'), /'Results before ' \+ day/); assert.match(src('campaigns.js'), /'Sends before ' \+ day/);
});
await ok('Last 90 days on Campaigns is fully covered: the preset starts on the first day Klaviyo keeps results', () => {
  const win = windowFor(brand(NL), { preset: '90d' }), today = addDays(win.to, 1);
  const camps = { campaigns: [{ id: 'a', name: 'A', send_time: addDays(today, -5) + 'T18:00:00+00:00', conversion_value: 100 }] };
  assert.equal(win.from, addDays(today, -90));
  const c = campaignsModel({ camps, hub: { cur: { campaigns: 120 } }, win, today });
  assert.equal(c.covered, true, 'coverFrom ' + c.coverFrom + ' vs window ' + win.from); assert.notEqual(c.totals.why, 'coverage');
  assert.equal(campaignsModel({ camps, hub: null, win: W(addDays(today, -90), addDays(today, -1)), today }).covered, true);
  assert.equal(campaignsModel({ camps, hub: null, win: W(addDays(today, -91), addDays(today, -1)), today }).covered, false);
});
await ok('a count line named in a failed results_note is null, never 0; a failed note naming no known line nulls every count', () => {
  const win = W('2026-11-01', '2026-11-30');
  const days = [{ date: '2026-11-02', gained: 5, lost: 2, received: 900, clicked: 40, rev_email: 100 }];
  const one = klSums({ from: '2026-06-01', days, results_note: 'Some lines could not be read: Clicked Email: 429 Too many requests' }, win);
  assert.equal(one.clicked, null); assert.equal(one.received, 900); assert.equal(one.joined, 5); assert.equal(one.salesRead, true);
  const sms = klSums({ from: '2026-06-01', days, results_note: 'Some lines could not be read: Received SMS: 500' }, win);
  assert.equal(sms.sms_received, null); assert.equal(sms.sms_clicked, 0, 'a line that read fine with no days is 0');
  const subs = klSums({ from: '2026-06-01', days, results_note: 'Some lines could not be read: Subscribed to List: 502; Unsubscribed: 502' }, win);
  assert.equal(subs.joined, null); assert.equal(subs.left, null); assert.equal(subs.received, 900);
  const unknown = klSums({ from: '2026-06-01', days, results_note: 'Some lines could not be read: Something new: 500' }, win);
  for (const k of ['received', 'clicked', 'sms_received', 'sms_clicked', 'joined', 'left', 'sms_joined', 'sms_left']) assert.equal(unknown[k], null, k);
  const healthy = klSums({ from: '2026-06-01', days, results_note: 'Rates are fractions.' }, win);
  assert.equal(healthy.clicked, 40); assert.equal(healthy.sms_received, 0);
});
await ok('Today: no compare read and no chip or ghost (the compare would be all of yesterday)', async () => {
  const today = windowFor(brand(NL), { preset: 'today', compare: 'previous' });
  assert.deepEqual(compareFor(today, 'previous'), { cw: null, dropped: true });
  assert.ok(compareFor(windowFor(brand(NL), { preset: '7d' }), 'previous').cw);
  const n = mark();
  const d = await readOverview({ brand: brand(NL), win: today, compare: 'previous' });
  assert.equal(since(n).filter(x => x.includes('/api/hub/email')).length, 1);
  assert.equal(d.model.sales.prev, null); assert.ok(d.model.days.every(r => r.ghost === null));
  assert.equal(d.model.sales.diff, null, 'no difference with today in the dates');
});
await ok('the list: "Biggest list", no list name, the net line is email subscribers for the whole account', () => {
  assert.deepEqual(listOf({ biggest_lists: [{ name: 'Newsletter', profiles: 2000 }] }, { joined: 50, left: 20 }), { size: 2000, joined: 50, left: 20, net: 30 });
  const o = src('overview.js');
  assert.match(o, /label: 'Biggest list'/); assert.match(o, /email subscribers, whole account/); assert.ok(!/L\.name/.test(o));
});
await ok('asOf is the worker cached_at when Klaviyo was read from its keep', async () => {
  assert.ok((await klaviyoFor(brand(NL), 'overview')).asOf);
  assert.match(src('reads.js'), /r\.data\.cached_at \? Date\.parse\(r\.data\.cached_at\)/);
});
await ok('controls: Overview range and compare, Campaigns range only, Flows none; all keep ownModel', () => {
  assert.deepEqual(overviewPage.controls, ['range', 'compare']);
  assert.deepEqual(campaignsPage.controls, ['range']);
  assert.deepEqual(flowsPage.controls, []);
  for (const f of ['overview.js', 'campaigns.js', 'flows.js']) assert.match(src(f), /setHead\(\{ ownModel: true \}\)/);
});
await ok('the flows table reads flows_report with no dates, and the header says it is the last 90 days', async () => {
  const n = mark();
  const a = await readFlows(ctxOf(NL, 'none', '7d'));
  const b = await readFlows(ctxOf(NL, 'none', 'last-month'));
  const p = since(n);
  assert.ok(p.length >= 1 && p.every(x => /what=flows_report/.test(x) && !/from=|to=/.test(x)), p.join('\n'));
  assert.deepEqual(a.model.rows, b.model.rows);
  assert.equal(LAST_90, "Flows are read on Klaviyo's last 90 days");
});
await ok('the Welcome slot: trigger and name first, then name, then trigger only; a giveaway that outsells it never takes it', () => {
  const flows = [
    { id: 'g', name: 'Giveaway entrants', status: 'live', trigger: 'Added to List', revenue: 9000 },
    { id: 'w', name: 'Welcome series', status: 'live', trigger: 'Added to List', revenue: 1200 },
  ];
  const w = flowsModel({ flows }).core.find(c => c.id === 'welcome');
  assert.equal(w.flow.id, 'w'); assert.equal(w.how, 'both');
  const byName = flowsModel({ flows: [flows[0], { id: 'w2', name: 'Welcome', status: 'live', trigger: 'Metric', revenue: 10 }] }).core[0];
  assert.equal(byName.flow.id, 'w2'); assert.equal(byName.how, 'name');
  const only = flowsModel({ flows: [flows[0]] }).core[0];
  assert.equal(only.flow.id, 'g'); assert.equal(only.how, 'trigger');
  assert.match(src('flows.js'), /Matched by trigger only/);
  assert.ok(flowsModel({ flows: [{ id: 'x', name: 'Back in stock', status: 'live', trigger: 'Metric' }] }).core.every(c => !c.flow));
});
await ok('no Klaviyo key: "not connected"; a Klaviyo error never hides the Triple Whale tiles', async () => {
  const k = await klaviyoFor(brand(CK), 'daily');
  assert.ok(k.error && isNoKey(k.error));
  assert.equal((await readOverview(ctxOf(CK))).model.klaviyo.noKey, true);
  const hub = { cur: { email: 5000, campaigns: 3000, flows: 2000, revenue: 20000 }, series: [{ date: '2026-11-01', campaigns: 3000, flows: 2000, email: 5000 }] };
  const bad = overviewModel({ hub, cmp: null, daily: { error: 'Klaviyo did not answer: 502' }, ov: { error: 'Klaviyo did not answer: 502' }, win: W('2026-11-01', '2026-11-01') });
  assert.equal(bad.klaviyo.ok, false); assert.equal(bad.klaviyo.noKey, false);
  assert.equal(bad.sales.lead, 5000); assert.equal(bad.share.value, 0.25); assert.equal(bad.split.by, 'tw'); assert.equal(bad.days.length, 1);
  const c = campaignsModel({ camps: { error: 'Klaviyo is not connected for this brand.' }, hub, win: W('2026-11-01', '2026-11-01') });
  assert.equal(c.noKey, true); assert.deepEqual(c.sent, []);
});
await ok('reads: Triple Whale with from, to and cmp=none; a compare window is its own read; none reads no compare', async () => {
  let n = mark();
  const ctx = ctxOf(NL, 'previous');
  await readOverview(ctx);
  const p = since(n), hubs = p.filter(x => x.startsWith('profit /api/hub/email'));
  assert.equal(hubs.length, 2);
  assert.ok(hubs[0].includes(`from=${ctx.win.from}&to=${ctx.win.to}&cmp=none`), hubs[0]);
  assert.ok(p.includes(`ah /api/klaviyo?act=${NL}&what=daily`) && p.includes(`ah /api/klaviyo?act=${NL}&what=overview`));
  n = mark();
  await readOverview(ctxOf(NL, 'none'));
  assert.equal(since(n).filter(x => x.includes('/api/hub/email')).length, 1);
  const h = await hubFor(brand(NL), ctx.win);
  assert.ok(h.data && h.data.series.length === ctx.win.days);
});
await ok('sales by day keeps the compare day beside each day', () => {
  const rows = salesByDay({ series: [{ date: '2026-11-08', campaigns: 10, flows: 5, email: 15 }] }, { series: [{ date: '2026-11-01', campaigns: 4, flows: 4, email: 8 }] });
  assert.deepEqual(rows[0], { date: '2026-11-08', campaigns: 10, flows: 5, email: 15, total: 15, ghost: 8, ghostDate: '2026-11-01' });
});
await ok('menu: Email and SMS right after Store with three tabs; a client gets the line too', () => {
  for (const role of ['owner', 'team', 'client']) {
    const lines = menuFor('brand', role, { brand: brand(NL) })[0].lines.map(l => l.id);
    assert.equal(lines.indexOf('email'), lines.indexOf('store') + 1, role);
  }
  assert.deepEqual(lineOf('email').tabs.map(t => t.id), ['overview', 'campaigns', 'flows']);
  assert.ok(canOpen(lineOf('email'), 'client'));
});
await ok('the folder is read only: no write import, no load(), no innerHTML, no fetch, sample only in reads.js', () => {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));
  assert.deepEqual(files.sort(), ['calendar.js', 'campaigns-all.js', 'campaigns.js', 'flows.js', 'growth-model.js', 'growth.js', 'health.js', 'model.js', 'overview.js', 'reads.js', 'sample.js', 'sheet.js', 'styles.js', 'tests.js', 'themes-tests.js', 'themes.js', 'v7-model.js', 'v7-style.js', 'v7.js']);
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const f of files) {
    const s = strip(src(f));
    assert.ok(!/write\.js/.test(s), f + ' imports no write');
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|\bhtml\s*:/.test(s), f + ' has no innerHTML');
    assert.ok(!/\bfetch\b/.test(s), f + ' has no fetch');
    assert.ok(!/\bmethod\s*:/.test(s), f + ' has no method');
    if (f !== 'reads.js') assert.ok(!/sample\.js'/.test(s), f + ' does not reach the sample');
  }
  for (const f of ['overview.js', 'campaigns.js', 'flows.js']) assert.ok(!/\bload\s*\(|\bload\s*:/.test(strip(src(f))), f + ' has no load()');
});

done('email');
