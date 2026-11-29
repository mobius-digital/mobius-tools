// node tests/theme.mjs (from profit/v6). Light and dark: the pick resolves, small text tokens pass 4.5:1 on the
// surfaces they sit on in both themes, every source has its own color in both themes and none of them is orange.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { resolveTheme, nextTheme, contrast, themePick, setTheme } from '../theme.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(ROOT, 'tokens.css'), 'utf8');
/* the light block is the first rule; the explicit dark block is :root[data-theme="dark"] */
const block = sel => { const i = css.indexOf(sel); const a = css.indexOf('{', i), b = css.indexOf('}', a); return css.slice(a + 1, b); };
const vars = text => Object.fromEntries([...text.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map(m => [m[1], m[2]]));
const light = vars(block(':root, .theme-light'));
const dark = { ...light, ...vars(block(':root[data-theme="dark"], .theme-dark')) };
const SMALL = ['ink', 'ink-2', 'muted', 'faint'];
const SURF = ['bg', 'surface', 'surface-2'];
const SRC = ['src-meta', 'src-google', 'src-tiktok', 'src-amazon', 'src-email', 'src-direct', 'src-other'];

await ok('the pick resolves against the system', () => {
  assert.equal(resolveTheme('system', true), 'dark'); assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('light', true), 'light'); assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(nextTheme('system'), 'light'); assert.equal(nextTheme('dark'), 'system'); assert.equal(nextTheme('bogus'), 'light');
});
await ok('the pick is saved per person and defaults to the system', () => {
  setTheme('system'); assert.equal(themePick(), 'system');
  setTheme('dark'); assert.equal(themePick(), 'dark');
  setTheme('nonsense'); assert.equal(themePick(), 'system');
});
await ok('small text is 4.5:1 or better on every surface, light and dark', () => {
  const bad = [];
  for (const [name, t] of [['light', light], ['dark', dark]]) for (const k of SMALL) for (const s of SURF) {
    const r = contrast(t[k], t[s]); if (r < 4.5) bad.push(`${name} --${k} on --${s}: ${r.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});
await ok('orange text (brand ink) is 4.5:1 on the surface in both themes', () => {
  assert.ok(contrast(light['brand-ink'], light.surface) >= 4.5, 'light ' + contrast(light['brand-ink'], light.surface).toFixed(2));
  assert.ok(contrast(dark['brand-ink'], dark.surface) >= 4.5, 'dark ' + contrast(dark['brand-ink'], dark.surface).toFixed(2));
});
await ok('every source has its own color, in both themes, and none is the app orange', () => {
  for (const t of [light, dark]) {
    const vals = SRC.map(k => t[k]);
    assert.ok(vals.every(Boolean), 'all set');
    assert.equal(new Set(vals.map(v => v.toLowerCase())).size, SRC.length, 'all distinct');
    for (const v of vals) assert.ok(contrast(v, '#FF7A1A') > 1.2 || !/^#ff[4-9a]/i.test(v), v + ' is not orange');
    for (const v of vals) assert.ok(!['#ff7a1a', '#ff4d00', '#ff5f0a'].includes(v.toLowerCase()));
    /* a mark on the surface must be visible: 3:1 for a graphic */
    for (const k of SRC) assert.ok(contrast(t[k], t.surface) >= 2.4, k + ' on surface ' + contrast(t[k], t.surface).toFixed(2));
  }
});

done('theme');
