/* Spend totals that match (item 3 of the backend one truth plan). Two screens showed two ad spends for one brand week:
   Home's total was the tracker's blended figure, Paid > All channels listed each platform's own spend under it and
   nothing filled the gap. Now both answer from the one spend rule (numbers/spend.js).

   One made up brand: tracker rows for a week, a Meta sync that differs from the tracker's Meta figure, a lead campaign,
   one day with no Meta sync, a channel the tracker's blended figure holds that has no row of its own, and one extra cost
   marked as ad spend. For several windows the sum of the All channels rows is its blended_spend, which is the spend of
   GET /pw/api/client, the brand's spend in GET /pw/api/overview and the sum of both day series. The old profit worker's
   All channels answer gives the same rows on the same database. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { makeEnv, asCaller, call, NORTH, RIVER, NORTH_AD_ACCOUNT } from '../src/platform/testkit/index.mjs';
import { addDays } from '../src/platform/time.js';
import { forgetStale } from '../src/metrics/service.js';
import { spendDays } from '../src/numbers/spend.js';
import { handleHub } from '../../../profit/worker/src/hub.js';

const DAYS = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11'];
const NO_SYNC = '2026-01-08';
/* blended holds Meta (the tracker's own figure), Google, TikTok and 30 of a channel with no row of its own. */
const trackerDay = i => ({ netSales: 1000 + 10 * i, totalSales: 1000 + 10 * i, totalNetTaxes: 50, totalOrders: 20, newCustomersOrders: 9,
  fb_ads_spend: 200 + i, ga_adCost: 60, tiktok_spend: 25, blendedAds: 200 + i + 60 + 25 + 30 });
const syncOf = i => 230 + 2 * i;            // Meta's own account figure, never the tracker's
const LEAD = 40;                            // a lead campaign's spend a day, inside the Meta account figure
const EXTRA = { act_id: NORTH, name: 'Influencer fee', category: 'marketing', kind: 'daily', amount: 12, start_date: '2026-01-01', is_ad_spend: 1 };

function rows() {
  const tw = [], di = [], ad = [];
  DAYS.forEach((d, i) => {
    for (const [metric, value] of Object.entries(trackerDay(i))) tw.push({ act_id: NORTH, date: d, metric, value });
    if (d !== NO_SYNC) {
      di.push({ act_id: NORTH_AD_ACCOUNT, date: d, spend: syncOf(i), impressions: 9000 });
      ad.push({ act_id: NORTH_AD_ACCOUNT, ad_id: 'a1', date: d, spend: syncOf(i) - LEAD, impressions: 8000, purchases: 4, revenue: 600 });
      ad.push({ act_id: NORTH_AD_ACCOUNT, ad_id: 'l1', date: d, spend: LEAD, impressions: 1000, leads: 30 });
    }
  });
  return {
    tw_daily: tw, daily_insights: di, ad_daily: ad,
    ads: [{ act_id: NORTH_AD_ACCOUNT, ad_id: 'a1', name: 'sales ad', campaign_id: 'c1' }, { act_id: NORTH_AD_ACCOUNT, ad_id: 'l1', name: 'lead ad', campaign_id: 'c2' }],
    meta_campaigns: [{ act_id: NORTH_AD_ACCOUNT, campaign_id: 'c1', name: 'Sales', objective: 'OUTCOME_SALES' },
      { act_id: NORTH_AD_ACCOUNT, campaign_id: 'c2', name: 'Giveaway', objective: 'OUTCOME_LEADS' }],
    p_expense: [EXTRA],
    /* a fresh cost check, so the overview answers here and does not go to the old engine */
    p_cost_health: [NORTH, RIVER].map(act_id => ({ act_id, verdict: 'good', reason: null, blended: 0.6, p10: 0.5, p90: 0.7, negatives: 0, days: 59,
      checked_at: new Date(Date.now() - 3600e3).toISOString().slice(0, 19).replace('T', ' ') })),
  };
}
const world = () => { forgetStale(); return makeEnv({ groups: ['ads', 'metrics'], rows: rows() }); };
const get = (env, path) => call(env, 'GET', path, { token: asCaller('owner') });
const sumOf = (list, k = 'spend') => list.reduce((s, r) => s + (+r[k] || 0), 0);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.01, `${what}: ${a} is not ${b}`);

/* What the rule says by hand: Meta from the sync (the tracker's figure on the day with none), Google, TikTok, the 30
   only blended knows, and the extra cost. */
const byHand = (from, to) => DAYS.map((d, i) => [d, i]).filter(([d]) => d >= from && d <= to)
  .reduce((s, [d, i]) => s + (d === NO_SYNC ? 200 + i : syncOf(i)) + 60 + 25 + 30 + 12, 0);

const WINDOWS = [['the week', DAYS[0], DAYS[6]], ['three days with the gap', '2026-01-07', '2026-01-09'], ['two synced days', '2026-01-10', '2026-01-11']];

for (const [what, from, to] of WINDOWS) {
  test(`${what}: All channels rows, its total, Home's total, the overview and both day series agree`, async () => {
    const env = world();
    const paid = await get(env, `/pw/api/hub/paid?platform=all&act=${NORTH}&from=${from}&to=${to}`);
    assert.equal(paid.engine, 'new');
    const b = paid.json.brands[0];
    near(sumOf(b.rows), b.blended_spend, 'rows add up to the total');
    near(b.blended_spend, byHand(from, to), 'the total is the rule');
    near(sumOf(b.series), b.blended_spend, 'the day series adds up to the total');
    assert.ok(b.rows.some(r => r.id === 'other') && b.rows.some(r => r.id === 'extra'), 'other channels and extra costs have rows');

    const cl = await get(env, `/pw/api/client?act=${NORTH}&from=${from}&to=${to}`);
    assert.equal(cl.engine, 'new');
    near(cl.json.totals.spend, b.blended_spend, 'Home (client) total');
    near(sumOf(cl.json.rows.filter(r => r.date >= from && r.date <= to)), b.blended_spend, 'Home day series');

    const ov = await get(env, `/pw/api/overview?act=${NORTH}&from=${from}&to=${to}`);
    assert.equal(ov.engine, 'new');
    near(ov.json.accounts.find(a => a.act_id === NORTH).window.spend, b.blended_spend, 'overview');
  });
}

test('the Meta row is the whole account, leads and giveaways included; Meta page spend is not reduced by lead spend', async () => {
  const env = world();
  const from = '2026-01-10', to = '2026-01-11';
  const all = (await get(env, `/pw/api/hub/paid?platform=all&act=${NORTH}&from=${from}&to=${to}`)).json.brands[0];
  const meta = (await get(env, `/pw/api/hub/paid?platform=meta&act=${NORTH}&from=${from}&to=${to}`)).json.brands[0];
  const metaRow = all.rows.find(r => r.id === 'meta').spend;
  near(metaRow, syncOf(5) + syncOf(6), 'Meta row is the sync');
  near(meta.cur.spend, metaRow, 'Meta page spend equals the Meta row');
  near(meta.cur.lead_spend, 2 * LEAD, 'lead spend is a named part');
  near(meta.cur.sales_spend + meta.cur.lead_spend, meta.cur.spend, 'never taken off the headline');
});

test('a day with no Meta sync falls back to the tracker figure and says so', async () => {
  const env = world();
  const b = (await get(env, `/pw/api/hub/paid?platform=all&act=${NORTH}&from=${NO_SYNC}&to=${addDays(NO_SYNC, 1)}`)).json.brands[0];
  assert.equal(b.spend_check.state, 'partial');
  assert.equal(b.spend_check.partial_days, 1);
  const tw = DAYS.slice(3, 5).reduce((s, d, k) => s + trackerDay(3 + k).blendedAds, 0) + 24;
  near(b.spend_check.tracker_blended + 24, tw, 'the tracker figure rides along for the compare page');
});

test('the old profit worker gives the same All channels rows on the same database', async () => {
  const env = world();
  const from = DAYS[0], to = DAYS[6];
  const fresh = (await get(env, `/pw/api/hub/paid?platform=all&act=${NORTH}&from=${from}&to=${to}`)).json.brands[0];
  const acct = env.DB.raw.prepare('SELECT * FROM brand_accounts WHERE act_id = ?').get(NORTH);
  const url = new URL(`https://x.example/api/hub/paid?platform=all&act=${NORTH}&from=${from}&to=${to}`);
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const res = await handleHub({ path: '/api/hub/paid', url, env, json, accountsFor: async () => [acct], windowFor: () => ({ from, to }),
    addDays, localDate: () => to });
  assert.equal(res.status, 200);
  const old = (await res.json()).brands[0];
  near(old.blended_spend, fresh.blended_spend, 'old total');
  for (const r of fresh.rows) if (r.spend != null) near((old.rows.find(x => x.id === r.id) || {}).spend, r.spend, `old ${r.id}`);
});

/* Today: a window that holds today is answered by the old profit worker, whose today row is liveRow (Triple Whale's
   live day plus the Meta sync so far). Its total must be the same rows All channels lists for that day: the Meta sync,
   the tracker's other platforms, the channel only blended knows, then the extra cost added the way the routes add it. */
test("today's live row (the old profit worker) equals the All channels rows for the same day", async () => {
  const env = world();
  const { liveRow } = await import('../../../profit/worker/src/worker.js');
  const d = DAYS[6], i = 6;
  const acct = env.DB.raw.prepare('SELECT * FROM brand_accounts WHERE act_id = ?').get(NORTH);
  const row = await liveRow(env, acct, { date: d, map: trackerDay(i) }, []);
  near(row.meta_spend, syncOf(i), 'the Meta row is the sync, not the tracker figure');
  near(row.spend, syncOf(i) + 60 + 25 + 30, 'the one rule');
  const all = (await get(env, `/pw/api/hub/paid?platform=all&act=${NORTH}&from=${d}&to=${d}`)).json.brands[0];
  near(row.spend + EXTRA.amount, all.blended_spend, 'today matches All channels');
  /* the day with no sync: the tracker's Meta figure, marked partial */
  const gap = await liveRow(env, acct, { date: NO_SYNC, map: trackerDay(3) }, []);
  near(gap.meta_spend, 203, 'no sync: the tracker figure');
  assert.equal(gap.spend_state, 'partial');
});

test('the rule alone: the engine loader and the hand sum give one total', () => {
  const piv = {};
  DAYS.forEach((d, i) => { for (const [m, v] of Object.entries(trackerDay(i))) (piv[m] ??= {})[d] = v; });
  const metaByDate = Object.fromEntries(DAYS.map((d, i) => [d, d === NO_SYNC ? null : syncOf(i)]).filter(([, v]) => v != null));
  const w = spendDays({ piv, metaByDate, expenses: [EXTRA], from: DAYS[0], to: DAYS[6] }).window;
  near(w.total, byHand(DAYS[0], DAYS[6]), 'total');
  near(sumOf(w.rows), w.total, 'rows');
});

/* A lint: the tracker's blended figure is read as spend only by the rule and the files that feed it. A file still on
   NOT_MOVED_YET reads it on its own (each listed in the PR); moving one is done by deleting it here. */
const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const FEEDS_THE_RULE = new Set(['engine/worker/src/numbers/spend.js',
  'account-health/worker/src/alerts.js',      // passes the day's blended figure into spendDay
  'account-health/worker/src/worker.js']);    // spendFor: the total is daySpend, blended only names the case
const NOT_MOVED_YET = new Set(`account-health/worker/src/automations.js account-health/worker/src/checknow.js
account-health/worker/src/lookups.js account-health/worker/src/moved.js account-health/worker/src/strategist.js
engine/worker/src/store/journey.js engine/worker/src/store/queries.js engine/worker/src/store/sales.js
profit/worker/src/hub.js profit/worker/src/worker.js`.split(/\s+/));
const READS_BLENDED = /\.blendedAds\b|\?\.\[?['"]blendedAds|\(\s*['"]blendedAds['"]\s*[,)]|\[\s*['"]blendedAds['"]\s*,\s*['"]spend['"]|metric === ['"]blendedAds['"]/;

function workerFiles() {
  const out = [];
  const walk = rel => {
    for (const e of readdirSync(join(REPO, rel), { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) { if (!['node_modules', 'vendor', 'samples', 'testkit'].includes(e.name)) walk(r); }
      else if (e.name.endsWith('.js')) out.push(r);
    }
  };
  for (const root of ['account-health/worker/src', 'profit/worker/src', 'engine/worker/src']) walk(root);
  return out;
}

test('no worker file reads the tracker blended figure as spend outside the rule, except the ones not moved yet', () => {
  const found = workerFiles().filter(f => READS_BLENDED.test(readFileSync(join(REPO, f), 'utf8')));
  const fresh = found.filter(f => !FEEDS_THE_RULE.has(f) && !NOT_MOVED_YET.has(f));
  assert.deepEqual(fresh, [], 'build spend with spendDay / spendDays / daySpend from engine/worker/src/numbers/spend.js');
  const done = [...NOT_MOVED_YET].filter(f => !found.includes(f));
  assert.deepEqual(done, [], 'these files no longer read blendedAds: take them off NOT_MOVED_YET');
});
