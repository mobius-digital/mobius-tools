// node tests/email.mjs (from profit/v6). Email and SMS: the two counts (Triple Whale lead, Klaviyo second) are never
// added; share is cur.email over cur.revenue; the flows and campaigns split falls back to Klaviyo and says so; the
// flows table ignores the dates; no Klaviyo key is "not connected" and a Klaviyo failure keeps the Triple Whale
// blocks; the menu line sits after Store with three tabs for every role; the folder is read only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import { menuFor, lineOf, canOpen } from '../menu.js';
import { twoCount, shareOf, splitOf, klSums, overviewModel, campaignsModel, flowsModel, isNoKey, listOf, salesByDay, HOW_COUNTED } from '../pages/email/model.js';
import { PATHS, hubFor, klaviyoFor } from '../pages/email/reads.js';
import { readOverview } from '../pages/email/overview.js';
import { readCampaigns } from '../pages/email/campaigns.js';
import { readFlows, LAST_90 } from '../pages/email/flows.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'email');
await useFixtures();
const brand = id => session().brands.find(b => b.id === id);
const ctxOf = (id, compare = 'previous', preset = '7d') => ({ brand: brand(id), win: windowFor(brand(id), { preset, compare }), compare });
const mark = () => PATHS.length;
const since = n => PATHS.slice(n);

await ok('two counts: the lead is Triple Whale, the second Klaviyo, the gap between them; never one summed figure', () => {
  const t = twoCount(1000, 920);
  assert.deepEqual(t, { lead: 1000, second: 920, gap: 80, gapShare: 0.08 });
  assert.ok(!Object.values(t).includes(1920), 'no field adds the two');
  assert.deepEqual(twoCount(null, 500), { lead: null, second: 500, gap: null, gapShare: null });
  assert.equal(twoCount(500, null).gap, null);
});
await ok('the overview and campaign models carry the two counts apart, with no total of both', async () => {
  const d = await readOverview(ctxOf(NL));
  const s = d.model.sales;
  assert.ok(s.lead > 0 && s.second > 0 && s.lead !== s.second);
  assert.equal(Math.round(s.gap * 100), Math.round((s.lead - s.second) * 100));
  const flat = JSON.stringify(d.model);
  assert.ok(!flat.includes(String(Math.round((s.lead + s.second) * 100) / 100)), 'lead plus second appears nowhere');
  const c = (await readCampaigns(ctxOf(NL, 'none', '30d'))).model.totals;
  assert.ok(c.lead > 0 && c.second > 0);
  assert.equal(Math.round(c.gap), Math.round(c.lead - c.second));
});
await ok('the how-counted foot says what the lead is (Klaviyo credit carried by Triple Whale, not its pixel) and that they are never added', () => {
  assert.match(HOW_COUNTED.lead, /^Triple Whale/);
  assert.match(HOW_COUNTED.lead, /Klaviyo's placed order credit/);
  assert.match(HOW_COUNTED.lead, /not Triple Whale's own pixel/);
  assert.match(HOW_COUNTED.second, /^Klaviyo counts/);
  assert.match(HOW_COUNTED.never, /never add up/);
});
await ok('share of store sales = cur.email / cur.revenue; no revenue or zero revenue is no number, never 0%', () => {
  assert.equal(shareOf({ email: 250, revenue: 1000 }), 0.25);
  assert.equal(shareOf({ email: 250, revenue: null }), null);
  assert.equal(shareOf({ email: 250, revenue: 0 }), null);
  assert.equal(shareOf({ email: null, revenue: 1000 }), null);
  const m = overviewModel({ hub: { cur: { email: 100, revenue: null }, series: [] }, cmp: null, daily: { error: 'x' }, ov: { error: 'x' }, win: { from: '2026-11-01', to: '2026-11-07' } });
  assert.equal(m.share.value, null);
});
await ok('flows against campaigns: Triple Whale split first; empty, Klaviyo daily, and the note says so', () => {
  const win = { from: '2026-11-01', to: '2026-11-02' };
  const kl = klSums({ days: [{ date: '2026-11-01', rev_campaign: 300, rev_flow: 100 }, { date: '2026-11-02', rev_campaign: 0, rev_flow: 100 }, { date: '2026-11-03', rev_campaign: 999, rev_flow: 999 }] }, win);
  assert.deepEqual([kl.campaigns, kl.flows], [300, 200], 'only days in the window');
  const tw = splitOf({ campaigns: 70, flows: 30 }, kl);
  assert.equal(tw.by, 'tw'); assert.deepEqual([tw.campaigns, tw.flows], [70, 30]);
  const fb = splitOf({ campaigns: 0, flows: 0 }, kl);
  assert.equal(fb.by, 'klaviyo'); assert.deepEqual([fb.campaigns, fb.flows], [300, 200]);
  assert.match(fb.note, /Triple Whale has no split/);
  assert.equal(splitOf({ campaigns: null, flows: null }, null), null);
});
await ok('the flows table reads flows_report with no dates, and the header says it is the last 90 days', async () => {
  const n = mark();
  const a = await readFlows(ctxOf(NL, 'none', '7d'));
  const b = await readFlows(ctxOf(NL, 'none', 'last-month'));
  const p = since(n);
  assert.ok(p.length >= 1 && p.every(x => /what=flows_report/.test(x) && !/from=|to=/.test(x)), p.join('\n'));
  assert.deepEqual(a.model.rows, b.model.rows, 'the same flows whatever the dates');
  assert.equal(LAST_90, "Flows are read on Klaviyo's last 90 days");
  assert.match(fs.readFileSync(path.join(DIR, 'flows.js'), 'utf8'), /LAST_90/);
});
await ok('the five core flows: Welcome by its trigger, the rest by name, a missing one is not found', async () => {
  const m = (await readFlows(ctxOf(NL))).model;
  const by = Object.fromEntries(m.core.map(c => [c.id, c]));
  assert.equal(by.welcome.how, 'trigger'); assert.equal(by.welcome.flow.name, 'Welcome series');
  assert.equal(by.cart.how, 'name');
  assert.equal(by.winback.flow.status, 'manual');
  const none = flowsModel({ flows: [{ id: 'x', name: 'Back in stock', status: 'live' }] });
  assert.ok(none.core.every(c => !c.flow && c.how === null));
});
await ok('no Klaviyo key: "not connected"; a Klaviyo error never hides the Triple Whale tiles', async () => {
  const k = await klaviyoFor(brand(CK), 'daily');
  assert.ok(k.error && isNoKey(k.error));
  const m = (await readOverview(ctxOf(CK))).model;
  assert.equal(m.klaviyo.noKey, true);
  const hub = { cur: { email: 5000, campaigns: 3000, flows: 2000, revenue: 20000 }, series: [{ date: '2026-11-01', campaigns: 3000, flows: 2000, email: 5000 }] };
  const bad = overviewModel({ hub, cmp: null, daily: { error: 'Klaviyo did not answer: 502' }, ov: { error: 'Klaviyo did not answer: 502' }, win: { from: '2026-11-01', to: '2026-11-01' } });
  assert.equal(bad.klaviyo.ok, false); assert.equal(bad.klaviyo.noKey, false);
  assert.equal(bad.sales.lead, 5000); assert.equal(bad.sales.second, null); assert.equal(bad.share.value, 0.25);
  assert.equal(bad.split.by, 'tw'); assert.equal(bad.days.length, 1);
  const c = campaignsModel({ camps: { error: 'Klaviyo is not connected for this brand.' }, hub, win: { from: '2026-11-01', to: '2026-11-01' } });
  assert.equal(c.noKey, true); assert.deepEqual(c.sent, []);
});
await ok('reads: Triple Whale with from, to and cmp=none; a compare window is its own read; none reads no compare', async () => {
  let n = mark();
  const ctx = ctxOf(NL, 'previous');
  await readOverview(ctx);
  let p = since(n);
  const hubs = p.filter(x => x.startsWith('profit /api/hub/email'));
  assert.equal(hubs.length, 2);
  assert.ok(hubs[0].includes(`from=${ctx.win.from}&to=${ctx.win.to}&cmp=none`), hubs[0]);
  assert.ok(p.some(x => x === `ah /api/klaviyo?act=${NL}&what=daily`) && p.some(x => x === `ah /api/klaviyo?act=${NL}&what=overview`));
  n = mark();
  await readOverview(ctxOf(NL, 'none'));
  assert.equal(since(n).filter(x => x.includes('/api/hub/email')).length, 1);
  const h = await hubFor(brand(NL), ctx.win);
  assert.ok(h.data && h.data.cur && h.data.series.length === ctx.win.days);
});
await ok('campaigns: only sends in the dates, newest first; the lead is Triple Whale campaigns, the rows Klaviyo', async () => {
  const win = { from: '2026-11-05', to: '2026-11-10' };
  const camps = { campaigns: [{ id: 'a', name: 'A', sent: '2026-11-04', conversion_value: 9 }, { id: 'b', name: 'B', sent: '2026-11-06', send_time: '2026-11-06T17:00:00', conversion_value: 100, conversions: 2 },
    { id: 'c', name: 'C', sent: '2026-11-09', send_time: '2026-11-09T09:00:00', conversion_value: 50, channel: 'sms', open_rate: 0.5 }] };
  const m = campaignsModel({ camps, hub: { cur: { campaigns: 180 } }, win });
  assert.deepEqual(m.sent.map(r => r.id), ['c', 'b']);
  assert.equal(m.sent[0].open_rate, null, 'a text has no open rate');
  assert.deepEqual([m.totals.lead, m.totals.second, m.totals.gap], [180, 150, 30]);
});
await ok('list size and net change; sales by day keeps the compare day beside each day', () => {
  const L = listOf({ biggest_lists: [{ name: 'Newsletter', profiles: 2000 }] }, { joined: 50, left: 20 });
  assert.deepEqual([L.size, L.name, L.net], [2000, 'Newsletter', 30]);
  assert.equal(listOf({ error: 'no' }, null).size, null);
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
await ok('the folder is read only: no write import, no load(), no innerHTML, no fetch, sample only in sample.js', () => {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));
  assert.deepEqual(files.sort(), ['campaigns.js', 'flows.js', 'model.js', 'overview.js', 'reads.js', 'sample.js', 'sheet.js', 'styles.js']);
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const f of files) {
    const s = strip(fs.readFileSync(path.join(DIR, f), 'utf8'));
    assert.ok(!/write\.js/.test(s), f + ' imports no write');
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|\bhtml\s*:/.test(s), f + ' has no innerHTML');
    assert.ok(!/\bfetch\b/.test(s), f + ' has no fetch');
    assert.ok(!/\bmethod\s*:/.test(s), f + ' has no method');
    if (f !== 'reads.js') assert.ok(!/sample\.js'/.test(s), f + ' does not reach the sample');
  }
  for (const f of ['overview.js', 'campaigns.js', 'flows.js']) {
    const s = strip(fs.readFileSync(path.join(DIR, f), 'utf8'));
    assert.ok(!/\bload\s*\(|\bload\s*:/.test(s), f + ' has no load()');
    assert.match(s, /controls: \['range', 'compare'\]/);
    assert.match(s, /setHead\(\{ ownModel: true \}\)/);
  }
});

done('email');
