/* Offline checks for THE CLIENT'S DAILY IN LOCUS (dailyview.js, 2026-12-09): GET /api/daily-view/<token>?date= behind
 * profit/v6/report.html?period=daily. The report token resolves to its one brand; a wrong or short token is a 404; today,
 * a future day, a day older than 60 days and a non-date are refused; the answer is a whitelist (no cost, margin, note,
 * Slack id, ad account id or campaign name, whatever the input carries); CAC shows only with new customers; the old
 * signed /d/ link redirects to the report page; dailyPageUrl is the report page; both brandguard copies open the route.
 *   node run-tests.mjs dailyview      (from account-health/worker)
 * Made up brands and numbers only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dailyViewRoute, dailyViewFor, dailyViewJson, checkDailyDate, dailyWindow, DAILY_DAYS, BAD_LINK, NOT_OVER, TOO_OLD, BAD_DATE, NOT_IN } from './src/dailyview.js';
import { CLIENT_RULES as AH_RULES } from './src/brandguard.js';
import { CLIENT_RULES as PROFIT_RULES } from '../../profit/worker/src/brandguard.js';

let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('PASS ', name); }
  catch (e) { failed++; console.log('FAIL ', name, '\n      ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n      ')); }
}
const TOK = '0123456789abcdef0123456789abcdef', OTHER = 'fedcba9876543210fedcba9876543210';
const SECRET = ['act_99887766', 'C0SECRET1', 'U0SECRET2', 'BFCM 2026 | Prospecting', 'Team note: hold', 'margin_pct', 'cm_pct', 'cogs', 'Cole note'];
/* what clientDailyFor(raw) hands over, plus fields that must never leave */
const INPUT = (over = {}) => ({ brand: 'Sample Golf', date: '2026-12-08', today: '2026-12-09', currency: 'USD', goal_mer: 2.5, break_even: 1.8, scope: 'web',
  goal_set: true, day: { sales: 8219, spend: 3000, plan: 4100, spend_plan: 1500, mer: 2.74, new_cust: 40, cm_pct: 0.41, margin_pct: 0.6 },
  week: { from: '2026-12-07', sales: 9000, spend: 6000, plan: 8200, spend_plan: 3000, new_cust: 70 },
  month: { ym: '2026-12', sales: 40000, spend: 20000, plan: 33000, spend_plan: 12000 },
  extra: [{ label: 'Amazon', day: { sales: 284 }, week: { sales: 700 }, month: { sales: 3610 } }],
  changes: ['Budgets: 2 raised. *Main* campaign $1,750 to $2,100 a day.', 'Ads: 3 new loaded.'],
  updates_url: 'https://mobiuslocus.com/profit/?open=adupdates&act=brand_sample',
  act_id: 'act_99887766', slack_channel: 'C0SECRET1', note: 'Cole note: Team note: hold', cogs: 1234, campaign: 'BFCM 2026 | Prospecting', ...over });
const CH = [{ name: 'Meta', spend: 2309, attr: { rev: 6368, orders: 118 }, nc: { rev: 1, orders: 1 }, campaign: 'BFCM 2026 | Prospecting', act: 'act_99887766' },
  { name: 'Google', spend: 255, attr: { rev: 900, orders: 0 } }, { name: 'TikTok', spend: 40, attr: null }];
const deps = (over = {}) => {
  const seen = { brief: [], daily: [] };
  return { seen, d: {
    tokens: async () => ({ [TOK]: { act_id: 'act_old_1', created: '2026-09-01' }, [OTHER]: { act_id: 'brand_other' } }),
    resolveBrandId: async id => (id === 'act_old_1' ? 'brand_sample' : id),
    acctOf: async id => (id === 'brand_sample' ? { act_id: 'brand_sample', name: 'Sample Golf', tz: 'America/New_York', currency: 'USD', slack_channel: 'C0SECRET1' } : null),
    localDate: () => '2026-12-09',
    briefData: async (acct, day) => { seen.brief.push([acct.act_id, day]); return { days: [{ date: day, a: { sales: 8219, spend: 3000 } }] }; },
    clientDailyFor: async (acct, day, data, today) => { seen.daily.push([acct.act_id, day, today]); return INPUT({ date: day, today }); },
    clientChannelsFor: async () => CH,
    ...over } };
};

await check('the window: yesterday back 60 days in the brand\'s own clock; no date = yesterday', () => {
  assert.equal(DAILY_DAYS, 60);
  assert.deepEqual(dailyWindow('2026-12-09'), { latest: '2026-12-08', oldest: '2026-10-10' });
  assert.equal(checkDailyDate(null, '2026-12-09').date, '2026-12-08');
  assert.equal(checkDailyDate('2026-10-10', '2026-12-09').date, '2026-10-10', 'the 60th day opens');
  assert.equal(checkDailyDate('2026-10-09', '2026-12-09').error, TOO_OLD);
  assert.equal(checkDailyDate('2026-12-09', '2026-12-09').error, NOT_OVER, 'today is not over');
  assert.equal(checkDailyDate('2027-01-01', '2026-12-09').error, NOT_OVER, 'the future');
  for (const bad of ['2026-13-01', '2026-02-30', 'yesterday', '20261208', '2026-12-08T00:00']) assert.equal(checkDailyDate(bad, '2026-12-09').error, BAD_DATE, bad);
});

await check('the token resolves to its one brand (old act id included) and reads that day', async () => {
  const { d, seen } = deps();
  const r = await dailyViewRoute(TOK, '2026-12-07', d);
  assert.equal(r.status, 200);
  assert.equal(r.body.brand, 'Sample Golf'); assert.equal(r.body.date, '2026-12-07');
  assert.deepEqual(seen.brief, [['brand_sample', '2026-12-07']]);
  assert.deepEqual(seen.daily, [['brand_sample', '2026-12-07', '2026-12-09']], 'the real today goes in, so an older day is named by its weekday');
  assert.equal(r.body.sections[0].name, 'Monday');
  assert.equal((await dailyViewRoute(TOK, null, d)).body.date, '2026-12-08');
  assert.equal((await dailyViewRoute(TOK, null, d)).body.sections[0].name, 'Yesterday');
});

await check('a wrong, unknown, short or brandless token is a 404 with one plain line; nothing is read', async () => {
  const { d, seen } = deps();
  for (const t of ['ffffffffffffffffffffffffffffffff', '0123', 'NOTHEX0123456789abcd', '', 'constructor', '__proto__', OTHER]) {
    const r = await dailyViewRoute(t, '2026-12-08', d);
    assert.equal(r.status, 404, t); assert.deepEqual(r.body, { error: BAD_LINK }, t);
  }
  assert.deepEqual(seen.brief, []);
});

await check('today, the future, older than 60 days and a bad date are a 400 that names the brand and the latest day', async () => {
  const { d, seen } = deps();
  for (const [day, msg] of [['2026-12-09', NOT_OVER], ['2027-03-01', NOT_OVER], ['2026-09-01', TOO_OLD], ['bad', BAD_DATE]]) {
    const r = await dailyViewRoute(TOK, day, d);
    assert.equal(r.status, 400, day); assert.equal(r.body.error, msg, day);
    assert.equal(r.body.latest, '2026-12-08'); assert.equal(r.body.brand, 'Sample Golf');
  }
  assert.deepEqual(seen.brief, [], 'a refused day costs no read');
  const empty = deps({ briefData: async () => ({ days: [] }) }).d;
  assert.equal((await dailyViewRoute(TOK, '2026-12-08', empty)).body.error, NOT_IN);
});

await check('the answer is a whitelist: no cost, margin, note, Slack id, ad account id or campaign name', async () => {
  const { d } = deps();
  const r = await dailyViewRoute(TOK, '2026-12-08', d);
  const text = JSON.stringify(r.body);
  for (const s of SECRET) assert.ok(!text.includes(s), 'leaked: ' + s);
  assert.deepEqual(Object.keys(r.body).sort(), ['brand', 'break_even', 'changes', 'currency', 'date', 'goal_mer', 'goal_set', 'latest', 'multi', 'oldest', 'platforms', 'scope', 'sections', 'updates_url'].sort());
  for (const s of r.body.sections) assert.deepEqual(Object.keys(s).sort(), ['cac', 'channels', 'from', 'key', 'mer', 'name', 'new_cust', 'plan', 'sales', 'spend', 'spend_plan', 'store', 'to', 'tone'].sort());
  for (const p of r.body.platforms) assert.deepEqual(Object.keys(p).sort(), ['cpa', 'name', 'orders', 'roas', 'sales', 'spend'].sort());
  assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(text), 'no en or em dash');
  assert.ok(!text.includes('*'), 'no Slack bold marks');
});

await check('the numbers: sections, plans, tone, channels, platforms with ROAS and CPA, CAC only with new customers', () => {
  const v = dailyViewJson(INPUT(), CH, { latest: '2026-12-08', oldest: '2026-10-10' });
  const [day, week, month] = v.sections;
  assert.deepEqual(v.sections.map(s => [s.key, s.from, s.to]), [['day', '2026-12-08', '2026-12-08'], ['week', '2026-12-07', '2026-12-08'], ['month', '2026-12-01', '2026-12-08']]);
  assert.equal(day.sales, 8219 + 284, 'total sales = store + Amazon'); assert.equal(day.store, 8219); assert.equal(day.mer, 2.74);
  assert.equal(day.plan, 4100); assert.equal(day.spend_plan, 1500); assert.equal(day.tone, 'good');
  assert.equal(day.new_cust, 40); assert.equal(day.cac, 75);
  assert.equal(week.cac, 6000 / 70);
  assert.equal(month.cac, null, 'no new customers = no CAC'); assert.equal(month.new_cust, null);
  assert.deepEqual(day.channels, [{ label: 'Amazon', sales: 284 }]);
  assert.equal(v.multi, true); assert.equal(v.goal_mer, 2.5); assert.equal(v.break_even, 1.8);
  const [meta, google, tiktok] = v.platforms;
  assert.deepEqual(meta, { name: 'Meta', spend: 2309, sales: 6368, orders: 118, roas: 6368 / 2309, cpa: 2309 / 118 });
  assert.equal(google.cpa, null, 'no orders = no CPA'); assert.equal(google.roas, 900 / 255);
  assert.deepEqual(tiktok, { name: 'TikTok', spend: 40, sales: null, orders: null, roas: null, cpa: null }, 'not synced = spend only');
  assert.deepEqual(v.changes, ['Budgets: 2 raised. Main campaign $1,750 to $2,100 a day.', 'Ads: 3 new loaded.']);
  const solo = dailyViewJson(INPUT({ extra: [] }), []);
  assert.equal(solo.multi, false); assert.deepEqual(solo.sections[0].channels, []); assert.equal(solo.sections[0].sales, 8219);
  const noGoal = dailyViewJson(INPUT({ goal_set: false }), []);
  assert.equal(noGoal.goal_set, false); assert.equal(noGoal.sections[0].plan, null, 'no goal typed = no forecast reaches the client');
  assert.equal(dailyViewJson(INPUT({ updates_url: 'https://evil.example.com/x' }), []).updates_url, null, 'only a Locus link');
});

await check('worker.js: the route is public by token, the old /d/ link redirects, and the Slack button is the report page', () => {
  const src = fs.readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  /* 2026-12-09 (Cole): the button opens Reports > Daily inside the app, never a standalone page */
  assert.match(src, /DAILY_APP_URL = 'https:\/\/mobiuslocus\.com\/profit\/v6\/'/);
  const u = src.slice(src.indexOf('async function dailyPageUrl'), src.indexOf('async function serveDailyPage'));
  assert.match(u, /#\/brand\/\$\{encodeURIComponent\(act\)\}\/reports\/daily\$\{day\}/);
  assert.ok(!u.includes('reportPageUrl') && !u.includes('report.html'), 'not the standalone report page');
  const sr = src.indexOf("path === '/api/daily-view' && request.method === 'GET'");
  assert.ok(sr > 0, 'the signed-in route exists');
  assert.match(src.slice(sr, sr + 400), /dailyViewFor\(acct, url\.searchParams\.get\('date'\), dailyViewDeps\(env\)\)/);
  const i = src.indexOf('async function serveDailyPage');
  const body = src.slice(i, src.indexOf('\n}\n', i));
  assert.ok(body.includes('dailySig(env, act, day)'), 'the signature is still checked before anything');
  assert.ok(/status: 302, headers: \{ Location: await dailyPageUrl\(env, acct\.act_id, day\)/.test(body), 'an old link lands on the new page');
  assert.ok(!body.includes('dailyPageHtml'), 'the hand-made page is no longer served');
  const r = src.indexOf("/^\\/api\\/daily-view\\/([a-f0-9]{16,})$/");
  assert.ok(r > 0 && r < src.indexOf("path.startsWith('/rv/')"), 'next to the other public signed routes');
  assert.match(src.slice(r, r + 400), /dailyViewRoute\(dvm\[1\], url\.searchParams\.get\('date'\), dailyViewDeps\(env\)\)/);
});

await check('both brandguard copies open GET /api/daily-view/<token> for a signed in client, and nothing near it', () => {
  for (const [name, rules] of [['account-health', AH_RULES], ['profit', PROFIT_RULES]]) {
    const hit = (m, p) => rules.find(r => r.m === m && (r.p ? r.p === p : r.re && r.re.test(p)));
    const r = hit('GET', '/api/daily-view/' + TOK);
    assert.ok(r, name); assert.equal(r.act, 'none', name + ': the token names the brand');
    assert.equal(hit('GET', '/api/daily-view/0123'), undefined, name);
    assert.equal(hit('POST', '/api/daily-view/' + TOK), undefined, name + ': GET only');
    assert.equal(hit('GET', '/api/daily-view/' + TOK + '/x'), undefined, name);
  }
});

await check('the signed-in route (Reports > Daily): the brand it is given, the same whitelist, the same refusals', async () => {
  const { d, seen } = deps();
  const acct = await d.acctOf('brand_sample');
  const r = await dailyViewFor(acct, '2026-12-07', d);
  assert.equal(r.status, 200); assert.equal(r.body.brand, 'Sample Golf'); assert.equal(r.body.date, '2026-12-07');
  assert.deepEqual(seen.brief, [['brand_sample', '2026-12-07']]);
  const text = JSON.stringify(r.body);
  for (const x of SECRET) assert.ok(!text.includes(x), 'leaked: ' + x);
  assert.equal((await dailyViewFor(acct, null, d)).body.date, '2026-12-08', 'no date = yesterday');
  assert.equal((await dailyViewFor(acct, '2026-12-09', d)).body.error, NOT_OVER);
  assert.equal((await dailyViewFor(null, '2026-12-08', d)).status, 404);
});

await check('both brandguard copies let a signed-in client name its own brand on GET /api/daily-view (need), GET only', () => {
  for (const [name, rules] of [['account-health', AH_RULES], ['profit', PROFIT_RULES]]) {
    const hit = (m, p) => rules.find(r => r.m === m && (r.p ? r.p === p : r.re && r.re.test(p)));
    const r = hit('GET', '/api/daily-view');
    assert.ok(r, name); assert.equal(r.act, 'need', name + ': a brand must be named and must be theirs');
    assert.equal(hit('POST', '/api/daily-view'), undefined, name + ': GET only');
  }
});

console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
