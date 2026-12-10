// node tests/channels.mjs (from profit/v6). Ads > All channels (the new look only): one row per source, paid and unpaid,
// from metrics.js allChannels / channelRowsFrom. The rows' numbers come straight from the reads (platform spend and
// delivery, the platform's own count, Triple Whale's credit, the unpaid sources), the total adds up, a cell that does not
// apply or cannot be read is null with a why (never 0, never a sample value), the tab is in the new look only and the
// old look's Ads tabs are unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';
import { allChannels, channelRowsFrom, channelOrders, CHANNEL_WHY } from '../metrics.js';
import { windowFor } from '../window.js';
import { session } from '../session.js';
import { menuFor, lineOf, AD_PLATFORMS } from '../menu.js';
import { BUILT } from '../router.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg || ''} ${a} is not ${b}`);
const sum = (rows, k) => rows.map(r => r[k]).filter(v => v != null).reduce((t, v) => t + v, 0);

await useFixtures();
const brand = () => session().brands.find(b => b.id === NL);
const WEEK = b => windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' });

await ok('paid rows: platform spend, delivery and own count beside Triple Whale credit', async () => {
  const t = await allChannels(brand(), WEEK(brand()), { model: 'tw_pixel' });
  assert.equal(t.state, 'ok');
  const m = t.rows.find(r => r.id === 'meta'), g = t.rows.find(r => r.id === 'google');
  assert.equal(m.spend, 19800); assert.equal(m.platformPurchases, 613); assert.equal(m.twPurchases, 545);
  assert.equal(m.platformSales, 56200); assert.equal(m.twSales, 48800);
  near(m.cpm, 19800 * 1000 / 1164706, 'cpm'); near(m.cpc, 19800 / 16306, 'cpc');
  near(m.roas, 48800 / 19800, 'roas'); near(m.cpa, 19800 / 545, 'cpa'); near(m.aov, 48800 / 545, 'aov');
  assert.equal(g.tab, 'google'); assert.equal(m.tab, 'meta');
  assert.deepEqual(t.rows.slice(0, 2).map(r => r.id), ['meta', 'google'], 'paid first, by spend');
  assert.equal(t.model.send, 'lastPlatformClick');
});

await ok('unpaid rows: dashes for spend, Triple Whale orders and sales, Klaviyo keeps its own sales beside', async () => {
  const t = await allChannels(brand(), WEEK(brand()), { model: 'tw_pixel' });
  const k = t.rows.find(r => r.id === 'klaviyo'), o = t.rows.find(r => r.id === 'organic');
  assert.equal(k.kind, 'unpaid'); assert.equal(k.page, 'email');
  assert.equal(k.spend, null); assert.equal(k.why.spend, CHANNEL_WHY.noSpend);
  assert.equal(k.cpm, null); assert.equal(k.roas, null); assert.equal(k.cpa, null); assert.ok(k.why.roas);
  assert.equal(k.twPurchases, 81); assert.equal(k.twSales, 7900); assert.equal(k.platformSales, 9800);
  assert.equal(k.platformPurchases, null); assert.equal(k.why.platformPurchases, CHANNEL_WHY.klaviyoCount);
  near(k.aov, 7900 / 81);
  assert.equal(o.label, 'Direct, organic and not credited'); assert.ok(!t.rows.some(r => /^excluded$/i.test(r.label) || r.id === 'excluded' || r.id === 'direct' || r.id === 'organic_and_social'), 'Triple Whale words fold into one row'); assert.equal(t.rows[t.rows.length - 1].id, 'organic', 'organic last');
  for (const id of ['attentive', 'shop_app', 'postpilot']) assert.ok(t.rows.some(r => r.id === id), id);
  /* every null cell says why */
  for (const r of t.rows) for (const c of ['spend', 'cpm', 'cpc', 'platformPurchases', 'twPurchases', 'platformSales', 'twSales', 'roas', 'cpa', 'aov']) if (r[c] == null) assert.ok(r.why[c], `${r.id} ${c} has no why`);
});

await ok('the total adds up: sums of the rows, ratios from the sums', async () => {
  const t = await allChannels(brand(), WEEK(brand()), { model: 'tw_pixel' });
  const T = t.total;
  for (const k of ['spend', 'platformPurchases', 'twPurchases', 'platformSales', 'twSales']) near(T[k], sum(t.rows, k), k);
  near(T.spend, 19800 + 4800); near(T.twSales, 48800 + 15400 + 14600 + 7900 + 1150 + 880 + 410);
  /* ROAS and CPA on the total are the paid rows' only, and carry the words that say so */
  near(T.roas, (48800 + 15400) / (19800 + 4800), 'paid roas'); near(T.cpa, (19800 + 4800) / (545 + 177), 'paid cpa');
  assert.ok(T.why.roas.startsWith('Paid ads total')); assert.ok(T.why.cpa.startsWith('Paid ads total'));
  near(T.aov, T.twSales / T.twPurchases);
  near(T.cpm, T.spend * 1000 / (1164706 + 300000)); near(T.cpc, T.spend / (16306 + 3300));
});

await ok('another model: paid credit follows it, unpaid rows dash and say Last click only', async () => {
  const t = await allChannels(brand(), WEEK(brand()), { model: 'tw_first' });
  assert.equal(t.model.send, 'fullFirstClick');
  const k = t.rows.find(r => r.id === 'klaviyo');
  assert.equal(k.twSales, null); assert.equal(k.why.twSales, CHANNEL_WHY.lastClickOnly);
  assert.equal(k.platformSales, 9800);
});

await ok('a missing read is a dash with a why, never a number', () => {
  /* the old worker: no impressions, clicks or platform count on the paid rows; the sources read down */
  const all = { rows: [{ id: 'meta', spend: 100, revenue: 300, purchases: 3, platform_revenue: 400 }, { id: 'email', revenue: 50 }, { id: 'rest', revenue: 999 }], paid: {} };
  const t = channelRowsFrom({ all, sources: null, sourcesError: 'HTTP 404', send: 'lastPlatformClick' });
  const m = t.rows.find(r => r.id === 'meta');
  assert.equal(m.cpm, null); assert.equal(m.why.cpm, CHANNEL_WHY.noDelivery); assert.equal(m.platformPurchases, null); assert.equal(m.why.platformPurchases, CHANNEL_WHY.noDelivery);
  assert.equal(m.roas, 3);
  assert.ok(!t.rows.some(r => r.id === 'rest'), 'the store remainder is not a Triple Whale row');
  const k = t.rows.find(r => r.id === 'klaviyo');
  assert.equal(k.platformSales, 50); assert.equal(k.twSales, null); assert.match(k.why.twSales, /did not answer: HTTP 404/);
  const o = t.rows.find(r => r.id === 'organic');
  assert.equal(o.label, 'Email, SMS, organic and direct'); assert.equal(o.twSales, null);
  assert.equal(t.total.cpm, null); assert.equal(t.total.twSales, 300);
  /* an order credited only to a platform with no paid row lands as its own unpaid row, spend not read */
  const sn = channelRowsFrom({ all: { rows: [] }, sources: { sources: [{ source: 'snapchat', orders: 2, revenue: 90 }, { source: 'youtube', orders: 1, revenue: 40 }] } });
  assert.equal(sn.rows.find(r => r.id === 'snapchat').twSales, 90); assert.equal(sn.rows.find(r => r.id === 'snapchat').why.spend, CHANNEL_WHY.adsNoSpend);
  assert.equal(sn.total.roas, null, 'no paid rows, no total ROAS');
  /* pending today: Triple Whale's credit is not a 0 */
  const p = channelRowsFrom({ all: { rows: [{ id: 'meta', spend: 10, revenue: null, purchases: null, impressions: 5, clicks: 1, platform_purchases: 1 }], paid: { attr_pending: true } }, sources: { sources: [] } });
  assert.equal(p.rows[0].twSales, null); assert.equal(p.rows[0].why.twSales, CHANNEL_WHY.pending);
  /* Amazon: its own number, never in the Triple Whale column */
  const a = channelRowsFrom({ all: { rows: [{ id: 'amazon', spend: 20, revenue: 80 }] }, sources: { sources: [] } });
  assert.equal(a.rows[0].platformSales, 80); assert.equal(a.rows[0].twSales, null); assert.equal(a.rows[0].why.twSales, CHANNEL_WHY.amazonOwn);
});

await ok('a brand with no sources answer shows the one dashed unpaid row', async () => {
  const b = session().brands.find(x => x.id === CK);
  const t = await allChannels(b, WEEK(b), { model: 'tw_pixel' });
  const o = t.rows.find(r => r.id === 'organic');
  assert.ok(o && o.twSales == null && o.why.twSales);
});

await ok('a window cut at the first touch day says so', () => {
  const src = read('pages/ads/channels.js');
  assert.match(src, /'Unpaid sources from ' \+ pointName\(cut\.from\)/);
  assert.match(src, /Could not load orders/);
});

await ok('the drill-in reads one source, with no customer or order id', async () => {
  const o = await channelOrders(brand(), WEEK(brand()), 'organic');
  assert.equal(o.state, 'ok'); assert.ok(o.list.length > 0);
  for (const x of o.list) assert.deepEqual(Object.keys(x).sort(), ['date', 'new', 'total']);
});

await ok('the tab is in the new look only; the old look keeps its four platform tabs', () => {
  const b = session().brands.find(x => x.id === NL);
  const tabsNow = () => menuFor('brand', 'owner', { brand: b })[0].lines.find(l => l.id === 'ads').tabs.map(t => t.id);
  assert.deepEqual(tabsNow(), ['meta', 'google'], 'old look unchanged');
  assert.deepEqual(lineOf('ads', null).tabs.map(t => t.id), AD_PLATFORMS.map(t => t.id));
  globalThis.location = { search: '?v7=1', href: 'http://x/?v7=1' };
  try {
    assert.deepEqual(tabsNow(), ['channels', 'meta', 'google', 'orders'], 'new look (Menu v2): Ads opens on its Overview (All channels), then the platforms and Orders');
  } finally { delete globalThis.location; }
  assert.ok(BUILT.has('ads/channels'));
});

await ok('the page: numbers only from metrics.js, no bars, no innerHTML, no write', () => {
  const src = read('pages/ads/channels.js');
  assert.match(src, /from '\.\.\/\.\.\/metrics\.js'/);
  assert.doesNotMatch(src, /cellBar|hbar|sparkline|innerHTML|write\.js|toFixed|\/ [a-z.]+\.spend/);
  assert.match(src, /data-look="v7"/);
  assert.doesNotMatch(src + read('metrics.js'), new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'), 'no en or em dashes');
});

done('channels.mjs');
