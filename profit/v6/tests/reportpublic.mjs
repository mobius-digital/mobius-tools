// node tests/reportpublic.mjs (from profit/v6). The client's report page (report.html + pages/reports/public.js): a
// whitelist renderer that is always the client view. A report-view answer stuffed with team fields renders none of
// them; previous: null renders no compare; the Store sales label follows store_scope; the preview bar only on
// preview: true; the same numbers as the Reports page; a bad token; and the page imports none of the banned modules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { publicView, loadPublic, BAD_TOKEN, NET_ERROR, NOT_SENT, NO_REPORT, SIGNED_IN } from '../pages/reports/public.js';
import { fromFrozen } from '../pages/reports/model.js';
import { numText } from '../kit/number.js';
import { ApiError } from '../data.js';

const SECRET = ['Owner Person', 'Actor Person', 'Assignee Person', 'Updater Person', 'BFCM 2026 | Prospecting', 'New people | Advantage+',
  'NL-BF19-THREE-B', 'Raised the budget to $400', 'Talking point: hold budget', 'Team note: client is nervous', 'Harbor & Pine', 'Plan: cut Google',
  'act_secret', 'team@example.com', 'steer words'];
const data = (over = {}) => ({
  period: 'weekly', start: '2026-11-23', end: '2026-11-29', prev_start: '2026-11-16', prev_end: '2026-11-22',
  totals: { days: 7, sales: 12345.67, all_sales: 15000, spend: 4000, mer: 12345.67 / 4000, orders: 120, new_orders: 70, aov: 102.88, ncpa: 4000 / 70, owner: 'Owner Person' },
  previous: { sales: 10000, spend: 4000, mer: 2.5, orders: 100, new_orders: 60, ncpa: 4000 / 60 },
  store_scope: 'web', store_scope_label: 'Online store only',
  chart: [{ date: '2026-11-23', sales: 1500, spend: 500 }, { date: '2026-11-24', sales: 1800, spend: 600, actor: 'Actor Person' }],
  channels: [
    { id: 'meta', label: 'Meta (Harbor & Pine shared)', cur: { spend: 3000, revenue: 7000, roas: 7000 / 3000, source: 'Triple Whale', campaign: 'BFCM 2026 | Prospecting' } },
    { id: 'google', label: 'Google', cur: { spend: 1000, revenue: 900, roas: 0.9, source: 'Google-reported' } },
  ],
  ads: { top: [{ ad_id: 'a1', name: 'NL-BF19-THREE-B', headline: 'The putter that fixes your stroke', spend: 1200, video: true, thumb: 'https://example.com/a.jpg',
    campaign: 'BFCM 2026 | Prospecting', adset: 'New people | Advantage+', assignee: 'Assignee Person' }] },
  attr: { ads: { lastPlatformClick: { a1: { revenue: 3000 } } } },
  changes: { notable: [{ summary: 'Raised the budget to $400', actor: 'Actor Person' }] },
  points: { points: [{ line: 'Talking point: hold budget' }] }, team_view: 'Team note: client is nervous', plan: 'Plan: cut Google',
  account: { act_id: 'act_secret', name: 'Northlake Golf' }, updated_by: 'Updater Person', steer: 'steer words',
  this_week: ['Gift guide ads go live Thursday.'], need_from_you: [{ text: 'The shipping cutoff date.', asked: '2026-11-25', owner: 'Owner Person' }],
  ...over,
});
const answer = (over = {}, rep = {}) => ({ share: true, preview: false, account: { name: 'Northlake Golf', currency: 'USD', owner: 'Owner Person' },
  reports: [{ period: 'weekly', period_start: '2026-11-23', period_end: '2026-11-29', status: 'sent', sent_at: '2026-11-30T16:00:00Z', approved_by: 'team@example.com' },
    { period: 'weekly', period_start: '2026-11-16', period_end: '2026-11-22', status: 'draft' }],
  report: { period: 'weekly', start: '2026-11-23', end: '2026-11-29', sent_at: '2026-11-30T16:00:00Z', summary: 'A good week.\nNext: more of what works.', approved_by: 'team@example.com', data: data(over), preview: false, ...rep } });

await ok('a report-view answer stuffed with team fields renders none of them', () => {
  const v = publicView(answer());
  const text = JSON.stringify(v);
  for (const s of SECRET) assert.ok(!text.includes(s), 'leaked: ' + s);
  assert.equal(v.ads[0].title, 'The putter that fixes your stroke', 'an ad is named by what it shows, never its internal name');
  assert.deepEqual(v.platforms.map(p => p.label), ['Meta', 'Google'], 'platform names are our own words, not the stored label');
  assert.equal(v.platforms[1].roas, null, 'a platform\'s own ROAS is never printed'); assert.equal(v.platforms[1].note, 'Sales not credited yet');
  assert.deepEqual(v.needFromYou, ['The shipping cutoff date.']);
  assert.equal(v.earlier.length, 1, 'a client sees sent reports only in the list');
});

await ok('previous: null renders no compare chip and says why; a full report compares', () => {
  const none = publicView(answer({ previous: null, previous_note: 'No compare: the earlier period was counted on every channel.' }));
  assert.ok(none.tiles.every(t => t.change === null));
  assert.equal(none.noCompare, 'No compare: the earlier period was counted on every channel.');
  const full = publicView(answer());
  assert.equal(full.tiles[0].change.text, '+23% on last week');
  assert.equal(full.noCompare, null);
});

await ok('the Store sales label follows store_scope', () => {
  const web = publicView(answer());
  assert.equal(web.tiles[0].label, 'Online store sales'); assert.equal(web.tiles[0].sub, 'Online store only'); assert.equal(web.scope, 'Online store only');
  assert.match(web.foot, /online store only/);
  const all = publicView(answer({ store_scope: 'all' }));
  assert.equal(all.tiles[0].label, 'Store sales'); assert.equal(all.tiles[0].sub, 'All channels');
  const old = publicView(answer({ store_scope: undefined, store_scope_label: undefined }));
  assert.equal(old.tiles[0].sub, 'All channels', 'a report from before the split counts every channel');
});

await ok('the preview bar only on preview: true; drafts in the list only for a signed in team member', () => {
  assert.equal(publicView(answer()).preview, false);
  const pv = publicView({ ...answer({}, { preview: true }), preview: true });
  assert.equal(pv.preview, true);
  assert.equal(pv.earlier.length, 2); assert.match(pv.earlier[1].label, /not sent yet/);
});

await ok('the same five numbers as the Reports page (fromFrozen through the one number rule), to the cent', () => {
  const d = data(), f = fromFrozen(d), v = publicView(answer());
  const want = [numText(f.store.value, 'money'), numText(f.spend.value, 'money'), numText(f.mer.value, 'ratio'), numText(f.nc.value, 'count'), numText(f.ncCost.value, 'money')];
  assert.deepEqual(v.tiles.map(t => t.value), want);
  assert.equal(v.tiles[0].value, '$12,346'); assert.equal(v.tiles[2].value, '3.09x'); assert.equal(v.tiles[4].value, '$57.14');
});

await ok('a bad token, a dead link and a network error each get one plain line', async () => {
  const qs = s => new URLSearchParams(s);
  assert.deepEqual((await loadPublic(qs('t=nope'), { reader: async () => { throw new Error('should not read'); } })).gate.text, BAD_TOKEN);
  assert.deepEqual((await loadPublic(qs(''), { reader: async () => ({}) })).gate.text, BAD_TOKEN);
  const dead = await loadPublic(qs('t=0123456789abcdef0123'), { reader: async () => { throw new ApiError('This report link is no longer valid.', 404); } });
  assert.equal(dead.gate.text, BAD_TOKEN);
  const held = await loadPublic(qs('t=0123456789abcdef0123'), { reader: async () => { throw new ApiError('Finish setting up first.', 403); } });
  assert.equal(held.gate.text, SIGNED_IN, 'R2-4: a refused login is told why, never a network error');
  const net = await loadPublic(qs('t=0123456789abcdef0123'), { reader: async () => { throw new TypeError('Failed to fetch'); } });
  assert.equal(net.gate.text, NET_ERROR);
  let asked = null;
  const got = await loadPublic(qs('t=0123456789abcdef0123&period=weekly&start=2026-11-23'), { reader: async (p, o) => { asked = [p, o.worker]; return answer(); } });
  assert.deepEqual(asked, ['/api/report-view/0123456789abcdef0123?period=weekly&start=2026-11-23', 'profit']);
  assert.ok(got.answer.report);
  assert.equal(publicView({ account: { name: 'Northlake Golf' }, reports: [], report: null }).state, 'none', 'no sent report yet');
});

await ok('public.js and report.html import none of the banned modules, and never ask for team-only reads', () => {
  const BANNED = ['session.js', 'router.js', 'shell.js', 'write.js', 'kit/blocks.js', 'panel.js', 'reads.js'];
  for (const f of ['../pages/reports/public.js', '../pages/reports/publicdaily.js', '../report.html']) {
    const src = fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    const imports = [...src.matchAll(/import\s[^;]*?from\s+'([^']+)'/g)].map(m => m[1]);
    for (const b of BANNED) assert.ok(!imports.some(i => i.endsWith('/' + b) || i === './' + b), `${f} imports ${b}`);
    assert.ok(!/report-read|notConnected/.test(src), f + ' names no team-only read');
  }
  const v5 = fs.readFileSync(new URL('../../v5/report.html', import.meta.url), 'utf8');
  assert.match(v5, /location\.replace\('\.\.\/v6\/report\.html' \+ location\.search/);
  assert.match(v5, /<a id="go" href="\.\.\/v6\/report\.html">/);
});

await ok('review S3: a period that is not sent still lists the client\'s sent reports, with a plain line', () => {
  const a = { account: { name: 'Northlake Golf' }, preview: false, report: null,
    reports: [{ period: 'weekly', period_start: '2026-11-16', period_end: '2026-11-22', status: 'sent', sent_at: '2026-11-23T16:00:00Z' }] };
  const v = publicView(a, { asked: true, linkOf: x => '?t=x&start=' + x.period_start });
  assert.equal(v.state, 'none'); assert.equal(v.note, NOT_SENT); assert.equal(v.earlier.length, 1);
  assert.equal(v.earlier[0].href, '?t=x&start=2026-11-16');
  const first = publicView({ ...a, reports: [] }, { asked: true });
  assert.equal(first.note, NO_REPORT, 'no sent report at all: the first one is on its way');
});

await ok('report builder: no layout = the sections as before; a layout reorders; private or page-only blocks never print', async () => {
  const { DEFAULT_ORDER } = await import('../kit/blocks-catalog.js');
  assert.deepEqual(publicView(answer()).order, [...DEFAULT_ORDER.link], 'Summary, The numbers, By platform, Day by day, Best ads, This week');
  assert.deepEqual(DEFAULT_ORDER.link, ['read', 'numbers', 'by_platform', 'day_by_day', 'best_ads', 'plan']);
  assert.deepEqual(publicView(answer({ layout: { v: 1, order: ['numbers', 'best_ads', 'read'] } })).order, ['numbers', 'read', 'best_ads']);
  const forged = publicView(answer({ layout: { v: 1, id: 'db_9999999999', name: 'Secret layout', order: ['agency_margin', 'note', 'changes', 'month_pace', 'store_strip'] } }));
  assert.deepEqual(forged.order, [...DEFAULT_ORDER.link], 'nothing a client may see: today\'s order');
  assert.ok(!JSON.stringify(forged).includes('db_9999999999') && !JSON.stringify(forged).includes('Secret layout'));
  const src = fs.readFileSync(new URL('../pages/reports/public.js', import.meta.url), 'utf8');
  assert.ok(/import \{ layoutOrder \} from '\.\.\/\.\.\/kit\/blocks-catalog\.js'/.test(src), 'the catalog is the only new import');
  assert.ok(/layoutOrder\(\{ order: Array\.isArray\(v\.order\) \? v\.order : \[\] \}, 'link', \{ client: true \}\)/.test(src), 'the renderer filters the order once more');
});
/* ---- the daily (period=daily, publicdaily.js, 2026-12-09) ---- */
const { dailyView, vsForecast, sampleDaily } = await import('../pages/reports/publicdaily.js');
const DAILY = (over = {}) => ({ brand: 'Northlake Golf', date: '2026-12-08', currency: 'USD', latest: '2026-12-08', oldest: '2026-10-10', scope: 'web', multi: true,
  goal_mer: 2.5, break_even: 1.6, goal_set: true,
  sections: [
    { key: 'day', name: 'Yesterday', from: '2026-12-08', to: '2026-12-08', sales: 9840, store: 8215, spend: 3120, mer: 8215 / 3120, tone: 'good', plan: 9100, spend_plan: 3300, new_cust: 41, cac: 3120 / 41, channels: [{ label: 'Amazon', sales: 1310 }, { label: 'TikTok Shop', sales: 315 }] },
    { key: 'week', name: 'Week to date', from: '2026-12-07', to: '2026-12-08', sales: 19000, store: 16000, spend: 6000, mer: 16000 / 6000, tone: 'good', plan: 18000, spend_plan: 6600, new_cust: null, cac: null, channels: [{ label: 'Amazon', sales: 2600 }, { label: 'TikTok Shop', sales: 400 }] },
    { key: 'month', name: 'December so far', from: '2026-12-01', to: '2026-12-08', sales: 70000, store: 60000, spend: 30000, mer: 2, tone: 'warn', plan: 80000, spend_plan: 26000, new_cust: 300, cac: 100, channels: [{ label: 'Amazon', sales: 8000 }] }],
  platforms: [{ name: 'Meta', spend: 2410, sales: 6020, orders: 52, roas: 6020 / 2410, cpa: 2410 / 52 }, { name: 'TikTok', spend: 70, sales: null, orders: null, roas: null, cpa: null }],
  changes: ['Budgets: 2 raised. *Gift guide* $300 to $400 a day.'], updates_url: 'https://mobiuslocus.com/profit/?open=adupdates&act=brand_northlake_golf',
  ...over });

await ok('daily: the day\'s four numbers each carry their forecast or goal; week and month follow; nothing invented', () => {
  const v = dailyView(DAILY(), { dayHref: d => '?d=' + d, allHref: '?all' });
  assert.equal(v.state, 'ok'); assert.equal(v.title, 'Daily report, Tuesday, December 8');
  assert.equal(v.meta, 'Goal 2.50x Store MER, break-even 1.60x. Prepared by Mobius Digital.');
  assert.deepEqual(v.lead.tiles.map(t => [t.label, t.value]), [['Total sales', '$9,840'], ['Ad spend', '$3,120'], ['Store MER', '2.63x'], ['Cost per new customer', '$76.10']]);
  assert.deepEqual(v.lead.tiles[0].sub, ['Forecast $9,100', 'Online store $8,215']);
  assert.deepEqual(v.lead.tiles[0].change, { text: '8% over forecast', tone: 'up' });
  assert.deepEqual(v.lead.tiles[1].change, { text: '5% under forecast', tone: 'flat' }, 'spend is never colored good or bad');
  assert.deepEqual(v.lead.tiles[2].change, { text: 'At or above goal', tone: 'up' }); assert.deepEqual(v.lead.tiles[2].sub, ['Goal 2.50x']);
  assert.deepEqual(v.lead.tiles[3].sub, ['41 new customers']);
  assert.deepEqual(v.periods.map(p => [p.name, p.dates, p.tiles.length]), [['Week to date', 'Dec 7 to 8', 3], ['December so far', 'Dec 1 to 8', 4]], 'no CAC without new customers');
  assert.deepEqual(v.periods[1].tiles[2].change, { text: 'Under goal, above break-even', tone: 'warn' });
  assert.deepEqual(v.channels.heads, ['Yesterday', 'Week', 'Dec']);
  assert.deepEqual(v.channels.rows.map(r => [r.label, r.cells[0]]), [['Online store', '$8,215'], ['Amazon', '$1,310'], ['TikTok Shop', '$315'], ['Total', '$9,840']]);
  assert.equal(v.channels.rows[2].cells[2], '$0', 'a channel with no sales that month reads $0');
  assert.deepEqual(v.platforms[0], { label: 'Meta', spend: '$2,410', sales: '$6,020', roas: '2.50x', cpa: '$46.35', orders: '52', note: null });
  assert.equal(v.platforms[1].note, 'Sales not credited yet'); assert.equal(v.platforms[1].sales, null);
  assert.deepEqual(v.changes, { title: 'What we changed yesterday', lines: ['Budgets: 2 raised. Gift guide $300 to $400 a day.'], href: 'https://mobiuslocus.com/profit/?open=adupdates&act=brand_northlake_golf' });
  assert.deepEqual(v.nav.map(x => x.href), ['?d=2026-12-07', '?all'], 'no day after the latest');
  assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(JSON.stringify(v)), 'no en or em dash');
});

await ok('daily: one-channel brand, an older day, no goal, a forged link, an empty answer', () => {
  const solo = dailyView(DAILY({ multi: false, date: '2026-12-01', sections: DAILY().sections.map(s => ({ ...s, name: s.key === 'day' ? 'Tuesday' : s.name, channels: [] })) }), { dayHref: d => d });
  assert.equal(solo.lead.tiles[0].label, 'Online store sales'); assert.equal(solo.channels, null);
  assert.equal(solo.changes.title, 'What we changed on Tue, Dec 1');
  assert.deepEqual(solo.nav.map(x => x.href), ['2026-11-30', '2026-12-02', '#']);
  const all = dailyView(DAILY({ multi: false, scope: 'all' }));
  assert.equal(all.lead.tiles[0].label, 'Store sales'); assert.match(all.foot, /^Store MER is store sales/);
  const noGoal = dailyView(DAILY({ goal_set: false, goal_mer: null, sections: [{ ...DAILY().sections[0], plan: null, spend_plan: null, tone: null }] }));
  assert.equal(noGoal.meta, 'No goal set for December. Prepared by Mobius Digital.');
  assert.equal(noGoal.lead.tiles[0].change, null); assert.equal(noGoal.lead.tiles[2].change, null); assert.deepEqual(noGoal.lead.tiles[1].sub, ['Every ad platform']);
  assert.equal(dailyView(DAILY({ updates_url: 'javascript:alert(1)' })).changes.href, null);
  assert.equal(dailyView({ brand: 'X' }).state, 'none'); assert.equal(dailyView(null).state, 'none');
  assert.equal(vsForecast(100, 100).text, 'On forecast'); assert.equal(vsForecast(100, 0), null); assert.equal(vsForecast(null, 5), null);
  const extra = dailyView(DAILY({ act_id: 'act_secret', slack_channel: 'C0SECRET', note: 'Team note: client is nervous', sections: DAILY().sections.map(s => ({ ...s, cm_pct: 0.4, campaign: 'BFCM 2026 | Prospecting' })) }));
  const text = JSON.stringify(extra);
  for (const s of ['act_secret', 'C0SECRET', 'Team note', 'BFCM 2026', 'cm_pct']) assert.ok(!text.includes(s), 'leaked: ' + s);
});

await ok('daily: the address reads /api/daily-view; a bad token, a refused day and a network error each get a plain gate', async () => {
  const qs = s => new URLSearchParams(s);
  let asked = null;
  const got = await loadPublic(qs('t=0123456789abcdef0123&period=daily&start=2026-12-08'), { reader: async (p, o) => { asked = [p, o.worker]; return DAILY(); } });
  assert.deepEqual(asked, ['/api/daily-view/0123456789abcdef0123?date=2026-12-08', 'profit']); assert.equal(got.daily.brand, 'Northlake Golf');
  await loadPublic(qs('t=0123456789abcdef0123&period=daily'), { reader: async p => { asked = p; return DAILY(); } });
  assert.equal(asked, '/api/daily-view/0123456789abcdef0123', 'no start = the latest day');
  await loadPublic(qs('t=0123456789abcdef0123&period=daily&start=../../x'), { reader: async p => { asked = p; return DAILY(); } });
  assert.equal(asked, '/api/daily-view/0123456789abcdef0123?date=bad', 'a bad start never reaches the path');
  assert.equal((await loadPublic(qs('t=nope&period=daily'), { reader: async () => { throw new Error('should not read'); } })).gate.text, BAD_TOKEN);
  assert.equal((await loadPublic(qs('t=0123456789abcdef0123&period=daily'), { reader: async () => { throw new ApiError('This report link is no longer valid.', 404); } })).gate.text, BAD_TOKEN);
  const old = await loadPublic(qs('t=0123456789abcdef0123&period=daily&start=2026-01-01'), { reader: async () => { throw new ApiError('Daily numbers go back 60 days.', 400, { error: 'Daily numbers go back 60 days.', latest: '2026-12-08' }); } });
  assert.equal(old.gate.text, 'Daily numbers go back 60 days.'); assert.equal(old.latest, '2026-12-08'); assert.equal(old.dayGate, true);
  assert.equal((await loadPublic(qs('t=0123456789abcdef0123&period=daily'), { reader: async () => { throw new ApiError('x', 403); } })).gate.text, SIGNED_IN);
  assert.equal((await loadPublic(qs('t=0123456789abcdef0123&period=daily'), { reader: async () => { throw new TypeError('Failed to fetch'); } })).gate.text, NET_ERROR);
  const s = await loadPublic(qs('sample=1&period=daily&start=2026-12-03'), { reader: async () => { throw new Error('no network'); } });
  assert.equal(s.daily.date, '2026-12-03'); assert.equal(dailyView(sampleDaily(qs('sample=1&period=daily'))).state, 'ok');
});
done('reportpublic');
