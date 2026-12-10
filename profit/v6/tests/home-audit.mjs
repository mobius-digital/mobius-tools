// node tests/home-audit.mjs (from profit/v6). The Home audit fixes of 2026-12-06 (group A): the pure helpers behind the
// hero, Today so far, Ad sales credited and Sales by channel, the strip head, the steady time chip, the glass pick and a
// wrong brand address.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';
import * as HD from '../pages/home/homedata.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();

await ok('11: the hero says why there is no number, never "null" or a one-day line on a 7-day window', () => {
  const t = HD.heroEmptyText({ value: null, state: 'not_connected', stateNote: 'Triple Whale is not connected' });
  assert.equal(t, 'No store sales: Triple Whale is not connected.');
  assert.doesNotMatch(HD.heroEmptyText({ value: null, state: 'pending', stateNote: null }), /null|undefined/);
  assert.equal(HD.heroOneDayLine({ days: 7, partial: false, todayCard: true }), 'No day by day numbers for these dates yet.');
  assert.match(HD.heroOneDayLine({ days: 1, partial: true, todayCard: true }), /Today so far below/);
  assert.doesNotMatch(HD.heroOneDayLine({ days: 1, partial: true, todayCard: false }), /below/, 'no pointer to a card that is not there');
  const v7 = read('pages/home/v7.js');
  assert.doesNotMatch(v7, /fig\(sales\.value, money, \{ cls: 'l7-hn' \}\),\s*\n\s*dp != null/, 'the hero no longer hands replaceChildren a null child');
});

await ok('13: today with no store read is "No store read yet today", a real $0 hour by hour is a read', () => {
  assert.equal(HD.todayStoreMissing({ sales: 0, hours: [] }), true, 'Yak at 7 PM: $0 and no hours');
  assert.equal(HD.todayStoreMissing({ sales: null, hours: [{ hour: 1, sales: 20 }] }), true);
  assert.equal(HD.todayStoreMissing({ sales: 0, hours: [{ hour: 0, sales: 0 }, { hour: 1, sales: 0 }], spend: 0, nowHour: 2 }), false, 'a quiet early morning with no spend is a read');
  assert.equal(HD.todayStoreMissing({ sales: 870, hours: [] }), false);
  /* live Yak at 8 PM: 14 hourly rows of $0 (hours 0 to 13) next to $151 of spend */
  const yak = Array.from({ length: 14 }, (_, i) => ({ hour: i, sales: 0, spend: 11 }));
  assert.equal(HD.todayStoreMissing({ sales: 0, hours: yak, spend: 151, nowHour: 20 }), true, 'all $0 while ads spent');
  assert.equal(HD.todayStoreMissing({ sales: 0, hours: yak, spend: 0, nowHour: 20 }), true, 'hours stop at 1 PM at 8 PM: stalled');
  assert.equal(HD.todayStoreMissing({ sales: 0, hours: yak, spend: 0, nowHour: 14 }), false, 'hours up to now, no spend: a real $0');
  assert.equal(HD.hourIn('America/Chicago', new Date('2026-12-06T20:30:00Z')), 14);
  /* Store MER's own label: all store sales until the split is read; nothing for the plain online store */
  assert.match(HD.merNote({ value: 2.1, scope: 'all', includes: 'Uses all store sales until the online store split is read' }), /all store sales/);
  assert.equal(HD.merNote({ value: 2.1, scope: 'web', includes: 'Online store only' }), null);
  assert.match(HD.merNote({ value: 2.1, scope: 'web', includes: 'Online store only. Amazon ads left out: Amazon sales are not read, so Store MER leaves both out' }), /Amazon sales are not read/);
  assert.equal(HD.merNote({ value: null, scope: 'all', includes: 'x' }), null);
  assert.match(read('pages/home/v7.js'), /HD\.merNote\(mer\)/);
  /* phones hide the tile sub lines (767px and under) but never the MER label (Fable 12-06) */
  /* the main card (12-10) has one MER number left (the glass and Today so far are gone): its label carries l7-mernote */
  assert.equal((read('pages/home/v7.js').match(/l7-mernote/g) || []).length, 1, 'every MER label carries l7-mernote');
  assert.match(read('v7-system.css'), /\.l7-home \.l7-hstats \.l7-wn\.l7-mernote \{ display: block; \}/);
  assert.match(read('pages/home/v7.js'), /No store read yet today/);
});

await ok('20: Ad sales credited is ads only; email and SMS sit apart; share of store sales', () => {
  /* Lucky: $93,078 was ads $79,903 plus email $13,176 */
  const s = HD.creditedSplit([{ id: 'meta', revenue: 60000 }, { id: 'google', revenue: 19903 }, { id: 'email', revenue: 13176 }, { id: 'rest', revenue: 500 }, { id: 'amazon', revenue: 900 }], 100000);
  assert.equal(s.ads, 79903); assert.equal(s.email, 13176); assert.ok(Math.abs(s.adsShare - 0.79903) < 1e-9);
  const none = HD.creditedSplit([{ id: 'email', revenue: 205.98 }], 1243);
  assert.equal(none.ads, null, 'today with only email credited: no ad sales, never $205.98 as ad sales');
});

await ok('21: shares add up to exactly 100%, and every brand gets Meta, Google, Email and SMS and Direct', () => {
  for (const vals of [[59, 32, 1, 1, 15], [1, 1, 1], [100, 0, 0], [33.4, 33.3, 33.3], [0.5, 0.25, 0.25]]) {
    const sh = HD.sharesTo100(vals);
    assert.equal(Math.round(sh.reduce((a, x) => a + (x || 0), 0) * 100), 100, vals.join(','));
  }
  assert.deepEqual(HD.sharesTo100([0, 0]), [null, null]);
  /* platforms over-claim: no remainder row from sourceRows, yet Direct is still listed (at $0) and shares are 100% */
  const t = HD.sourceRows({ spend: [{ id: 'meta', label: 'Meta', value: 100 }], credit: [{ id: 'meta', label: 'Meta', revenue: 900 }, { id: 'email', label: 'Email', revenue: 200 }], store: 1000 });
  assert.ok(t.over > 0);
  const rows = HD.channelTable(t);
  assert.deepEqual(rows.map(r => r.id), ['meta', 'google', 'email', 'direct']);
  assert.equal(Math.round(rows.reduce((a, r) => a + (r.share || 0), 0) * 100), 100);
  /* under-claim: Direct is the remainder and the last row */
  const u = HD.channelTable(HD.sourceRows({ credit: [{ id: 'meta', label: 'Meta', revenue: 300 }], store: 1000 }));
  assert.equal(u[u.length - 1].id, 'direct'); assert.equal(u[u.length - 1].sales, 700);
  /* outside rows (Amazon, when it is not counted) never show */
  const o = HD.channelTable(HD.sourceRows({ spend: [{ id: 'amazon', label: 'Amazon ads', value: 50 }], credit: [{ id: 'amazon', revenue: 400 }], store: 1000, outside: ['amazon'] }));
  assert.ok(!o.some(r => r.id === 'amazon'));
  const inn = HD.channelTable(HD.sourceRows({ spend: [{ id: 'amazon', label: 'Amazon ads', value: 50 }], credit: [{ id: 'amazon', revenue: 400 }], store: 1000, outside: [] }));
  assert.ok(inn.some(r => r.id === 'amazon' && r.spend === 50), 'Amazon counted: its spend row shows, so the spend column adds up');
});

await ok('28 and 42: one bar has no Best or Average line; the period-before line is in the legend', () => {
  const v7 = read('pages/home/v7.js');
  /* 12-10: Sales by day and Today so far are folded into the main card; the period before is in its legend */
  assert.doesNotMatch(v7, /salesCard\(|todayCard\(/, 'no separate Sales by day or Today so far card');
  assert.match(v7, /const prevName = cmp === 'year' \? 'Last year'/);
  assert.match(v7, /prev \? h\('span', null, h\('i', \{ class: 'sw '/, 'the period before has its own legend key');
});

await ok('19, 29, 41: the shared panel opens from Home, the glass pick is one for every brand, Data only drops the AI card', async () => {
  const v7 = read('pages/home/v7.js');
  assert.match(v7, /import\('\.\.\/metric\/index\.js'\)/);
  /* 12-10: the glass is gone (all four numbers show at once); the Open button opens the charted number's panel, and
     which number the chart draws is one pick for every brand */
  assert.match(v7, /'Open ' \+ label\(pick\)/);
  assert.match(v7, /this\.openMetric\(MAIN\.find\(m => m\.id === pick\)\.key\)/);
  assert.match(v7, /export const CHART_KEY = 'home7:chart'/);
  assert.doesNotMatch(v7, /Suggestions are off for this brand/);
  const { saveSetting, settingNow } = await import('../data.js');
  saveSetting('home7:glass', 'cac');
  assert.equal(settingNow('home7:glass'), 'cac');
  saveSetting('home7:glass', null);
});

await ok('30: the Store MER strip says its window (Dec 7: the page dates, read live, no check-in time)', async () => {
  const { stripHead } = await import('../shell.js');
  assert.equal(stripHead({ label: 'Last 7 days', dates: 'Nov 30 to Dec 6' }), 'Store MER, Last 7 days, Nov 30 to Dec 6');
  assert.equal(stripHead({ label: 'Today', dates: 'Dec 7' }), 'Store MER, Today, Dec 7');
});

await ok('22/23: the strip says its own formula (each brand Home number for the page dates, never a check-in)', async () => {
  const { STRIP_FORMULA } = await import('../shell.js');
  assert.equal(STRIP_FORMULA.short, 'Store sales over all ad spend');
  assert.match(STRIP_FORMULA.long, /read in one go for every brand/);
  assert.match(STRIP_FORMULA.long, /only when you press Show Store MER/);
  assert.match(read('topbar7.js'), /M\.storeMerAll\(win, \{ fresh, cancelled \}\)/);
});

await ok('44: the top bar time chip is one steady label, never a bare Refresh', () => {
  const s = read('shell.js');
  assert.match(s, /if \(!S\.readAt\) S\.readAt = Date\.now\(\);/);
  assert.doesNotMatch(s, /h\('span', null, 'Refresh'\)\);/);
});

await ok('31: a wrong brand slug says Brand not found and keeps the address, never another brand', async () => {
  const { normalise, href, missingText } = await import('../router.js');
  const r = normalise({ view: 'brand', brand: 'ice_gold', line: 'home', tab: 'index' });
  assert.equal(r.missing, true); assert.equal(r.brand, 'ice_gold');
  assert.match(href(r), /#\/brand\/ice_gold\//);
  assert.match(missingText('ice_gold'), /No brand "ice_gold" on your account/);
  const good = normalise({ view: 'brand', brand: 'northlake-golf', line: 'home', tab: 'index' });
  assert.ok(!good.missing); assert.equal(good.brand, 'northlake-golf');
});

done('home-audit');
