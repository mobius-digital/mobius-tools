// node tests/edgefade.mjs (from profit/v6). The phone tab fade (Hiro plan leftovers, 2026-12-10): a row that scrolls
// sideways says which side has more, and a row that fits says nothing. Every in-page tab row wears it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { fadeSides, edgeFade } from '../kit/edgefade.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(here, '..', f), 'utf8');

await ok('fadeSides: a row that fits never fades', () => {
  assert.equal(fadeSides({ scrollLeft: 0, scrollWidth: 300, clientWidth: 300 }), '');
  assert.equal(fadeSides({ scrollLeft: 0, scrollWidth: 301, clientWidth: 300 }), '');
  assert.equal(fadeSides({}), '');
});
await ok('fadeSides: at the start, at the end, in the middle', () => {
  assert.equal(fadeSides({ scrollLeft: 0, scrollWidth: 600, clientWidth: 300 }), 'r');
  assert.equal(fadeSides({ scrollLeft: 300, scrollWidth: 600, clientWidth: 300 }), 'l');
  assert.equal(fadeSides({ scrollLeft: 299.5, scrollWidth: 600, clientWidth: 300 }), 'l');
  assert.equal(fadeSides({ scrollLeft: 120, scrollWidth: 600, clientWidth: 300 }), 'l r');
});
await ok('fadeSides: a right-to-left row (negative scrollLeft) reads the same way', () => {
  assert.equal(fadeSides({ scrollLeft: -120, scrollWidth: 600, clientWidth: 300 }), 'l r');
});
await ok('edgeFade: marks the row and keeps it current on scroll', () => {
  const ls = {}, at = {};
  const row = { scrollLeft: 0, scrollWidth: 600, clientWidth: 300, addEventListener: (t, f) => { ls[t] = f; },
    setAttribute: (k, v) => { at[k] = v; }, removeAttribute: k => { delete at[k]; } };
  const old = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class { constructor(f) { this.f = f; } observe() { this.f(); } };
  try {
    assert.equal(edgeFade(row), row);
    assert.equal(at['data-fade'], 'r');
    row.scrollLeft = 300; ls.scroll();
    assert.equal(at['data-fade'], 'l');
    row.scrollWidth = 300; ls.scroll();
    assert.equal('data-fade' in at, false);
  } finally { globalThis.ResizeObserver = old; }
  assert.equal(edgeFade(null), null);
});
await ok('every in-page tab row wears the fade, and the CSS draws it', () => {
  assert.match(read('kit/v7.js'), /return edgeFade\(wrap\);\n\}\n\n\/\* -+ table/);
  assert.match(read('kit.js'), /return edgeFade\(box\);/);
  assert.match(read('kit/panel.js'), /edgeFade\(h\('div', \{ class: 'mp-tabs'/);
  assert.match(read('pages/metric/index.js'), /edgeFade\(h\('div', \{ class: 'mx-tabs'/);
  assert.match(read('pages/ads/google-view.js'), /edgeFade\(h\('div', \{ class: 'g-tabs'/);
  assert.match(read('pages/ads/meta-view.js'), /edgeFade\(h\('div', \{ class: 'ads-presets'/);
  const css = read('app.css');
  for (const s of ['r', 'l', 'l r']) assert.ok(css.includes(`[role="tablist"][data-fade="${s}"]`), s);
  assert.doesNotMatch(read('v7-system.css'), /l7-bar7:has\(\[role="tablist"\]\) \{ -webkit-mask/);
  assert.doesNotMatch(read('pages/creative/lib7-css.js'), /\.l7-lib-tabs \.l7-tabs \{[^}]*mask-image/);
  assert.ok(css.includes('[role="tablist"][data-fade] { scroll-padding-inline: 24px; }'));
});
done('edgefade');
