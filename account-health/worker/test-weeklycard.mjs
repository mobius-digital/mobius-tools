/* Offline checks for the weekly as a card, Where sales came from, the daily's other sources and the per-brand post
 * schedule (2026-12-15: clientpost.js weeklyCard / sourceRows / sourcesBlock / paceBar / threadCard sources,
 * postsched.js).   node test-weeklycard.mjs      (from account-health/worker) */
import assert from 'node:assert/strict';
import { weeklyCard, sourceRows, sourcesBlock, paceBar, threadCard } from './src/clientpost.js';
import { weeklyDay, weeklyJob, monthlyJob, reportJobs, cleanPostSettings } from './src/postsched.js';

const results = [];
async function check(name, fn) { try { await fn(); results.push(true); console.log('PASS ', name); } catch (e) { results.push(false); console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n      ')); } }
const allText = m => JSON.stringify(m);

/* Bonk, Dec 7 to 13 (the real report: the bug was Meta's channel spend at $9,863 while Meta's own spend was $25,479) */
const channels = [
  { id: 'meta', label: 'Meta', cur: { spend: 25479.09, revenue: 60528, roas: 6.14, source: 'Triple Whale' } },
  { id: 'google', label: 'Google', cur: { spend: 1492, revenue: 17203, source: 'Triple Whale' } },
  { id: 'amazon', label: 'Amazon', cur: { sales: 18812, orders: 401 } },
  { id: 'email', label: 'Email (Klaviyo)', cur: { revenue: 2202 } },
];
const attr = { meta: { revenue: 60528, orders: 1100 }, google: { revenue: 17203, orders: 300 }, shop_app: { revenue: 1735, orders: 30 },
  influencers: { revenue: 400, orders: 6 }, ambassador: { revenue: 267, orders: 4 }, klaviyo: { revenue: 900, orders: 12 },
  '{{site_source_name}}': { revenue: 500, orders: 9 }, copytopasteboard: { revenue: 80, orders: 1 } };

await check('sourceRows: Meta on its own spend, TW sales, ROAS 2.38x (not 6.14x)', () => {
  const rows = sourceRows({ channels, attr, spend: { meta: 25479.09, google: 1492 } });
  const meta = rows.find(r => r.label === 'Meta');
  assert.equal(Math.round(meta.spend), 25479);
  assert.equal(meta.roas.toFixed(2), '2.38');
  assert.equal(rows[0].label, 'Meta');
});
await check('sourceRows: Klaviyo, Amazon, Shop app and creators (merged) listed; junk and doubles left out', () => {
  const rows = sourceRows({ channels, attr, spend: { meta: 25479.09 } });
  const L = rows.map(r => r.label);
  for (const want of ['Amazon', 'Email and SMS (Klaviyo)', 'Shop app', 'Creators', 'Google']) assert.ok(L.includes(want), want);
  assert.equal(rows.find(r => r.label === 'Creators').sales, 667);
  assert.equal(L.filter(l => /Klaviyo/.test(l)).length, 1, 'Klaviyo once');
  assert.ok(!L.some(l => /site_source|copytopaste/.test(l)));
});
await check('sourcesBlock: gray, says the sources overlap, paid rows show spend and ROAS', () => {
  const b = sourcesBlock(sourceRows({ channels, attr, spend: { meta: 25479.09 } }));
  const t = allText(b);
  assert.ok(/do not add up to Sales/.test(t));
  assert.ok(/on \$25,479 spend · 2\.38x/.test(t), t);
  assert.equal(sourcesBlock([]), null);
});
await check('paceBar: 10 steps, capped, null without a goal', () => {
  assert.equal(paceBar(126, 100), "▰▰▰▰▰▰▰▰▰▰  126% of the month's goal");
  assert.equal(paceBar(50, 100, 13, 31), "▰▰▰▰▰▱▱▱▱▱  50% of the month's goal · 13 of 31 days gone");
  assert.equal(paceBar(50, 0), null);
});

const base = { brand: 'Bonk Golf', period: 'weekly', start: '2026-12-07', end: '2026-12-13', currency: 'USD',
  totals: { sales: 73886, spend: 26971, mer: 2.74, orders: 1369, new_orders: 1324, aov: 53.97 },
  previous: { sales: 52776, spend: 19129, mer: 2.76, orders: 910, aov: 57.79 },
  goal_mer: 2.5, break_even: 1.8, sources: sourceRows({ channels, attr, spend: { meta: 25479.09 } }),
  pacing: { month: '2026-12', mtd_sales: 118674, mtd_spend: 42869, goal_sales: 94000, days_elapsed: 13, days_in_month: 31 },
  ads: [{ name: '321-3 | Gift', spend: 2100, orders: 100, thumb: 'https://x.test/cover/1.webp' }, { name: 'bf2-N03', spend: 900, orders: 20, thumb: null }],
  work: { ads: 54, ads_prev: 20, changes: 109, updates_url: 'https://mobiuslocus.com/profit/?open=adupdates&act=b' },
  this_week: ['Gift cards go live Dec 19'], from_you: [], url: 'https://r.test/report' };

await check('weeklyCard: header, green week, the six numbers with change words', () => {
  const m = weeklyCard(base);
  assert.equal(m.blocks[0].text.text, 'Bonk Golf · Week of Dec 7 – 13');
  assert.equal(m.tone, 'good');
  const t = m.plain;
  for (const want of ['Sales: *$73,886*', 'up 40%', 'MER: *2.74x*', 'goal 2.50x', 'Orders: *1,369*', 'was 910', 'New customers: *1,324*', '$20.37 each', 'AOV: *$53.97*']) assert.ok(t.includes(want), want + '\n' + t);
});
await check('weeklyCard: month so far + pace bar, sources, best ads with picture, what we did, coming up, button', () => {
  const m = weeklyCard(base), t = allText(m);
  assert.ok(m.plain.includes('*December so far*'));
  assert.ok(t.includes("126% of the month's goal · 13 of 31 days gone"));
  assert.ok(t.includes('Where sales came from') && t.includes('Email and SMS (Klaviyo)'));
  assert.ok(t.includes('Best ads this week') && t.includes('"image_url":"https://x.test/cover/1.webp"'));
  assert.ok(t.includes('$21.00 each'));
  assert.ok(m.plain.includes('New ads launched: *54*'));
  assert.ok(t.includes('Coming up') && t.includes('Gift cards go live Dec 19'));
  assert.ok(!t.includes('We need from you'), 'no ask, no block');
  assert.ok(t.includes('Open the full report'));
  assert.ok(!/[—]/.test(t), 'no em dash');
});
await check('weeklyCard: an ask shows; no goal = gray week; monthly has no month-so-far', () => {
  const m = weeklyCard({ ...base, from_you: [{ text: 'Send the gift card art', asked: '2026-12-10' }], goal_mer: null });
  assert.ok(allText(m).includes('We need from you'));
  assert.equal(m.tone, null);
  const mo = weeklyCard({ ...base, period: 'monthly', start: '2026-11-01', end: '2026-11-30' });
  assert.equal(mo.blocks[0].text.text, 'Bonk Golf · November 2026');
  assert.ok(!mo.plain.includes('so far'));
  assert.ok(mo.plain.includes('*This month*'));
});
await check('weeklyCard: no compare = no change words', () => {
  const m = weeklyCard({ ...base, previous: null });
  assert.ok(!/up 40%|was 910/.test(m.plain));
});
await check('weeklyCard: a person-approved read sits under the header', () => {
  const m = weeklyCard({ ...base, read: 'Best week of the year.\nGifts led it.' });
  assert.ok(m.blocks.some(b => b.type === 'section' && /Best week of the year/.test(b.text.text)));
});
await check('threadCard: email, SMS and other sources under the paid platforms', () => {
  const sources = sourceRows({ channels: [{ id: 'email', cur: { revenue: 310 } }], attr: { shop_app: { revenue: 120, orders: 2 } } });
  const m = threadCard({ channels: [{ name: 'Meta', spend: 3000, attr: { rev: 7000, orders: 120 } }], sources, date: '2026-12-13', today: '2026-12-14' });
  const t = allText(m);
  assert.ok(t.includes('Email, SMS and other sources') && t.includes('Email and SMS (Klaviyo)') && t.includes('Shop app'));
  /* nothing else: the block alone still draws */
  assert.ok(threadCard({ sources }));
  assert.equal(threadCard({}), null);
});
await check('postsched: default Monday, any day, last full Mon to Sun, off = none', () => {
  assert.equal(weeklyDay({}), 1); assert.equal(weeklyDay({ weekly_day: 9 }), 1); assert.equal(weeklyDay('{"weekly_day":3}'), 3);
  assert.deepEqual(weeklyJob({}, '2026-12-14'), { period: 'weekly', start: '2026-12-07' });
  assert.equal(weeklyJob({}, '2026-12-15'), null);
  assert.deepEqual(weeklyJob({ weekly_day: 2 }, '2026-12-15'), { period: 'weekly', start: '2026-12-07' });
  assert.deepEqual(weeklyJob({ weekly_day: 7 }, '2026-12-20'), { period: 'weekly', start: '2026-12-07' });
  assert.equal(weeklyJob({ weekly: false }, '2026-12-14'), null);
  assert.deepEqual(monthlyJob({}, '2027-01-01'), { period: 'monthly', start: '2026-12-01' });
  assert.equal(monthlyJob({ monthly: false }, '2027-01-01'), null);
  assert.equal(reportJobs({}, '2027-02-01').length, 2);
});
await check('postsched: settings write cleaned, a bad day refused', () => {
  assert.deepEqual(cleanPostSettings({ daily: 0, weekly: true, weekly_day: '3', monthly: false, other: 1 }), { brief_enabled: false, weekly: true, weekly_day: 3, monthly: false });
  assert.throws(() => cleanPostSettings({ weekly_day: 8 }));
});

const ok = results.filter(Boolean).length;
console.log(`\n${ok}/${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);
