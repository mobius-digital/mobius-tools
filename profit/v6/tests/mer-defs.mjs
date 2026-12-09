// node tests/mer-defs.mjs (from profit/v6). Cole's MER definitions (2026-12-07): POAS under Profit after ads, Fully
// loaded MER by the month only, the email and SMS share of first orders, the brand's MER channels setting (saved in
// Brand settings, read by every page), the Marketing cost flag on a cost line, and the words nobody shows.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { poasFrom, fullyLoadedMerFrom, isMonthWindow, firstOrderEmailShare, merChannelsFor, includeChannels } from '../metrics.js';
import { MER_CHANNEL_CHOICES, merChannelsOf, merChannelsNext, merChannelsText, itemBody, countsAsText, DAILY_CHANNEL_CHOICES, dailyChannelsOf, dailyChannelsNext, dailyChannelsText } from '../pages/settings/model.js';
import { saveMerChannels } from '../pages/settings/reads.js';
import { sampleWrite, resetSample } from '../pages/settings/sample.js';
import { setWriter } from '../write.js';
import { session } from '../session.js';
import { defOf } from '../defs.js';
import { fullyLoadedLine } from '../pages/plan/profit7.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const nl = () => session().brands.find(b => b.id === NL);

await ok('POAS: gross profit over ad spend, break-even 1.00, a second line only (no number when spend is 0)', () => {
  const p = poasFrom({ gross: 5000, spend: 2000 });
  assert.equal(p.value, 2.5); assert.equal(p.breakEven, 1); assert.equal(p.text, 'POAS 2.50 (break-even 1.00)');
  assert.equal(poasFrom({ gross: 5000, spend: 0 }).value, null); assert.equal(poasFrom({ gross: 5000, spend: 0 }).text, null);
  assert.equal(poasFrom(null).text, null);
  assert.equal(defOf('poas').formula, 'Gross profit / Ad spend');
});

await ok('Fully loaded MER: monthly only, store sales over ad spend plus marketing costs, never a made up number', () => {
  const month = { from: '2026-11-01', to: '2026-11-30' }, mtd = { from: '2026-12-01', to: '2026-12-06' }, week = { from: '2026-11-23', to: '2026-11-29' };
  assert.equal(isMonthWindow(month), true); assert.equal(isMonthWindow(mtd), true); assert.equal(isMonthWindow(week), false);
  assert.equal(isMonthWindow({ from: '2026-11-01', to: '2026-12-01' }), false, 'two months is not a month');
  const F = fullyLoadedMerFrom({ sales: 30000, spend: 8000, marketing: 2000 }, { win: month });
  assert.equal(F.value, 3); assert.equal(F.state, 'ok');
  assert.equal(fullyLoadedMerFrom({ sales: 30000, spend: 8000, marketing: 2000 }, { win: week }).state, 'monthly_only');
  assert.equal(fullyLoadedMerFrom({ sales: 30000, spend: 8000, marketing: null }, { win: month }).value, null, 'marketing not read: nothing');
  const same = fullyLoadedMerFrom({ sales: 30000, spend: 8000, marketing: 0 }, { win: month });
  assert.equal(same.value, 3.75); assert.match(same.stateNote, /equals Store MER/);
  assert.equal(fullyLoadedMerFrom({ sales: 0, spend: 0, marketing: 0 }, { win: month }).value, null, 'no spend: no ratio, never a fake 0');
  assert.match(fullyLoadedLine({ fullyLoaded: F }), /^Fully loaded MER 3\.00x, counting \$2,000 of marketing costs/);
  assert.equal(fullyLoadedLine({ fullyLoaded: fullyLoadedMerFrom({ sales: 1, spend: 1, marketing: 0 }, { win: week }) }), null, 'a week shows nothing');
  assert.equal(fullyLoadedLine({}), null);
});

await ok('first orders from email or SMS: the share from the order history, nothing on a thin sample', () => {
  const ans = n => ({ journey: { sources: { first: [{ source: 'email', orders: n }, { source: 'meta', orders: 3 * n }, { source: 'google', orders: n }] } } });
  const s = firstOrderEmailShare(ans(10));
  assert.equal(s.orders, 50); assert.equal(Math.round(s.share * 100), 20); assert.equal(s.text, '20% of first orders came from email or SMS');
  assert.equal(firstOrderEmailShare(ans(1)), null, 'under 10 first orders: no note');
  assert.equal(firstOrderEmailShare(null), null);
  assert.equal(defOf('new_customer_mer').definition, 'First order sales for each dollar of ad spend. Every first order counts, email and SMS included.');
});

await ok('MER channels: a brand setting saved in Brand settings, online store only by default, read by metrics at once', async () => {
  resetSample(); await useFixtures(); setWriter(async (name, body, spec) => sampleWrite(name, body, spec));
  assert.deepEqual(MER_CHANNEL_CHOICES.map(c => c.id), ['amazon', 'tiktok_shop']);
  assert.deepEqual(merChannelsOf(['tiktok_shop', 'walmart', 'amazon', 'amazon']), ['amazon', 'tiktok_shop'], 'known channels only, in order, once');
  assert.deepEqual(merChannelsNext([], 'amazon', true), ['amazon']); assert.deepEqual(merChannelsNext(['amazon'], 'amazon', false), []);
  assert.equal(merChannelsText([]), 'Online store only'); assert.equal(merChannelsText(['amazon']), 'Online store plus Amazon');
  assert.deepEqual(await merChannelsFor(nl()), [], 'default: online store only');
  await saveMerChannels(nl(), ['amazon']);
  assert.deepEqual(await merChannelsFor(nl()), ['amazon'], 'the saved list is what metrics reads');
  assert.deepEqual(includeChannels(nl()), ['amazon']);
  assert.deepEqual(includeChannels({ id: 'all' }), [], 'all brands: never a per-brand list');
  await saveMerChannels(nl(), []);
  assert.deepEqual(await merChannelsFor(nl()), []);
  setWriter(null);
});

await ok('Store sales lists each part when the brand counts Amazon or TikTok Shop; a channel not read says not read, never $0', async () => {
  const { metric } = await import('../metrics.js');
  const { windowFor } = await import('../window.js');
  const { NOW } = await import('./_fixtures.mjs');
  const rules = inc => ({ 'brand-rules': j => ({ ...j, rules: { ...(j.rules || {}), mer_channels: inc } }) });
  const win = () => windowFor(nl(), { preset: '7d' }, NOW);
  await useFixtures(rules([]));
  const web = await metric('store_sales', nl(), win(), { compare: 'none' });
  assert.equal(web.channelParts, undefined, 'online store only: no parts line');
  await useFixtures(rules(['amazon', 'tiktok_shop']));
  const both = await metric('store_sales', nl(), win(), { compare: 'none' });
  const w0 = both.scope === 'all' ? 'Store (online store split not read)' : 'Online store';
  assert.deepEqual(both.channelParts.map(x => x.label), [w0, 'Amazon', 'TikTok Shop', 'Total']);
  const [w, a, t, tot] = both.channelParts;
  assert.ok(a.value > 0); assert.equal(t.value, 0, 'read and zero is a real $0');
  assert.equal(tot.value, Math.round((w.value + a.value + t.value) * 100) / 100);
  assert.match(both.partsText, /^[^,]+ \$[\d,]+, Amazon \$[\d,]+, TikTok Shop \$0, Total \$[\d,]+$/);
  assert.ok(both.breakdown.rows.some(r => r.id === 'amazon') && both.breakdown.rows.some(r => r.id === 'tiktok_shop'), 'the breakdown lists both, a $0 one too');
  const unread = { 'hub-store': j => ({ ...j, brands: j.brands.map(b => ({ ...b, cur: { ...b.cur, amazon: undefined } })) }) };
  await useFixtures({ ...rules(['amazon']), ...unread });
  const nr = await metric('store_sales', nl(), win(), { compare: 'none' });
  assert.equal(nr.channelParts.find(x => x.id === 'amazon').value, null);
  assert.match(nr.partsText, /Amazon not read/); assert.ok(!/Amazon \$0/.test(nr.partsText));
  assert.match(nr.includes, /Amazon sales are not read/);
  assert.equal(nr.breakdown.rows.find(r => r.id === 'amazon').label, 'Amazon (not read)');
  await useFixtures();
});

await ok('review fixes: unread ad spend gives no Fully loaded MER; Plan > Profit stays the online store when Amazon counts', async () => {
  const month = { from: '2026-11-01', to: '2026-11-30' };
  const F = fullyLoadedMerFrom({ sales: 30000, spend: null, marketing: 2000 }, { win: month });
  assert.equal(F.value, null); assert.equal(F.stateNote, 'Ad spend is not read for these dates');
  const { windowFor } = await import('../window.js');
  const { NOW } = await import('./_fixtures.mjs');
  const { loadProfit } = await import('../pages/plan/reads.js');
  const { adSpend } = await import('../metrics.js');
  await useFixtures({ 'brand-rules': j => ({ ...j, rules: { ...(j.rules || {}), mer_channels: ['amazon'] } }) });
  const win = windowFor(nl(), { preset: '7d' }, NOW);
  const d = await loadProfit(nl(), win, 'none');
  assert.equal(d.merWord, 'Online store MER'); assert.equal(d.webOnly, true);
  const T = d.now.statement.totals;
  assert.equal(d.mer.value, Math.round(T.sales / T.spend * 100) / 100, 'the MER on Profit is the statement’s own sales over its own spend');
  assert.equal(d.sales.channelParts, undefined, 'Store sales on Profit is the online store, no Amazon added');
  const web = await adSpend(nl(), win, { compare: 'none', webOnly: true });
  assert.ok(!(web.breakdown && web.breakdown.rows.some(r => r.id === 'amazon')), 'no Amazon ads in the profit spend');
  assert.equal(T.spend, web.value);
  await useFixtures();
  const d0 = await loadProfit(nl(), win, 'none');
  assert.equal(d0.merWord, 'Store MER'); assert.equal(d0.webOnly, false);
});

await ok('Marketing cost: a cost line flag beside ad spend, never both, sent to the worker', () => {
  const base = { name: 'Agency', category: 'agency', kind: 'monthly', amount: 3000, start_date: '2026-12-01' };
  assert.equal(itemBody({ ...base, is_marketing_cost: true }).is_marketing_cost, true);
  assert.equal(itemBody({ ...base, is_marketing_cost: 1, is_ad_spend: 1 }).is_marketing_cost, false, 'ad spend wins');
  assert.equal(itemBody({ ...base, is_marketing_cost: 0 }).is_marketing_cost, false);
  assert.equal(countsAsText({ is_marketing_cost: 1 }), 'Marketing cost'); assert.equal(countsAsText({ is_ad_spend: 1, is_marketing_cost: 1 }), 'Ad spend');
  assert.equal(countsAsText({}), 'Cost');
  const v7 = read('pages/settings/v7.js'), v6 = read('pages/settings/index.js');
  assert.match(v7, /mkSw\.setAttribute\('aria-checked', 'false'\)/); assert.match(v7, /adSw\.setAttribute\('aria-checked', 'false'\)/);
  assert.match(v6, /if \(ad\.checked\) mk\.checked = false/); assert.match(v6, /if \(mk\.checked\) ad\.checked = false/);
});

await ok('wiring: the per-person Include switch is gone, every page reads the brand setting, the words nobody shows', () => {
  assert.ok(!/saveSetting\('include_channels'/.test(read('shell.js')), 'shell no longer saves a per-person switch');
  assert.ok(!/settingNow\('include_channels'/.test(read('metrics.js')), 'metrics no longer reads it');
  assert.match(read('pages/reports/recaps.js'), /merChannelsFor\(/);
  assert.match(read('pages/plan/reads.js'), /poasFrom\(now\.statement\.totals\)/);
  assert.match(read('pages/plan/reads.js'), /fullyLoadedMerFrom\(now\.statement\.totals, \{ win \}\)/);
  assert.match(read('pages/reports/report.js'), /kind === 'monthly' \? fullyLoadedFor\(b, win\) : null/);
  assert.match(read('pages/home/index.js'), /m\.mode === 'after_ads' && m\.poas && m\.poas\.text/);
  const files = [];
  const walk = d => { for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (f.name !== 'tests' && f.name !== 'node_modules') walk(p); } else if (/\.js$/.test(f.name)) files.push(p); } };
  walk('.');
  const bad = files.filter(f => /\b(rMER|net MER|contribution MER|channel MER)\b/i.test(read(f)));
  assert.deepEqual(bad, [], 'never shown: rMER, net MER, contribution MER, channel MER');
});

await ok('client daily channels: never saved stays null, saved is exact, words read plainly', () => {
  assert.equal(dailyChannelsOf(undefined), null);
  assert.deepEqual(dailyChannelsOf(['pos', 'walmart', 'amazon']), ['amazon', 'pos']);
  assert.deepEqual(dailyChannelsNext(null, 'whatnot', true), ['whatnot']);
  assert.deepEqual(dailyChannelsNext(['whatnot'], 'whatnot', false), []);
  assert.equal(dailyChannelsText([]), 'Online store only');
  assert.equal(dailyChannelsText(['amazon']), 'Online store, plus Amazon on its own line');
  assert.equal(DAILY_CHANNEL_CHOICES.map(c => c.id).join(), 'amazon,tiktok_shop,whatnot,pos,draft');
});

done('mer-defs');
