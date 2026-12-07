// node tests/tracking.mjs (from profit/v6). Agency > Tracking > Tags: the menu line is the team's, one named write per
// button (adtags.check, adtags.apply, google.suffix), a check is always dry, Apply waits for a Check of the same body
// and sends only the ads the check said are ready, the owner only, sample mode sends nothing, the overview rows.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done, useFixtures, NL } from './_fixtures.mjs';
import { WRITES, setWriter, write } from '../write.js';
import { lineOf, canOpen, menuFor } from '../menu.js';
import { BUILT } from '../router.js';
import { overviewRows, totals, adRows, resultLine, stager, googleStager, WARNING, pixelRows, pixelTotals, pixelState, pixelSet, PIXEL_WORD,
  coverageBrands, coverageDays, coverageLine, pct, VIAS } from '../pages/tracking/model.js';
import { sampleOverview, sampleBrand, sampleAnswer, samplePixel, sampleCoverage } from '../pages/tracking/sample.js';
import { send, loadOverview, loadBrand, loadPixel, loadCoverage, loadCompare, loadCompareAll } from '../pages/tracking/reads.js';
import { cmpColumns, adColumns, adMark, gateRows, gateView, coverageStrip, compareBrands, pctText, AGE_NOTE, GATE_ORDER, MODEL_WORD } from '../pages/tracking/cmpmodel.js';
import { sampleCompare, sampleCompareAll } from '../pages/tracking/sample.js';
import { APP_NAME, OWN_ATTR_MODE } from '../config.js';
import { brandOf } from '../session.js';

await ok('the menu line: team and owner, agency view, never a client; the page is built', async () => {
  await useFixtures();
  const l = lineOf('tracking');
  assert.equal(l.view, 'agency'); assert.equal(l.tabs[0].label, 'Tags');
  assert.ok(canOpen(l, 'team') && canOpen(l, 'owner'));
  assert.ok(!canOpen(l, 'client'));
  assert.ok(!menuFor('brand', 'client').flatMap(g => g.lines).some(x => x.id === 'tracking'));
  assert.ok(BUILT.has('tracking/index'));
});

await ok('the three writes are named and go to the old account-health worker', () => {
  /* the full spec (with the verb) is pinned in tests/readonly.mjs; here the worker and the path */
  for (const [k, p] of [['adtags.check', '/api/adtags/apply'], ['adtags.apply', '/api/adtags/apply'], ['google.suffix', '/api/google/write']]) {
    assert.equal(WRITES[k].worker, 'ah', k); assert.equal(WRITES[k].path, p, k);
  }
});

await ok('a check is always a dry run, one named write per button', async () => {
  const sent = [];
  setWriter((name, body) => { sent.push({ name, body }); return sampleAnswer(name, body); });
  try {
    await assert.rejects(send('adtags.check', { act: NL }), /always a dry run/);
    const S = stager(NL, { owner: true, send });
    await S.check();
    assert.equal(sent.length, 1); assert.equal(sent[0].name, 'adtags.check'); assert.equal(sent[0].body.dry, true);
    await S.check(['9100001']);
    assert.deepEqual(sent[1].body, { act: NL, platform: 'meta', ids: ['9100001'], dry: true });
  } finally { setWriter(null); }
});

await ok('Apply waits for a Check of the same body, sends only the ready ads, dry: false; never for the team', async () => {
  const sent = [];
  setWriter((name, body) => { sent.push({ name, body }); return sampleAnswer(name, body); });
  try {
    const S = stager(NL, { owner: true, send });
    assert.equal(S.step(), 'check');
    await assert.rejects(S.apply(), /Check these ads first/);
    assert.equal(sent.length, 0, 'nothing sent before a check');
    const r = await S.check();
    assert.equal(S.step(), 'apply'); assert.equal(S.step(['9100001']), 'check', 'another body needs its own check');
    await assert.rejects(S.apply(['9100001']), /Check these ads first/);
    await S.check();
    const ready = r.rows.filter(x => x.result === 'ready').map(x => x.id);
    await S.apply();
    const last = sent.at(-1);
    assert.equal(last.name, 'adtags.apply'); assert.equal(last.body.dry, false); assert.deepEqual(last.body.ids, ready);
    assert.equal(S.step(), 'check', 'after an apply the next one needs a new check');
    const T = stager(NL, { owner: false, send });
    await T.check();
    assert.equal(T.step(), 'check', 'the team never sees Apply');
    await assert.rejects(T.apply(), /Only the owner/);
  } finally { setWriter(null); }
});

await ok('a Check remembers the locked ads and the next Check leaves them out; Apply still works', async () => {
  const sent = [];
  setWriter((name, body) => { sent.push({ name, body }); return sampleAnswer(name, body); });
  try {
    const S = stager(NL, { owner: true, send });
    const r = await S.check();
    const locked = r.rows.filter(x => x.result === 'locked').map(x => String(x.id));
    assert.ok(locked.length, 'the sample has a locked ad');
    assert.ok(!('skip' in sent[0].body));
    await S.check();
    assert.deepEqual(sent[1].body.skip, locked);
    assert.equal(S.step(), 'apply');
    await S.apply();
    assert.ok(!('skip' in sent.at(-1).body), 'apply sends the ready ids only');
  } finally { setWriter(null); }
});

await ok('a Google Apply reads the brand again', () => {
  const src = fs.readFileSync(new URL('../pages/tracking/tags.js', import.meta.url), 'utf8');
  assert.match(src, /if \(applying\) \{ toast\('Google links tagged\.', \{ tone: 'good' \}\); reload\(\); return; \}/);
});

await ok('Google: check first, apply only for the owner with Google tags on, with the before value as expect', async () => {
  const sent = [];
  setWriter((name, body) => { sent.push({ name, body }); return sampleAnswer(name, body); });
  try {
    const off = googleStager(NL, { owner: true, on: false, send });
    await off.check(); assert.equal(off.step(), 'check');
    await assert.rejects(off.apply(), /off for this brand/);
    const G = googleStager(NL, { owner: true, on: true, send });
    await assert.rejects(G.apply(), /Check the Google links first/);
    await G.check(); assert.equal(G.step(), 'apply');
    await G.apply();
    assert.deepEqual(sent.at(-1).body, { act: NL, kind: 'url_suffix', dry: false, expect: { final_url_suffix: '' } });
    assert.ok(sent.every(s => s.name === 'google.suffix'));
    assert.equal(sent.filter(s => s.body.dry).length, 2);
  } finally { setWriter(null); }
});

await ok('sample mode sends nothing: write answers sample, the page gets the sample answer', async () => {
  await useFixtures();
  let net = 0;
  const was = globalThis.fetch;
  globalThis.fetch = async () => { net++; throw new Error('no network'); };
  try {
    const j = await write('adtags.apply', { act: NL, dry: false });
    assert.equal(j.sample, true);
    const r = await send('adtags.check', { act: NL, platform: 'meta', dry: true });
    assert.ok(r.rows.some(x => x.result === 'ready'));
    const o = await loadOverview(); assert.ok(o.brands.length);
    const b = await loadBrand(NL); assert.ok(b.meta.rows.length);
    assert.equal(net, 0);
  } finally { globalThis.fetch = was; }
});

await ok('the overview: brands with the most to tag first, totals, a brand not read yet', () => {
  const rows = overviewRows([...sampleOverview().brands, { act: 'brand_x', name: 'X', meta_act: 'act_9', snapshot: null }]);
  assert.equal(rows[0].act, 'brand_northlake_golf');
  assert.equal(rows.at(-1).counts, null);
  const t = totals(rows);
  assert.equal(t.live, 69); assert.equal(t.unread, 1);
  const ads = adRows(sampleBrand(NL).meta);
  assert.equal(ads[0].state, 'untagged'); assert.equal(ads.at(-1).state, 'standard');
  assert.match(resultLine(sampleAnswer('adtags.check', { act: NL, dry: true })), /ready to tag/);
});

/* ---- Pixel and Coverage (own tracking PR 3) ---- */
await ok('Pixel and Coverage are tabs of the tracking line, both built, after Tags', () => {
  const l = lineOf('tracking');
  assert.deepEqual(l.tabs.map(x => [x.id, x.label]), [['index', 'Tags'], ['pixel', 'Pixel'], ['coverage', 'Coverage'], ['compare', 'Side by side']]);
  assert.ok(BUILT.has('tracking/compare'));
  assert.ok(BUILT.has('tracking/pixel') && BUILT.has('tracking/coverage'));
});

await ok('pixel.set is one named write to the profit worker; the reads go to /api/shopify/pixel?act=all and /api/attr/coverage', async () => {
  assert.equal(WRITES['pixel.set'].worker, 'profit'); assert.equal(WRITES['pixel.set'].method, 'POST'); assert.equal(WRITES['pixel.set'].path, '/api/shopify/pixel');
  const src = fs.readFileSync(new URL('../pages/tracking/reads.js', import.meta.url), 'utf8');
  assert.match(src, /read\('\/api\/shopify\/pixel\?act=all'/);
  assert.match(src, /read\('\/api\/attr\/coverage\?'/);
  const px = fs.readFileSync(new URL('../pages/tracking/pixel.js', import.meta.url), 'utf8');
  assert.match(px, /pixelSet\(r\.act, on, \{ owner, send \}\)/, 'the button goes through pixelSet, the owner check');
});

await ok('Turn on: the owner only, { act, on }, one write; the team gets an error and nothing is sent', async () => {
  const sent = [];
  setWriter((name, body) => { sent.push({ name, body }); return sampleAnswer(name, body); });
  try {
    await assert.rejects(pixelSet(NL, true, { owner: false, send }), /Only the owner/);
    assert.equal(sent.length, 0);
    const j = await pixelSet(NL, true, { owner: true, send });
    assert.deepEqual(sent, [{ name: 'pixel.set', body: { act: NL, on: true } }]);
    assert.equal(j.on, true);
    await pixelSet(NL, 0, { owner: true, send });
    assert.deepEqual(sent[1].body, { act: NL, on: false });
  } finally { setWriter(null); }
});

await ok('the pixel rows: quiet and needs permission first, words and tones, totals', () => {
  const rows = pixelRows(samplePixel().brands);
  assert.deepEqual(rows.map(r => r.state), ['quiet', 'scopes', 'on']);
  assert.equal(rows[0].word, PIXEL_WORD.quiet);
  assert.equal(pixelState({ on: true, events_24h: 3 }), 'on'); assert.equal(pixelState({ on: false, scopes_ok: true }), 'off');
  const t = pixelTotals(rows);
  assert.equal(t.stores, 3); assert.equal(t.on, 2); assert.equal(t.visits, 1840); assert.equal(t.quiet, 1);
});

await ok('coverage: brands least covered first, shares in whole percents, per day with a total', () => {
  const rows = coverageBrands(sampleCoverage('all'), { brand_summit_sticks: 'Summit Sticks' });
  assert.equal(rows[0].name, 'Summit Sticks'); assert.equal(rows.at(-1).act, 'brand_northlake_golf');
  const nl = rows.find(r => r.act === 'brand_northlake_golf');
  assert.equal(nl.web, 412); assert.equal(nl.touchedPct, 97); assert.equal(nl.via.pixel, 301);
  for (const r of rows) assert.equal(VIAS.reduce((s, v) => s + r.via[v], 0), r.web, 'every web order has one source');
  const d = coverageDays(sampleCoverage(NL));
  assert.equal(d.days.length, 14);
  assert.equal(d.total.web, d.days.reduce((s, x) => s + x.web, 0));
  assert.equal(coverageLine({}).touchedPct, null, 'no orders: no share');
  assert.equal(pct(1, 3), 33);
});

await ok('sample mode: the pixel list, coverage and pixel.set send nothing', async () => {
  await useFixtures();
  let net = 0;
  const was = globalThis.fetch;
  globalThis.fetch = async () => { net++; throw new Error('no network'); };
  try {
    assert.equal((await loadPixel()).brands.length, 3);
    assert.equal((await loadCoverage('all')).brands.length, 3);
    assert.equal((await loadCoverage(NL)).days.length, 14);
    const j = await send('pixel.set', { act: NL, on: true });
    assert.equal(j.on, true);
    assert.equal(net, 0);
  } finally { globalThis.fetch = was; }
});

/* ---- Side by side (own tracking PR 5) ---- */
await ok('side by side: every orders and sales column names its model and its source', () => {
  for (const [model, win] of [['lastPlatformClick', '30'], ['fullFirstClick', '7'], ['linear', 'life']]) {
    const cols = cmpColumns(model, win);
    for (const c of cols) {
      assert.ok(c.source === 'triple_whale' || c.source === 'app', c.key + ' has a source');
      assert.ok(c.label.includes(MODEL_WORD[model]), c.label + ' names ' + model);
      assert.ok(c.label.includes(c.source === 'triple_whale' ? 'Triple Whale' : APP_NAME), c.label + ' names its source');
    }
    const tw = cols.find(c => c.key === 'tw_orders'), lc = cols.find(c => c.key === 'lc_orders');
    assert.match(tw.label, /any age/);
    assert.match(lc.label, win === '30' ? /30 days/ : win === '7' ? /7 days/ : /every click/);
  }
  const ads = adColumns('lastPlatformClick', '30');
  assert.deepEqual(ads.map(c => c.source), ['meta', 'triple_whale', 'app']);
  assert.match(AGE_NOTE, /Triple Whale counts clicks of any age/);
  const page = fs.readFileSync(new URL('../pages/tracking/compare.js', import.meta.url), 'utf8');
  assert.match(page, /srcIcon\(c\.source/, 'each column header draws its source logo');
  assert.match(page, /AGE_NOTE/);
});

await ok('side by side: the per ad mark is within 15% or 2 orders; no data of ours is never a zero', () => {
  const d = sampleCompare(NL);
  assert.equal(d.ads.length, 8);
  for (const a of d.ads) assert.equal(a.within, Math.abs(a.lc_orders - a.tw_orders) <= Math.max(2, 0.15 * a.tw_orders));
  assert.equal(adMark({ within: true }).tone, 'good'); assert.equal(adMark({ within: false }).tone, 'warn');
  const none = sampleCompare('brand_summit_sticks');
  assert.ok(none.platforms.every(p => p.lc_orders === null && p.ratio_orders === null));
  assert.ok(none.ads.every(a => a.lc_orders === null && a.within === null));
  assert.equal(adMark(none.ads[0]).word, `No ${APP_NAME} data`);
  assert.equal(pctText(null), '');
  assert.equal(coverageStrip(none.coverage), null);
});

await ok('side by side: the gate strip prints the number behind each gate and the order count', () => {
  const g = gateRows(sampleCompare(NL).gates);
  assert.deepEqual(g.rows.map(r => r.key), GATE_ORDER);
  assert.equal(g.passed, 2); assert.equal(g.apply, 4); assert.equal(g.pass, false);
  const by = Object.fromEntries(g.rows.map(r => [r.key, r]));
  assert.match(by.joined_90.text, /97% of 412 web orders/);
  assert.match(by.account_within_10.text, /236 against Triple Whale 288 orders: 82%/);
  assert.match(by.top_ads_within_15.text, /17 of 20 ads within, on 201 Triple Whale orders/);
  assert.equal(by.google_within_20.state, 'na');
  assert.equal(by.joined_90.word, 'Pass'); assert.equal(by.account_within_10.word, 'Not yet');
  const young = gateRows(sampleCompare('brand_copper_kettle_pets').gates);
  assert.ok(young.rows.filter(r => r.state === 'not_yet').every(r => /12 of 28 days run/.test(r.text)));
  const none = gateRows(sampleCompare('brand_summit_sticks').gates);
  assert.ok(none.rows.every(r => r.state === 'not_yet' && r.word === 'Not yet'));
  assert.equal(none.passed, 0);
  assert.equal(gateView('joined_90', { state: 'pass', value: 0.9, orders: 10 }, 40).text, '90% of 10 web orders tied to a visit.');
  const cov = coverageStrip(sampleCompare(NL).coverage);
  assert.match(cov.line, new RegExp(`${APP_NAME} saw the visit for 97% of 412 web orders`));
});

await ok('side by side: all brands is one row per brand', () => {
  const rows = compareBrands(sampleCompareAll());
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map(r => r.act)).size, 3);
  const ss = rows.find(r => r.act === 'brand_summit_sticks');
  assert.equal(ss.lc, null); assert.equal(ss.hasLc, false); assert.equal(ss.passed, 0);
});

await ok('side by side: the reads go to /api/attr/compare and /api/attr/compare-all; sample mode makes no request', async () => {
  const src = fs.readFileSync(new URL('../pages/tracking/reads.js', import.meta.url), 'utf8');
  assert.match(src, /read\('\/api\/attr\/compare\?'/); assert.match(src, /read\('\/api\/attr\/compare-all'/);
  await useFixtures();
  let net = 0;
  const was = globalThis.fetch;
  globalThis.fetch = async () => { net++; throw new Error('no network'); };
  try {
    assert.equal((await loadCompareAll()).brands.length, 3);
    const d = await loadCompare(NL, { win: 'life' });
    assert.equal(d.lc_model, 'lc:lastPlatformClick@life');
    assert.equal(net, 0);
  } finally { globalThis.fetch = was; }
});

await ok('lc_from rides on the brand record (the picker offers our rows only with it); our rows open the orders behind a number', () => {
  assert.equal(brandOf({ id: 'brand_x', name: 'X', lc_from: '2026-11-20' }).lc_from, '2026-11-20');
  assert.equal(brandOf({ id: 'brand_x', name: 'X' }).lc_from, null);
  const src = fs.readFileSync(new URL('../metrics.js', import.meta.url), 'utf8');
  assert.equal((src.match(/if \(m\.tw \|\| m\.lc\) f\.ordersRoute/g) || []).length, 2);
  assert.match(src, /ordersRoute: m\.tw \|\| m\.lc \?/);
  assert.match(src, /src\(\/\^lc:\/\.test\(q\.model/);
});

await ok('side by side review: the age note follows the window, platforms read as names, na says why, Google says it leans', async () => {
  const cm = await import('../pages/tracking/cmpmodel.js');
  assert.match(cm.ageNote('30'), /counts 30 days/); assert.match(cm.ageNote('7'), /counts 7 days/); assert.equal(cm.ageNote('life'), null);
  assert.equal(cm.platformName('google', { google: { name: 'Google' } }), 'Google'); assert.equal(cm.platformName('tiktok'), 'Tiktok');
  assert.match(gateView('google_within_20', { state: 'na', why: 'empty', orders: 0 }, 40).text, /nothing to judge/);
  assert.match(gateView('google_within_20', { state: 'na', why: 'off' }, 40).text, /tags are on the Google links/);
  assert.match(gateView('google_within_20', { state: 'fail', value: 1.3, orders: 10 }, 40).text, /cannot tie to an ad/);
  assert.match(gateView('top_ads_within_15', { state: 'na', why: 'empty' }, 40).text, /No Meta ad spent/);
  const page = fs.readFileSync(new URL('../pages/tracking/compare.js', import.meta.url), 'utf8');
  assert.match(page, /platformName\(x\.platform, SOURCES\)/); assert.match(page, /ageNote\(win\)/);
});

await ok('a client sees our model rows only once the brand is on our own tracking; the team sees them with any lc_from', async () => {
  const { lcShown } = await import('../sources.js');
  const b = { id: 'x', lc_from: '2026-11-20', attrSource: 'tw' };
  assert.equal(lcShown(b, 'team'), true); assert.equal(lcShown(b, 'owner'), true);
  assert.equal(lcShown(b, 'client'), false);
  assert.equal(lcShown({ ...b, attrSource: OWN_ATTR_MODE }, 'client'), true);
  assert.equal(lcShown({ id: 'x', lc_from: null, attrSource: OWN_ATTR_MODE }, 'team'), false);
  assert.equal(brandOf({ id: 'x', name: 'X', attr_source: OWN_ATTR_MODE }).attrSource, OWN_ATTR_MODE);
  /* the mode is a data key (config OWN_ATTR_MODE), never the product word, so a rename cannot hide the rows */
  for (const f of ['../session.js', '../sources.js']) assert.doesNotMatch(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), /APP_WORD/, f);
  assert.equal(brandOf({ id: 'x', name: 'X' }).attrSource, 'tw');
});

const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
await ok('the Learning warning is on the page, in plain words, no em dashes', () => {
  assert.equal(WARNING, 'Meta reviews the ad again and the ad set may re-enter Learning.');
  for (const f of ['index.js', 'tags.js', 'pixel.js', 'coverage.js', 'model.js', 'reads.js', 'sample.js', 'compare.js', 'cmpmodel.js']) {
    const src = fs.readFileSync(new URL('../pages/tracking/' + f, import.meta.url), 'utf8');
    assert.ok(!DASH.test(src), 'dash in ' + f);
  }
  const tags = fs.readFileSync(new URL('../pages/tracking/tags.js', import.meta.url), 'utf8');
  assert.match(tags, /WARNING/);
});

await ok('WRITES-17: the apply toast counts tagged and errored rows; nothing tagged is never "applied"', async () => {
  const { applyToast } = await import('../pages/tracking/model.js');
  const all = applyToast({ rows: [{ result: 'done' }, { result: 'done' }] });
  assert.equal(all.tone, 'good'); assert.match(all.text, /^2 ads tagged\./);
  const some = applyToast({ rows: [{ result: 'done' }, { result: 'error' }] });
  assert.equal(some.tone, 'bad'); assert.match(some.text, /^1 tagged, 1 could not be\./);
  const none = applyToast({ rows: [{ result: 'error' }, { result: 'locked' }] });
  assert.equal(none.tone, 'bad'); assert.match(none.text, /^No ad was tagged\./); assert.ok(!/applied/i.test(none.text));
});

await ok('audit 12-06: each tab asks one question and answers it in plain words', async () => {
  const { tagsAsk, pixelAsk, coverageAsk, STATE_WORD, GOOGLE_WORD, RULES, TIKTOK_NOTE } = await import('../pages/tracking/model.js');
  const { compareAsk } = await import('../pages/tracking/cmpmodel.js');
  const t = tagsAsk({ brands: 3, live: 10, standard: 7, legacy: 1, partial: 1, untagged: 1, unread: 1 });
  assert.match(t.q, /\?$/); assert.match(t.a, /^2 live Meta ads need tags/);
  assert.match(tagsAsk({ brands: 2, partial: 0, untagged: 0, unread: 1 }).a, /1 brand was not read yet/);
  /* build words gone from what the page prints */
  const words = [Object.values(STATE_WORD), Object.values(GOOGLE_WORD), RULES, TIKTOK_NOTE].flat().join(' ');
  for (const bad of ['tw_adid', 'Dry run', 'suffix', 'Paste by hand']) assert.ok(!words.includes(bad), bad);
  /* every store waiting on Shopify = one line, no dead table */
  const p = pixelAsk(pixelTotals([{ state: 'scopes' }, { state: 'scopes' }].map(x => ({ ...x, on: false }))));
  assert.ok(p.allWaiting); assert.match(p.a, /Shopify to approve the Mobius Digital app/);
  assert.ok(!pixelAsk({ stores: 2, on: 1, waiting: 1, quiet: 0, visits: 5 }).allWaiting);
  const c = coverageAsk({ web: 100, touchedPct: 68, noTouch: 32 }, [{ name: 'Grunk', touchedPct: 60 }, { name: 'Bonk', touchedPct: 90 }]);
  assert.match(c.a, /^68% of 100 web orders were tied to a visit; 32 were not\. Under 70%: Grunk\.$/);
  const s = compareAsk([{ name: 'Party Patch', hasLc: true, ratio: 0.09 }, { name: 'Bonk', hasLc: true, ratio: 0.95, pass: true }]);
  assert.match(s.a, /^1 of 2 brands pass every check\. Far under Triple Whale: Party Patch 9%/);
});

await ok('audit 12-06: Coverage shows only columns with orders and No touch is the brand count', async () => {
  const { liveVias } = await import('../pages/tracking/model.js');
  const rows = [{ via: { pixel: 3, person: 0, none: 1 }, noTouch: 68 }, { via: { pixel: 0, landing_site: 2, none: 0 } }];
  assert.deepEqual(liveVias(rows, ['pixel', 'checkout_token', 'person', 'landing_site']), ['pixel', 'landing_site']);
  const cov = fs.readFileSync(new URL('../pages/tracking/coverage.js', import.meta.url), 'utf8');
  assert.match(cov, /num\(r\.noTouch\)/); assert.ok(!/\$\{data\.cov\.from\} to/.test(cov));
});

await ok('audit 12-06: Side by side headers are short, the full label rides as the hover, checks say why', () => {
  for (const c of cmpColumns('lastPlatformClick', '30', APP_NAME)) assert.ok(c.short && c.short.length <= 10, c.key);
  const cmp = fs.readFileSync(new URL('../pages/tracking/compare.js', import.meta.url), 'utf8');
  assert.match(cmp, /title: c\.label/); assert.match(cmp, /'No data'/);
  for (const r of gateRows({ checks: {} }).rows) assert.ok(r.why && r.why.length > 10, r.key);
});

done('tracking');
