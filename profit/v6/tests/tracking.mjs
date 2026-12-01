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
import { send, loadOverview, loadBrand, loadPixel, loadCoverage } from '../pages/tracking/reads.js';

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
  assert.match(src, /if \(applying\) \{ toast\('Google suffix set\.', \{ tone: 'good' \}\); reload\(\); return; \}/);
});

await ok('Google: check first, apply only for the owner with Google tags on, with the before value as expect', async () => {
  const sent = [];
  setWriter((name, body) => { sent.push({ name, body }); return sampleAnswer(name, body); });
  try {
    const off = googleStager(NL, { owner: true, on: false, send });
    await off.check(); assert.equal(off.step(), 'check');
    await assert.rejects(off.apply(), /off for this brand/);
    const G = googleStager(NL, { owner: true, on: true, send });
    await assert.rejects(G.apply(), /Check the suffix first/);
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
  assert.deepEqual(l.tabs.map(x => [x.id, x.label]), [['index', 'Tags'], ['pixel', 'Pixel'], ['coverage', 'Coverage']]);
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

const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
await ok('the Learning warning is on the page, in plain words, no em dashes', () => {
  assert.equal(WARNING, 'Meta reviews the ad again and the ad set may re-enter Learning.');
  for (const f of ['index.js', 'tags.js', 'pixel.js', 'coverage.js', 'model.js', 'reads.js', 'sample.js']) {
    const src = fs.readFileSync(new URL('../pages/tracking/' + f, import.meta.url), 'utf8');
    assert.ok(!DASH.test(src), 'dash in ' + f);
  }
  const tags = fs.readFileSync(new URL('../pages/tracking/tags.js', import.meta.url), 'utf8');
  assert.match(tags, /WARNING/);
});

done('tracking');
