// node tests/metrics.mjs (from profit/v6). The metrics layer on the sample fixtures.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL, CK, NOW } from './_fixtures.mjs';
import * as M from '../metrics.js';
import { windowFor } from '../window.js';
import { session } from '../session.js';
import { CATALOG } from '../defs.js';

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);
const ck = () => session().brands.find(b => b.id === CK);
const W = () => windowFor(nl(), { preset: '7d' }, NOW);
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg}: ${a} vs ${b}`);
const sumRows = bd => bd.rows.reduce((t, r) => t + (r.negative ? -r.value : r.value), 0);

await ok('the window is Nov 21 to 27', () => { const w = W(); assert.equal(w.from, '2026-11-21'); assert.equal(w.to, '2026-11-27'); assert.equal(w.dates, 'Nov 21 to 27'); });

await ok('every catalog metric returns source, window and (asOf or a non-ok state)', async () => {
  for (const b of session().brands) {
    const list = await M.metrics(Object.keys(CATALOG), b, W(), { compare: 'previous' });
    for (const m of list) {
      assert.ok(m.source && m.source.id && m.source.name, `${b.name} ${m.key} has a source`);
      assert.ok(m.window && m.window.from && m.window.to && m.window.label, `${b.name} ${m.key} has a window`);
      assert.ok(m.asOf || m.state !== 'ok', `${b.name} ${m.key} has asOf or a state (${m.state})`);
      assert.ok(m.definition && 'text' in m.definition, `${m.key} has a definition`);
      assert.ok(m.value === null || typeof m.value === 'number', `${m.key} value is a number or null`);
      if (m.value === null) assert.notEqual(m.state, 'ok', `${b.name} ${m.key} null value has a state`);
    }
  }
});

await ok('spend is never Triple Whale', async () => {
  for (const b of session().brands) {
    for (const k of ['ad_spend', 'meta_spend', 'google_spend', 'tiktok_spend']) {
      const m = await M.metric(k, b, W());
      assert.notEqual(m.source && m.source.id, 'triple_whale', `${b.name} ${k}`);
      for (const r of (m.breakdown && m.breakdown.rows) || []) {
        if (['meta', 'google', 'tiktok'].includes(r.id)) assert.equal(r.source.id, r.id, `${b.name} ${k} row ${r.id} is its platform`);
      }
    }
  }
});

await ok('platform rows sum to ad spend (Northlake: 25,000)', async () => {
  const m = await M.adSpend(nl(), W());
  assert.equal(m.value, 25000);
  assert.equal(m.breakdown.kind, 'sum');
  close(sumRows(m.breakdown), m.value, 'rows');
  assert.deepEqual(m.breakdown.rows.map(r => r.id), ['meta', 'google', 'extra']);
  const meta = m.breakdown.rows.find(r => r.id === 'meta');
  close(meta.children.reduce((t, r) => t + r.value, 0), meta.value, 'Meta children');
  assert.equal(m.stateNote, null, 'store spend agrees with the platforms');
});

await ok('campaign rows sum to credited sales, with the remainder row', async () => {
  const m = await M.creditedSales(nl(), 'meta', W(), { model: 'tw_pixel' });
  assert.equal(m.value, 48800);
  assert.equal(m.source.id, 'triple_whale');
  close(sumRows(m.breakdown), m.value, 'rows');
  assert.ok(m.breakdown.rows.some(r => r.label === 'Ads now off or not matched'));
  assert.deepEqual(m.ordersRoute, { brandId: NL, from: '2026-11-21', to: '2026-11-27', model: 'lastPlatformClick', by: 'platform', id: 'meta' });
});

await ok('store MER equals sales over spend', async () => {
  const [s, a, mer] = await Promise.all([M.storeSales(nl(), W()), M.adSpend(nl(), W()), M.storeMer(nl(), W())]);
  assert.equal(s.value, 90500);
  close(mer.value, s.value / a.value, 'MER');
  assert.equal(mer.source.id, 'app');
  assert.equal(mer.breakdown.kind, 'formula');
  assert.deepEqual(mer.breakdown.rows.map(r => r.source.id), ['shopify', 'mixed']);
  assert.equal(s.source.id, 'shopify');
});

await ok('the attribution picker changes ROAS and not spend', async () => {
  const [r1, r2, s1, s2] = await Promise.all([
    M.roas(nl(), 'meta', W(), { model: 'tw_pixel' }), M.roas(nl(), 'meta', W(), { model: 'platform' }),
    M.platformSpend(nl(), 'meta', W(), { model: 'tw_pixel' }), M.platformSpend(nl(), 'meta', W(), { model: 'platform' }),
  ]);
  assert.notEqual(r1.value, r2.value);
  close(r1.value, 48800 / 18000, 'TW ROAS, sales campaigns only'); close(r2.value, 56200 / 18000, 'platform ROAS');
  assert.equal(r1.attribution, 'tw_pixel'); assert.equal(r2.attribution, 'platform');
  assert.equal(s1.value, s2.value); assert.equal(s1.source.id, 'meta');
  assert.equal(r1.breakdown.rows[0].source.id, 'triple_whale'); assert.equal(r2.breakdown.rows[0].source.id, 'meta');
  assert.equal(r1.breakdown.rows[1].source.id, 'meta');
});

await ok('the orders behind one ad add up to its credited sales', async () => {
  const t = await M.adsTable(nl(), 'meta', W(), { model: 'tw_pixel' });
  const ad = t.campaigns[0].children[0].children.find(a => a.id === 'ad_nl_101');
  const o = await M.ordersBehind(ad.ordersRoute);
  close(o.orders.reduce((s, x) => s + x.total, 0), ad.revenue, 'orders');
  close(t.campaigns.reduce((s, c) => s + c.spend, 0), t.total.spend, 'campaigns sum to the platform total');
});

await ok('a brand with no Triple Whale: TW models are not connected, the platform model answers', async () => {
  const a = await M.roas(ck(), 'meta', W(), { model: 'tw_pixel' });
  assert.equal(a.state, 'not_connected'); assert.equal(a.value, null);
  const b = await M.roas(ck(), 'meta', W(), { model: 'platform' });
  assert.ok(b.value > 0);
  const s = await M.storeSales(ck(), W());
  assert.equal(s.state, 'pending'); assert.match(s.stateNote, /2 of 7 days/);
  const g = await M.platformSpend(ck(), 'google', W());
  assert.equal(g.state, 'not_connected');
});

await ok('compare is the same length, from the prev block', async () => {
  const m = await M.storeSales(nl(), W(), { compare: 'previous' });
  assert.equal(m.compare.window.days, 7); assert.equal(m.compare.window.to, '2026-11-20');
  assert.equal(m.compare.value, 81200); assert.equal(m.compare.better, true);
  const sp = await M.adSpend(nl(), W(), { compare: 'previous' });
  assert.equal(sp.compare.better, null, 'spend up is not good or bad');
});

await ok('all brands sums the overview, rows are the brands', async () => {
  const m = await M.storeSales('all', W());
  assert.equal(m.brandId, 'all');
  assert.equal(m.breakdown.rows.length, 7);
  close(sumRows(m.breakdown), m.value, 'brands');
});

await ok('changes fold the echo', async () => {
  const c = await M.changes(nl(), { ...W(), from: '2026-11-20', to: '2026-11-28' });
  assert.equal(c.counts.total, 3); assert.equal(c.counts.folded, 1);
  const b = c.rows.find(r => r.objectId === 'cmp_nl_bfcm');
  assert.equal(b.actor, 'Sam Rivera'); assert.equal(b.folded, 1);
});

await ok('a failed read is an error state, never a number', async () => {
  await useFixtures({ client: new Error('worker down') });
  const m = await M.storeSales(nl(), W());
  assert.equal(m.state, 'error'); assert.equal(m.value, null); assert.match(m.stateNote, /worker down/);
  await useFixtures();
});

await ok('real /api/brands shape: connection objects, google_ads, disconnected rows', async () => {
  const { setSession, brandOf } = await import('../session.js');
  const real = { id: 'brand_x', slug: 'x', name: 'X', status: 'active', tz: 'America/Chicago', currency: 'USD', target_roas: 2.5,
    connections: [{ id: 'meta:act_1', brand_id: 'brand_x', kind: 'meta', status: 'connected' }, { id: 'g:1', brand_id: 'brand_x', kind: 'google_ads', status: 'connected' },
      { id: 'tw:1', brand_id: 'brand_x', kind: 'triple_whale', status: 'connected' }, { id: 't:1', brand_id: 'brand_x', kind: 'tiktok', status: 'disconnected' }, { id: 'a:1', brand_id: 'brand_x', kind: 'asana', status: 'connected' }] };
  assert.deepEqual(brandOf(real).connections, ['meta', 'google', 'triple_whale']);
  const before = session().brands;
  setSession({ brands: [real] });
  assert.deepEqual(session().brands[0].connections, ['meta', 'google', 'triple_whale']);
  setSession({ brands: before });
});
await ok('a day absent from rows is a missing day (pending), today excluded', async () => {
  await useFixtures({ client: j => ({ ...j, rows: j.rows.filter(r => r.date !== '2026-11-24') }) });
  const m = await M.storeSales(nl(), W());
  assert.equal(m.state, 'pending'); assert.match(m.stateNote, /1 of 7 days/);
  await useFixtures();
});
await ok('lead campaigns split out by obj, not Meta\u2019s raw objective', async () => {
  const m = await M.platformSpend(nl(), 'meta', W());
  const leads = m.breakdown.rows.find(r => r.id === 'lead_ads');
  assert.ok(leads.children.some(c => c.id === 'cmp_nl_lead'), 'the lead campaign sits under Lead ads');
  assert.ok(!leads.children.some(c => c.id === 'other'));
});
await ok('the platform model sends model=platform; ad set names read from the adset object', async () => {
  const { calls: log } = await import('./_fixtures.mjs');
  await M.roas(nl(), 'meta', W(), { model: 'platform' });
  assert.ok(log.some(x => /hub\/paid.*model=platform/.test(x)));
  const ads = await M.ads(nl(), W());
  assert.equal(typeof ads[0].adsetName, 'string');
});
await ok('our own models (own tracking PR 4): offered only with lc_from, they move ROAS and never spend', async () => {
  const S = await import('../sources.js');
  const ids = b => S.pickerModels('meta', b).map(r => r.id);
  assert.ok(!ids(nl()).includes('lc_last'), 'hidden for a brand with no lc: rows');
  assert.ok(!ids(null).includes('lc_last'));
  const withLc = ids({ ...nl(), lc_from: '2026-11-20' });
  assert.ok(withLc.includes('lc_last') && withLc.includes('lc_first'));
  assert.ok(withLc.indexOf('lc_first') > withLc.indexOf('tw_triple_views') && withLc.indexOf('lc_last') < withLc.indexOf('platform'), 'after Triple Whale, before the platforms');
  assert.equal(S.modelOf('lc_last').send, 'lc:lastPlatformClick'); assert.equal(S.modelOf('lc_first').send, 'lc:fullFirstClick');
  const { calls: log } = await import('./_fixtures.mjs');
  const before = log.length;
  const r = await M.roas(nl(), 'meta', W(), { model: 'lc_last' });
  assert.ok(log.slice(before).some(x => /hub\/paid.*model=lc:lastPlatformClick/.test(x)), 'ROAS asks for the lc: model');
  const sp = await M.platformSpend(nl(), 'meta', W(), { model: 'lc_last' });
  const tw = await M.platformSpend(nl(), 'meta', W());
  assert.equal(sp.value, tw.value, 'spend is the same under every model');
  assert.ok(r && 'value' in r);
  /* review 2: credited sales under our own model are sourced to the app, never to the platform's own count */
  const cs = await M.creditedSales(nl(), 'meta', W(), { model: 'lc_last' });
  assert.equal(cs.source.id, 'app'); assert.ok(!/own count/.test(cs.source.name + ' ' + (cs.source.note || '')));
  assert.equal((await M.creditedSales(nl(), 'meta', W(), { model: 'platform' })).source.id, 'meta');
  assert.equal((await M.creditedSales(nl(), 'meta', W(), { model: 'tw_pixel' })).source.id, 'triple_whale');
  assert.equal(S.pixelModel(S.modelOf('lc_first')), true); assert.equal(S.pixelModel(S.modelOf('platform')), false);
  assert.equal(S.creditSource(S.modelOf('lc_last'), 'meta', 'Meta').id, 'app');
});
await ok('review R2-1: no .tw branch in v6 outside sources.js that does not also ask about our own lc models', async () => {
  const fs = await import('node:fs'); const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  /* Allowed: the orders drill and the "No Triple Whale" refusal are Triple Whale only; SRC.tw and m.tw.error are not models. */
  const ALLOWED = /ordersRoute|has\(b, 'triple_whale'\)|SRC\.tw\b|\.tw\.error/;
  const bad = [];
  const walk = d => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n);
    if (fs.statSync(p).isDirectory()) { if (n !== 'tests' && n !== 'node_modules') walk(p); continue; }
    if (!n.endsWith('.js') || p === path.join(root, 'sources.js')) continue;
    fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach((l, i) => {
      if (/\.tw\b/.test(l) && !/\.lc\b|pixelModel|creditSource/.test(l) && !ALLOWED.test(l)) {
        const prev = fs.readFileSync(p, 'utf8').split(/\r?\n/).slice(Math.max(0, i - 3), i).join(' ');
        if (!/\.lc\b/.test(prev)) bad.push(path.relative(root, p) + ':' + (i + 1));
      }
    }); } };
  walk(root);
  assert.deepEqual(bad, []);
  const S = await import('../sources.js');
  const ids = b => S.modelsFor(b).models.map(m => m.id);
  assert.ok(!ids({ connections: ['meta'] }).includes('lc_last')); assert.ok(ids({ connections: ['meta'], lc_from: '2026-11-20' }).includes('lc_last'));
  assert.ok(!ids({ connections: ['meta', 'triple_whale'] }).includes('lc_first')); assert.ok(ids({ connections: ['triple_whale'], lc_from: '2026-11-20' }).includes('lc_first'));
});

/* the brand's "Sales channels that count in MER" (Brand settings, rules doc mer_channels), over other overrides */
const withChannels = (inc, more = {}) => useFixtures({ ...more, 'brand-rules': j => ({ ...j, rules: { ...(j.rules || {}), mer_channels: inc } }) });
await ok('Store MER follows the brand setting: Amazon not counted = no Amazon ads in the spend; counted = Amazon ads join the spend', async () => {
  const paid = { 'hub-paid-all': j => { const x = structuredClone(j); x.brands.forEach(b => b.rows.push({ id: 'amazon', label: 'Amazon ads', spend: 500, prev_spend: 400 })); return x; } };
  const read = async inc => {
    await withChannels(inc, paid);
    const spend = await M.metric('ad_spend', nl(), W(), { compare: 'previous' });
    const mer = await M.metric('store_mer', nl(), W(), { compare: 'previous' });
    return { spend, mer };
  };
  const off = await read([]);
  assert.ok(!off.spend.breakdown.rows.some(r => r.id === 'amazon'), 'off: no Amazon row in ad spend');
  assert.ok(off.spend.amazonLeftOut > 0, 'off: says Amazon ads were left out');
  const on = await read(['amazon']);
  assert.ok(on.spend.breakdown.rows.some(r => r.id === 'amazon'), 'on: the Amazon ad spend row is counted');
  assert.ok(on.spend.value > off.spend.value, 'on: ad spend is higher by the Amazon ads');
  for (const s of [off, on]) {
    const bottom = s.mer.breakdown.rows.find(r => r.id === 'ad_spend');
    close(bottom.value, s.spend.value, 'Store MER bottom is the same ad spend');
  }
  /* the Amazon page reads its own row whatever the setting says */
  await withChannels([], paid);
  const amz = await M.adSpend(nl(), W(), { allSpend: true });
  assert.ok(amz.breakdown.rows.some(r => r.id === 'amazon'));
  await M.merChannelsFor(nl());
  assert.equal(M.amazonSpendCounted({}, nl()), false); assert.equal(M.amazonSpendCounted({ allSpend: true }), true);
  await useFixtures();
});

await ok('MER channels are a brand setting, not a person setting: the old per person switch changes nothing', async () => {
  const { saveSetting } = await import('../data.js');
  await withChannels([]);
  saveSetting('include_channels', ['amazon', 'tiktok_shop']);
  const sales = await M.metric('store_sales', nl(), W(), { compare: 'none' });
  assert.deepEqual(await M.merChannelsFor(nl()), [], 'brand says online store only');
  assert.ok(!sales.channelsIncluded, 'nothing added by an old person setting');
  saveSetting('include_channels', null);
  await withChannels(['tiktok_shop', 'walmart', 'amazon']);
  assert.deepEqual(await M.merChannelsFor(nl()), ['amazon', 'tiktok_shop'], 'cleaned to known channels');
  assert.deepEqual(M.includeChannels(nl()), ['amazon', 'tiktok_shop']);
  assert.deepEqual(M.includeChannels('all'), [], 'all brands never adds a channel');
  await withChannels([]); await M.merChannelsFor(nl()); await useFixtures();
});

await ok('All brands: the total never adds Amazon sales, so Amazon ads stay out in both setting states, and it says why', async () => {
  const ov = { overview: j => { const x = structuredClone(j); x.accounts.forEach(a => a.channels.push({ id: 'amazon', label: 'Amazon ads', spend: 700 })); return x; } };
  const read = async inc => { await withChannels(inc, ov); await M.merChannelsFor(nl()); return M.metric('ad_spend', 'all', W(), { compare: 'none' }); };
  const off = await read([]), on = await read(['amazon']);
  const amz = m => m.breakdown.rows.some(r => (r.children || []).some(c => c.id === 'amazon'));
  assert.equal(amz(off), false, 'off: no Amazon ads in any brand row');
  assert.equal(amz(on), false, 'on: still no Amazon ads (the all-brands top has no Amazon sales)');
  close(on.value, off.value, 'same bottom both ways');
  assert.equal(off.includes, M.AMAZON_OUT.all); assert.equal(on.includes, M.AMAZON_OUT.all);
  assert.ok(on.amazonLeftOut > 0);
  /* the all-brands Store sales says the switch does not add Amazon there */
  const ss = await M.metric('store_sales', 'all', W(), { compare: 'none' });
  assert.match(ss.includes, /not added to the all-brands total/);
  const mer = await M.metric('store_mer', 'all', W(), { compare: 'none' });
  assert.match(mer.includes, /all-brands total has no Amazon sales/);
  await withChannels([]); await M.merChannelsFor(nl()); await useFixtures();
});

await ok('Amazon counted in MER but Amazon sales not read (Bonk live): Amazon ads stay out of Ad spend and Store MER says so', async () => {
  await withChannels(['amazon'], {
    'hub-paid-all': j => { const x = structuredClone(j); x.brands.forEach(b => b.rows.push({ id: 'amazon', label: 'Amazon ads', spend: 500, prev_spend: 400 })); return x; },
    'hub-store': j => { const x = structuredClone(j); x.brands.forEach(b => { if (b.cur && b.cur.amazon) b.cur.amazon.sales = null; }); return x; },
  });
  const spend = await M.metric('ad_spend', nl(), W(), { compare: 'none' });
  const sales = await M.metric('store_sales', nl(), W(), { compare: 'none' });
  const mer = await M.metric('store_mer', nl(), W(), { compare: 'none' });
  assert.ok(!spend.breakdown.rows.some(r => r.id === 'amazon'), 'no Amazon ads in the spend');
  assert.equal(spend.includes, M.AMAZON_OUT.unread);
  assert.match(sales.includes, /Amazon sales are not read/);
  assert.match(mer.includes, /Amazon sales are not read/);
  close(mer.breakdown.rows.find(r => r.id === 'ad_spend').value, spend.value, 'MER bottom = the spend without Amazon ads');
  /* decided by whether the read happened, not the value: a real read of $0 Amazon sales still counts the ads */
  await withChannels(['amazon'], {
    'hub-paid-all': j => { const x = structuredClone(j); x.brands.forEach(b => b.rows.push({ id: 'amazon', label: 'Amazon ads', spend: 500, prev_spend: 400 })); return x; },
    'hub-store': j => { const x = structuredClone(j); x.brands.forEach(b => { if (b.cur && b.cur.amazon) b.cur.amazon.sales = 0; }); return x; },
  });
  const zero = await M.metric('ad_spend', nl(), W(), { compare: 'none' });
  assert.ok(zero.breakdown.rows.some(r => r.id === 'amazon'), 'a $0 read is a read: Amazon ads counted');
  assert.ok(!/not read/.test(zero.includes || ''));
  await withChannels([]); await M.merChannelsFor(nl()); await useFixtures();
});

done('metrics');
