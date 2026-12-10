// node tests/adstabs.mjs (from profit/v6). Audit 2026-12-06, findings 14 and 24, and Menu v2 (Dec 9): Ads opens on its
// Overview (All channels), then the brand's main platform (Meta when it spent, else the one that spent most), the
// other platforms and Orders, and an
// Amazon or TikTok tab shows when the brand spent or sold there in the last 30 days, connected or not.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
await useFixtures();
const { menuFor, setSeen, platformsSeen, checkPlatforms } = await import('../menu.js');
const { session } = await import('../session.js');
const v7 = fn => { globalThis.location = { search: '?v7=1', href: 'http://x/?v7=1' }; try { return fn(); } finally { delete globalThis.location; } };
const tabs = b => menuFor('brand', 'owner', { brand: b })[0].lines.find(l => l.id === 'ads').tabs.map(t => t.id);

await ok('finding 14 + Menu v2: Overview first, then Meta (the main platform), the platforms, then Orders', () => {
  const b = { id: 'b_meta', slug: 'b-meta', connections: ['meta', 'google'] };
  setSeen('b_meta', { spend: { meta: 500, google: 900 } });
  assert.deepEqual(v7(() => tabs(b)), ['channels', 'meta', 'google', 'orders']);
});
await ok('no Meta spend: the platform that spent most leads', () => {
  const b = { id: 'b_g', slug: 'b-g', connections: ['meta', 'google'] };
  setSeen('b_g', { spend: { meta: 0, google: 900 } });
  assert.deepEqual(v7(() => tabs(b)), ['channels', 'google', 'meta', 'orders']);
});
await ok('finding 24: Amazon and TikTok show when they spent or sold, with no connection of their own', () => {
  const b = { id: 'b_amz', slug: 'b-amz', connections: ['meta'] };
  setSeen('b_amz', { spend: { meta: 100, amazon: 700 }, sold: ['tiktok'] });
  assert.deepEqual(v7(() => tabs(b)), ['channels', 'meta', 'tiktok', 'amazon', 'orders']);
  setSeen('b_amz', { spend: { meta: 100 } });
  assert.deepEqual(v7(() => tabs(b)), ['channels', 'meta', 'orders'], 'nothing spent or sold: no tab');
});
await ok('platformsSeen reads the hub rows: spend per platform, sales from Amazon and TikTok Shop', () => {
  const s = platformsSeen({ rows: [{ id: 'meta', spend: 10, revenue: 50 }, { id: 'amazon', spend: 726.35, revenue: 6210.99 }, { id: 'email', spend: 0, revenue: 9 }] },
    { cur: { amazon: { sales: null }, tiktok_shop: { sales: 120 } } });
  assert.deepEqual(s.spend, { meta: 10, amazon: 726.35 });
  assert.deepEqual([...s.sold].sort(), ['amazon', 'meta', 'tiktok']);
});
await ok('checkPlatforms reads the sample world once a day and says when the tabs changed', async () => {
  const b = session().brands.find(x => x.id === NL);
  assert.equal(await checkPlatforms(b, NOW), true);
  assert.equal(await checkPlatforms(b, NOW), false, 'the same day: no second read');
  /* Northlake sold $3,200 on Amazon in the sample store read: the Amazon tab shows with no Amazon connection */
  assert.deepEqual(v7(() => tabs(b)), ['channels', 'meta', 'google', 'amazon', 'orders']);
});
await ok('app.js runs the probe when the brand on screen changes', () => {
  const s = fs.readFileSync(path.join(here, '..', 'app.js'), 'utf8');
  assert.match(s, /checkPlatforms\(b\)\.then/);
});
done('adstabs');
