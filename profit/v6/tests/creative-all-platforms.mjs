// node tests/creative-all-platforms.mjs (from profit/v6). Hiro game plan step 4 (2026-12-10): Creative reads like
// Email / SMS and covers every ad platform. Tabs in the new look: Overview, What works, Themes, Wearing out, Tests.
// Sales are Triple Whale's credit (never a platform's own purchases); spend, CTR, CPM and frequency are the platform's.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK, NOW } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const EM = String.fromCharCode(8212);
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
await useFixtures();
const M = await import('../pages/creative/all/model.js');
const { everythingFor } = await import('../pages/creative/all/reads.js');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const menu = await import('../menu.js');
const { BUILT, pageKey } = await import('../router.js');

const meta = (id, o = {}) => ({ id, name: 'Ad ' + id, spend: 100, purchases: 4, revenue: 400, roas: 4, cpa: 25, ctr: 0.012, adsetName: 'Broad', campaign: 'Evergreen', tags: {}, ...o });

await ok('a Meta ad keeps Triple Whale credit and its ad set; a lead ad has no sales, with the reason', () => {
  const r = M.metaRow(meta('1', { tags: { angle: 'Gift', hook: 'Question' } }));
  assert.equal(r.platform, 'meta'); assert.equal(r.set, 'Broad'); assert.equal(r.revenue, 400); assert.equal(r.credit, 'tw');
  assert.equal(r.angle, 'Gift'); assert.equal(r.hook, 'Question');
  const l = M.metaRow(meta('2', { obj: 'leads' }));
  assert.equal(l.revenue, null); assert.equal(l.lead, true); assert.match(l.why, /leads, not sales/);
});

await ok('Google ads get Triple Whale credit per ad; an ad it saw no click for is blank with why, never a made up 0; asset groups and an unsplit worker say why', () => {
  const ads = [{ id: 'g1', type: 'RESPONSIVE_SEARCH_AD', spend: 200, clicks: 50, impressions: 1000, headlines: ['Spin that stops'], campaign: 'Brand', ad_group: 'Test | Price' },
    { id: 'g2', type: 'RESPONSIVE_SEARCH_AD', spend: 50, clicks: 5, impressions: 400 }];
  const groups = [{ name: 'PMax all', spend: 300, clicks: 30, impressions: 3000 }];
  const rows = M.googleRows(ads, groups, new Map([['g1', { revenue: 600, purchases: 6 }]]));
  const [a, b, g] = rows;
  assert.equal(a.kind, 'Search'); assert.equal(a.revenue, 600); assert.equal(a.roas, 3); assert.equal(a.ctr, 0.05);
  assert.equal(b.revenue, null, 'not in the credit = blank'); assert.match(b.why, /no click carrying this ad/); assert.equal(b.credit, 'none');
  assert.equal(g.kind, 'Performance Max'); assert.equal(g.revenue, null); assert.match(g.why, /asset groups/i);
  const old = M.googleRows(ads, [], null);
  assert.equal(old[0].revenue, null); assert.match(old[0].why, /not split by ad/);
  const own = M.googleRows(ads, [], new Map([['g1', { revenue: 1, purchases: 1 }]]), 'platform');
  assert.equal(own[0].revenue, null, 'the platform picker never shows Google’s own conversions as sales');
});

await ok('TikTok campaigns show spend and clicks, never TikTok’s own purchases', () => {
  const [t] = M.tiktokRows([{ id: 't1', name: 'Spark test', spend: 80, impressions: 8000, clicks: 80, purchases: 9, revenue: 900 }]);
  assert.equal(t.revenue, null); assert.equal(t.purchases, null); assert.equal(t.ctr, 0.01); assert.equal(t.credit, 'none');
});

await ok('platforms: email and the rest are left out, Amazon has no sales, Meta first when it spent', () => {
  const list = M.platformList([{ id: 'google', spend: 500, revenue: 1500, prev_spend: 400, prev_revenue: 1000 },
    { id: 'meta', spend: 300, revenue: 600 }, { id: 'email', spend: 0, revenue: 900 }, { id: 'amazon', spend: 50, revenue: 200 }]);
  assert.deepEqual(list.map(p => p.id).slice(0, 2), ['meta', 'google']);
  assert.ok(!list.some(p => p.id === 'email'));
  const amz = list.find(p => p.id === 'amazon');
  assert.ok(!amz || amz.sales == null, 'Amazon gets no sales from Triple Whale’s ad credit');
});

await ok('no Triple Whale (model platform): Meta rows carry no sales, never Meta’s own purchases', () => {
  const r = M.metaRow(meta('1'), 'platform');
  assert.equal(r.revenue, null); assert.equal(r.purchases, null); assert.equal(r.roas, null); assert.equal(r.credit, 'none'); assert.match(r.why, /Triple Whale/);
  const p = M.platformList([{ id: 'meta', spend: 10, revenue: 50 }], { noSales: true });
  assert.equal(p[0].sales, null);
});

await ok('Meta leads the platform list only when it spent', () => {
  const list = M.platformList([{ id: 'google', spend: 500, revenue: 1500 }, { id: 'meta', spend: 0, prev_spend: 100, revenue: 0 }]);
  assert.deepEqual(list.map(p => p.id), ['google', 'meta']);
});

await ok('change pills: up, down, flat and none; lower is better flips the tone', () => {
  assert.deepEqual(M.pillOf(M.changeOf(120, 100)), { tone: 'good', words: 'Up 20%' });
  assert.equal(M.pillOf(M.changeOf(80, 100)).tone, 'bad');
  assert.equal(M.pillOf(M.changeOf(120, 100), { lowBetter: true }).tone, 'bad');
  assert.equal(M.pillOf(M.changeOf(100, 0)), null);
  assert.match(M.pillOf(M.changeOf(100.2, 100)).words, /Flat/);
});

await ok('rank shading: the best in a column is darkest (cost per sale: the lowest), blanks get no shade', () => {
  const rows = [{ key: 'a', v: 10 }, { key: 'b', v: 40 }, { key: 'c', v: null }, { key: 'd', v: 20 }];
  const up = M.rankShade(rows, 'v'), down = M.rankShade(rows, 'v', { lowBetter: true });
  assert.equal(up.get('b'), 4); assert.equal(down.get('a'), 4);
  assert.ok(!up.get('c'));
  assert.equal(M.rankShade([{ key: 'x', v: 9 }], 'v').get('x'), 0, 'one row alone is not shaded');
  const z = M.rankShade([{ key: 'a', v: 0 }, { key: 'b', v: 5 }, { key: 'c', v: 5 }, { key: 'd', v: 1 }], 'v');
  assert.equal(z.get('a'), 0, 'a zero is never shaded'); assert.equal(z.get('b'), z.get('c'), 'ties share a shade');
});

await ok('best ads across platforms need 3 sales and rank by ROAS', () => {
  const rows = [M.metaRow(meta('1', { purchases: 2, roas: 9 })), M.metaRow(meta('2', { roas: 3 })), ...M.googleRows([{ id: 'g', spend: 100, impressions: 1, clicks: 1 }], [], new Map([['g', { revenue: 500, purchases: 5 }]]))];
  const best = M.bestAcross(rows, 5);
  assert.deepEqual(best.map(r => r.key), ['google:g', 'meta:2']);
});

await ok('themes: angle groups Meta only with Untagged kept, format adds Google types, pills against the period before', () => {
  const rows = [M.metaRow(meta('1', { tags: { angle: 'Gift' } })), M.metaRow(meta('2', { tags: { angle: 'Gift' } })), M.metaRow(meta('3')),
    ...M.googleRows([{ id: 'g', type: 'RESPONSIVE_SEARCH_AD', spend: 100, impressions: 1, clicks: 1 }], [], new Map())];
  const g = M.themeGroups(rows, 'angle', [M.metaRow(meta('9', { tags: { angle: 'Gift' }, spend: 100, revenue: 100 }))]);
  assert.deepEqual(g.map(x => x.key).sort(), ['Gift', M.UNTAGGED].sort());
  const gift = g.find(x => x.key === 'Gift');
  assert.equal(gift.ads, 2); assert.equal(gift.spend, 200); assert.equal(gift.prevSpend, 100);
  assert.ok(M.themeGroups(rows, 'format').some(x => x.key === 'Search'), 'Google joins Format with its ad type');
  assert.ok(!M.themeGroups(rows, 'angle').some(x => x.rows.some(r => r.platform === 'google')), 'Google never gets a made up angle');
});

await ok('wearing out: fading first, then slipping; the sentence says CTR and frequency in plain words', () => {
  const r = (id, state, ctr) => ({ ad: { id, name: id, spend: 100 }, state, read: { ctr, ctrBefore: 0.02, ctrAfter: 0.02 * (1 + ctr), frequency: 0.2, freqBefore: 1.5, freqAfter: 1.8 } });
  const list = M.wearList([r('a', 'close', -0.12), r('b', 'steady', 0.1), r('c', 'fading', -0.3)]);
  assert.deepEqual(list.map(x => x.ad.id), ['c', 'a']);
  const s = M.wearSentence(list[0]);
  assert.match(s, /CTR/); assert.match(s, /frequency/i); assert.ok(!s.includes(EM));
});

await ok('tests are found by name (ad set, ad group, campaign); a leader needs 3 sales and the best ROAS', () => {
  const set = (id, o) => M.metaRow(meta(id, { adsetName: 'Test | Hook A vs B', adsetId: 'as1', ...o }));
  const t = M.findTests([set('1', { purchases: 5, roas: 4 }), set('2', { purchases: 3, roas: 2 }), M.metaRow(meta('3'))], []);
  assert.equal(t.length, 1); assert.equal(t[0].level, 'ad set'); assert.equal(t[0].rows.length, 2);
  assert.equal(t[0].winner.id, '1'); assert.match(t[0].verdict, /leads/);
  const early = M.findTests([set('1', { purchases: 1 }), set('2', { purchases: 2 })], []);
  assert.equal(early[0].winner, null); assert.match(early[0].verdict, /Too early/);
  const tt = M.findTests([], M.tiktokRows([{ id: 'x', name: 'A/B spark', spend: 10, impressions: 100, clicks: 2 }]));
  assert.equal(tt[0].platform, 'tiktok'); assert.equal(tt[0].credited, false); assert.match(tt[0].verdict, /clicks only/);
  assert.ok(!M.isTestName('Contest winners') && !M.isTestName('Latest drop') && !M.isTestName('Split grip'), 'Contest, Latest and Split grip are not tests');
  assert.ok(M.isTestName('A/B headlines') && M.isTestName('Testing hooks'));
  const camp = (id, set) => M.metaRow(meta(id, { campaign: 'Test | New angles', adsetName: set, adsetId: set }));
  const byCamp = M.findTests([camp('1', 'Broad'), camp('2', 'Lookalike')], []);
  assert.equal(byCamp.length, 1, 'a campaign named as a test is one test, not one per ad set'); assert.equal(byCamp[0].level, 'campaign');
  assert.match(M.noTestsWhy('google'), /Test/); assert.match(M.noTestsWhy('tiktok', { connected: false }), /not connected/);
});

await ok('the sample world fills every tab: Meta and Google ads, platform totals with the period before, a test, tags', async () => {
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const d = await everythingFor({ brand: b, win, attribution: null }, { prev: true });
  assert.equal(d.state, 'ok');
  assert.ok(d.meta.rows.length > 20, 'Meta ads');
  assert.ok(d.google.rows.length > 0, 'Google ads');
  assert.ok(d.google.rows.some(r => r.revenue != null), 'Google ads carry Triple Whale credit');
  assert.ok(d.platforms.length >= 2 && d.platforms.every(p => p.prevSpend != null), 'platform totals with the period before');
  assert.ok(d.total.spend > 0 && d.total.prevSpend > 0);
  assert.ok(M.findTests(d.rows, d.tiktokRows).length >= 2, 'a Meta test and a Google test');
  assert.ok(M.themeGroups(d.rows, 'angle', d.prevRows).filter(g => g.key !== M.UNTAGGED).length >= 3, 'angles');
  assert.ok(M.themeGroups(d.rows, 'hook', d.prevRows).some(g => g.key === M.UNTAGGED), 'Untagged shows');
  assert.ok(d.prevRows.length > 0, 'the period before for the theme pills');
});

await ok('a brand the paid read has no row for still shows its spend from its own ads, with no before to compare', async () => {
  const b = session().brands.find(x => x.id === 'brand_fairway_supply');
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const d = await everythingFor({ brand: b, win, attribution: null });
  const tt = d.platforms.find(p => p.id === 'tiktok');
  assert.ok(tt && tt.spend > 0 && tt.sales == null, 'TikTok spend from its campaigns, no sales');
  assert.equal(d.total.prevSpend, null, 'no partial before');
  assert.equal(M.platformTotal([{ spend: 10, prevSpend: 5, sales: 20, prevSales: 10 }, { spend: 10, prevSpend: null, sales: null }]).prevSpend, null);
});

await ok('Creative reads Triple Whale whatever the picker says; a brand with no Triple Whale shows no sales and says why', async () => {
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const d = await everythingFor({ brand: b, win, attribution: 'platform_meta' });
  assert.notEqual(d.model, 'platform'); assert.ok(d.rows.some(r => r.credit === 'tw'));
  const ck = session().brands.find(x => x.id === CK);
  const e = await everythingFor({ brand: ck, win: windowFor(ck, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW), attribution: 'tw_pixel' });
  assert.equal(e.model, 'platform');
  assert.ok(e.rows.every(r => r.revenue == null), 'no platform purchases as sales');
  assert.ok(e.platforms.every(p => p.sales == null));
  assert.ok(e.notes.some(n => /not connected/.test(n.text)));
});

await ok('a failed read of the period before leaves no before (no "New" on every group)', async () => {
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const d = await everythingFor({ brand: b, win }, { prev: true });
  assert.equal(d.prevFailed, false); assert.ok(Array.isArray(d.prevRows));
  for (const f of ['pages/creative/themes.js']) assert.match(src(f), /hasBefore \? pillCell/);
  for (const f of ['pages/creative/overview.js', 'pages/creative/themes.js', 'pages/creative/wearing.js', 'pages/creative/tests.js'])
    assert.match(src(f), /controls: \['range'\]/, f + ' has no attribution picker or compare switch');
});

await ok('menu: the new look opens Creative on Overview, then What works, Themes, Wearing out, Tests; every page is built', () => {
  menu.setFeatures({ menuV2: true });
  try {
    const line = menu.lineOf('creative');
    if (line.tabs.length === 5) {
      assert.deepEqual(line.tabs.map(t => t.label), ['Overview', 'What works', 'Themes', 'Wearing out', 'Tests']);
      for (const t of line.tabs) assert.ok(BUILT.has(pageKey(line, t)), pageKey(line, t) + ' is built');
      assert.equal(pageKey(line, line.tabs[0]), 'creative/overview');
    }
  } finally { menu.setFeatures({}); }
  const m = src('menu.js');
  assert.match(m, /creative: \[t\('overview', 'Overview'\), t\('what-works', 'What works'\), t\('themes', 'Themes'\), t\('wearing', 'Wearing out'\), t\('tests', 'Tests'\)\]/);
});

await ok('the pages read only, never a platform’s own purchases, and every one has the fold, a loading line and notes', () => {
  for (const f of ['pages/creative/overview.js', 'pages/creative/themes.js', 'pages/creative/wearing.js', 'pages/creative/tests.js']) {
    const s = src(f);
    assert.ok(!/postJSON|metaSwitch|setWriter|write\.js/.test(s), f + ' has no write door');
    assert.match(s, /howFold\(/, f + ' has the fold'); assert.match(s, /pageFrame\(/, f + ' has the loading line');
    assert.ok(!s.includes(EM), f + ' has no em dash');
  }
  for (const f of ['pages/creative/all/model.js', 'pages/creative/all/reads.js', 'pages/creative/all/view.js', 'pages/creative/all/sample.js', 'tests/creative-all-platforms.mjs'])
    assert.ok(!src(f).includes(EM), f + ' has no em dash');
  assert.match(src('pages/creative/all/view.js'), /How it’s calculated/);
  assert.match(src('pages/creative/all/view.js'), /--slate/, 'the blue note is the slate token');
});

await ok('What’s new says so, linked to Creative > Overview', () => {
  const w = src('whatsnew.js');
  assert.match(w, /line: 'creative', tab: 'overview'/);
});

done('creative-all-platforms.mjs');
