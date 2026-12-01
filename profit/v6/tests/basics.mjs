// node tests/basics.mjs (from profit/v6). Cole's Dec 1 walkthrough, the broken basics: Meta campaign list and What
// works on a window of today alone, Google table rows and hover, the logo crop, the Ask orange, Creators with no Trybe.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { windowFor, adRowsWindow } from '../window.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const NOON = Date.parse('2026-12-01T18:00:00Z');
const brand = { tz: 'America/Chicago' };

await ok('today alone reads its ad rows from yesterday', () => {
  const w = windowFor(brand, { preset: 'today' }, NOON);
  const r = adRowsWindow(w);
  assert.notEqual(r, w);
  assert.equal(r.from, '2026-11-30'); assert.equal(r.to, '2026-11-30'); assert.equal(r.days, 1);
  assert.equal(r.partial, false); assert.equal(r.forToday, true);
});
await ok('month to date on the 1st is today alone, so it reads yesterday too', () => {
  const w = windowFor(brand, { preset: 'mtd' }, NOON);
  assert.equal(w.from, '2026-12-01');
  assert.equal(adRowsWindow(w).to, '2026-11-30');
});
await ok('closed days and longer windows keep their own window', () => {
  for (const p of ['yesterday', '7d', '30d', 'last-month']) { const w = windowFor(brand, { preset: p }, NOON); assert.equal(adRowsWindow(w), w, p); }
  assert.equal(adRowsWindow(null), null);
});
await ok('the Meta tab and What works read the ad rows through adRowsWindow', () => {
  const m = read('pages/ads/meta-view.js');
  assert.match(m, /const rowsWin = adRowsWindow\(win\)/);
  assert.match(m, /ads\(b, rowsWin, opts\)/);
  assert.match(m, /'Campaigns, yesterday'/);
  assert.match(m, /yest \? treeFailed\(rowsTree, null\)/);
  const w = read('pages/creative/what-works.js');
  assert.match(w, /creativeFor\(ctx\.brand, rowsWin, model/);
});
await ok('Google tables have roomy rows for their two line names', () => {
  const g = read('pages/ads/google-view.js');
  const n = (g.match(/dataTable\(\{ /g) || []).length;
  assert.ok(n >= 5);
  assert.equal((g.match(/dataTable\(\{ rowHeight: 'roomy'/g) || []).length, n);
});
await ok('a table name shows its hover tip only when it is cut off', () => {
  assert.match(read('kit/table.js'), /tooltip\(nm, \(\) => \(cut\(nm\) \? r\.name : null\)\)/);
  assert.match(read('kit/table.js'), /querySelectorAll\('\*'\)/);
});
await ok('source logos are never rounded or clipped', () => {
  const css = read('app.css');
  const rule = css.match(/\.src-logo \{[^}]*\}/)[0];
  assert.doesNotMatch(rule, /border-radius/);
  assert.match(rule, /overflow: visible/);
});
await ok('the Ask button carries the orange', () => {
  assert.match(read('app.css'), /\.rbtn\.ask-btn \.ic \{[^}]*background: var\(--grad\)/);
});
await ok('Creators with no Trybe says the brand is not on Trybe, no dashes', () => {
  const p = read('pages/creators/page.js');
  assert.match(p, /' is not on Trybe'/);
  assert.doesNotMatch(p, new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'));
});
done('basics.mjs');
