// node tests/amazon-v7.mjs (from profit/v6). Audit 2026-12-06, findings 24 and 46, and Cole's Store MER call: the new
// look's Amazon page shows Amazon sales from Triple Whale beside Amazon ad spend and Amazon's own ad sales, has the
// same empty state as TikTok with "Open Brand settings", no Share button, and its Store MER tag reads the brand's
// "Sales channels that count in MER" setting (Brand settings, Cole 12-07) on both looks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
await useFixtures();
const { merTag, loadAmazon7 } = await import('../pages/ads/amazon7.js');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');

await ok('the Store MER tag follows the brand setting (Brand settings), never fixed text and never Home', async () => {
  assert.match(merTag(true), /^In Store MER \(counted in Brand settings\)/);
  assert.match(merTag(false), /^Not in Store MER \(not counted in Brand settings\)/);
  assert.match(src('pages/ads/amazon7.js'), /merTag\(d\.amazonInMer/);
  assert.match(src('pages/ads/other-view.js'), /d\.amazonInMer \? 'In Store MER'/);
  assert.ok(!/on Home/.test(src('pages/ads/amazon7.js') + src('pages/ads/other-view.js')), 'no pointer to a Home switch');
  const { loadAmazon } = await import('../pages/ads/other-view.js');
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  await useFixtures({ 'brand-rules': j => ({ ...j, rules: { ...j.rules, mer_channels: ['amazon'] } }) });
  assert.equal((await loadAmazon({ brand: b, win, compare: 'none' })).amazonInMer, true);
  await useFixtures();
  assert.equal((await loadAmazon({ brand: b, win, compare: 'none' })).amazonInMer, false);
});
await ok('the page reads Amazon sales from Triple Whale and Amazon’s own ad sales, named apart', async () => {
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const d = await loadAmazon7({ brand: b, win }, { row: { value: 500 } });
  assert.ok(d.amzSales > 0, 'Amazon sales from the store read');
  assert.equal(d.row.value, 500, 'the base read is kept');
  const s = src('pages/ads/amazon7.js');
  assert.match(s, /'Amazon ad sales'/); assert.match(s, /Amazon’s own count, not Triple Whale/);
});
await ok('finding 46: the empty state is TikTok’s, with Open Brand settings; no Share button', () => {
  const s = src('pages/ads/amazon7.js');
  assert.match(s, /action: 'Open Brand settings'/);
  assert.ok(!/shareButton/.test(s));
  assert.match(src('pages/ads/amazon.js'), /renderAmazon7/);
});
done('amazon-v7');
