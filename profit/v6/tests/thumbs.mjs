// node tests/thumbs.mjs (from profit/v6). Ad pictures everywhere a creative appears: the ad creative read names its
// brand (&act=), every caller passes the brand, Sale day's top ads read their pictures, the sample world has a
// stand-in picture per ad, and a picture that fails to load falls back to the plain box.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ok, done, useFixtures, NL, calls } from './_fixtures.mjs';
import { setReader, resetCache } from '../data.js';
import { session } from '../session.js';
import { sampleArt } from '../pages/_sample/art.js';

const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

await ok('the ad creative read names the brand (&act=) and chunks 40 ids', async () => {
  const seen = [];
  setReader(async (path, { worker }) => { seen.push(worker + ' ' + path); return { assets: { 1234567: { thumb: 'https://example.com/t.jpg', media_type: 'video' } } }; });
  resetCache();
  const M = await import('../metrics.js');
  const ids = Array.from({ length: 45 }, (_, i) => String(1234567 + i));
  const m = await M.adCreatives(ids, { id: NL });
  assert.equal(seen.length, 2);
  assert.ok(seen.every(s => /^ah \/api\/ad-creatives\?ads=/.test(s) && s.endsWith('&act=' + NL)), seen.join('\n'));
  assert.deepEqual(m.get('1234567'), { thumb: 'https://example.com/t.jpg', mediaType: 'video', headline: null, body: null, link: null, cta: null });
  setReader(null);
});

await ok('the sample world gives every ad a steady stand-in picture, never a fetch', async () => {
  await useFixtures();
  const before = calls.length;
  const M = await import('../metrics.js');
  const m = await M.adCreatives(['ad_nl_101', 'ad_nl_102', 'ad_nl_101'], session().brands.find(b => b.id === NL));
  assert.equal(m.size, 2);
  assert.match(m.get('ad_nl_101').thumb, /^data:image\/svg\+xml/);
  assert.equal(m.get('ad_nl_101').thumb, sampleArt('ad_nl_101'));
  assert.notEqual(m.get('ad_nl_101').thumb, m.get('ad_nl_102').thumb);
  assert.ok(!calls.slice(before).some(c => /ad-creatives/.test(c)));
  assert.ok(!/[\u2013\u2014]/.test(decodeURIComponent(sampleArt("x"))));
});

await ok('every caller names the brand', () => {
  const files = ['pages/ads/meta-view.js', 'pages/creative/ww/reads.js', 'pages/creative/what-works.js', 'pages/customers/reads.js', 'pages/customers/overlap.js', 'pages/home/index.js', 'pages/meetings/meeting.js', 'pages/reports/report.js', 'pages/store/reads.js', 'pages/gallery/index.js', 'pages/sale-day/reads.js'];
  for (const f of files) {
    const s = src(f);
    for (const line of s.split('\n').filter(l => /adCreatives\(/.test(l) && !/export|\* /.test(l))) assert.match(line, /adCreatives\([^;]*, (b|brand|ctx\.brand)\)/, f + ': ' + line.trim());
  }
  assert.match(src('pages/creative/what-works.js'), /thumbsFor\(ids, brand\)/);
  assert.match(src('pages/customers/overlap.js'), /adThumbs\([^;]*ctx\.brand\)/);
});

await ok('Sale day: the top ads read their pictures; an ad with one keeps it', async () => {
  const seen = [];
  setReader(async (path) => { seen.push(path); return { assets: { 222: { thumb: 'https://example.com/222.jpg' } } }; });
  resetCache();
  const { withThumbs } = await import('../pages/sale-day/reads.js');
  const b = { ads: { rows: [{ id: '111', revenue: 900, thumb: 'https://example.com/own.jpg' }, { id: '222', revenue: 500 }, { id: '333', revenue: 0, purchases: 0 }] } };
  const out = await withThumbs(b, { id: NL });
  assert.equal(out.ads.rows[0].thumb, 'https://example.com/own.jpg');
  assert.equal(out.ads.rows[1].thumb, 'https://example.com/222.jpg');
  assert.equal(out.ads.rows[2].thumb, undefined, 'an ad with no sales is not a top ad, not read');
  assert.equal(seen.length, 1); assert.match(seen[0], /ads=222&act=/);
  setReader(null);
});

await ok('a picture that does not load falls back to the plain box', () => {
  assert.match(src('kit/admedia.js'), /addEventListener\('error', \(\) => img\.replaceWith\(h\('span', \{ class: 'ph' \}/);
});

done('thumbs');
