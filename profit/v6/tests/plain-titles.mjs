// node tests/plain-titles.mjs (from profit/v6). Plain titles (Dec 11 2026): in the new look every number tab carries its
// own plain title (menu.js TITLES_V7) instead of the area's name on every tab; the old look keeps the page's own title;
// the frame keeps the plain title over the page's setHead; no title uses an em dash.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useFixtures, ok, done } from './_fixtures.mjs';

await useFixtures();
const M = await import('../menu.js');
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

await ok('every number tab of the new look has a plain title', () => {
  const tabs = { ...M.TABS_V7, email: M.EMAIL_V7.tabs, ads: [M.ADS_OVERVIEW_TAB, ...M.AD_PLATFORMS, M.CREDIT_TAB] };
  for (const [line, list] of Object.entries(tabs)) for (const t of list) assert.ok(M.TITLES_V7[line + '/' + t.id], 'no plain title for ' + line + '/' + t.id);
});
await ok('no two tabs share a title, none repeats its area name alone, no em dash', () => {
  const all = Object.values(M.TITLES_V7);
  assert.equal(new Set(all).size, all.length);
  for (const t of all) { assert.ok(!/—/.test(t), t); assert.ok(!['Ads', 'Email / SMS', 'Overview', 'Creators', 'Reports', 'Tracking'].includes(t), t); }
});
await ok('plainTitle is new look only', () => {
  assert.equal(M.plainTitle('ads', 'meta', true), 'Meta ads');
  assert.equal(M.plainTitle('ads', 'meta', false), null);
  assert.equal(M.plainTitle('tasks', 'index', true), null);
});
await ok('the frame keeps the plain title over the page’s own', () => {
  assert.match(src('router.js'), /fixedTitle: plainTitle\(line\.id, tabDef\.id\)/);
  assert.match(src('shell.js'), /S\.title = fixedTitle \|\| title/);
});
done('plain-titles.mjs');
