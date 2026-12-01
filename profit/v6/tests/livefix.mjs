// node tests/livefix.mjs (from profit/v6). Cole's live audit fixes (11-30), the kit and page part:
//   1. one bar style, no dots outside the #/design promo (tests/ember.mjs and tiletrend.mjs check the charts)
//   2. a multi-day hero is the WHOLE range; its arrows step whole ranges
//   4. the number panel's accent is clipped to the panel radius
//   8. month pace has no triangle and prints "N% of plan"
//  10. Edit layout saves every change as it is made; Reset to default layout asks in the page
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { stepRange, windowFor } = await import('../window.js');
const { rangeTotals } = await import('../pages/home/homedata.js');
const { paceRow, paceWord } = await import('../kit/monthpace.js');

await ok('fix 2: the arrows step whole ranges (Last 7 days -> the 7 days before), never past yesterday', () => {
  const today = '2026-11-30';
  const win = windowFor({ tz: 'America/Chicago' }, { preset: '7d' }, Date.parse('2026-11-30T18:00:00Z'));
  assert.equal(win.from, '2026-11-23'); assert.equal(win.to, '2026-11-29');
  const back = stepRange(win, -1, today);
  assert.deepEqual(back, { preset: 'custom', from: '2026-11-16', to: '2026-11-22' });
  assert.equal(stepRange(win, 1, today), null, 'Last 7 days ends yesterday: no next');
  /* one step on from the earlier week is Last 7 days again (the preset comes back) */
  const w2 = { from: back.from, to: back.to };
  assert.deepEqual(stepRange(w2, 1, today), { preset: '7d', from: null, to: null });
  /* 30 days steps 30 days */
  assert.deepEqual(stepRange({ from: '2026-10-31', to: '2026-11-29' }, -1, today), { preset: 'custom', from: '2026-10-01', to: '2026-10-30' });
  /* a custom range that is not a preset steps on as custom */
  assert.deepEqual(stepRange({ from: '2026-11-01', to: '2026-11-03' }, 1, today), { preset: 'custom', from: '2026-11-04', to: '2026-11-06' });
  /* one day has no range step (the day arrows handle it) */
  assert.equal(stepRange({ from: '2026-11-29', to: '2026-11-29' }, -1, today), null);
});

await ok('fix 2: the multi-day hero number and its stats are the whole range', () => {
  const bk = [1, 2, 3, 4, 5, 6, 7].map(v => ({ key: 'd' + v, value: v * 100 }));
  /* the metric's own range total wins */
  assert.deepEqual(rangeTotals({ sales: { value: 2800, compare: { value: 2000 } }, spend: { value: 700 }, nc: { value: 20 }, bk }), { sales: 2800, then: 2000, spend: 700, nc: 20 });
  /* no range total: the sum of the days, never the last day alone */
  const t = rangeTotals({ sales: { value: null }, spend: {}, nc: {}, bk, cb: bk.map(x => ({ value: x.value / 2 })) });
  assert.equal(t.sales, 2800); assert.equal(t.then, 1400); assert.equal(t.spend, null);
  const home = read('pages/home/index.js');
  const blk = home.slice(home.indexOf('async drawBuckets('), home.indexOf('async drawDay('));
  assert.match(blk, /heroNumber\(\{ value: tot\.sales/, 'the hero prints the range total');
  assert.doesNotMatch(blk, /heroNumber\(\{ value: cur/, 'never one bucket');
  assert.match(blk, /stepRange\(win, -1, this\.today\)/); assert.match(blk, /setChoice\(back\)/); assert.match(blk, /setChoice\(on\)/);
  assert.match(blk, /stat\('Store MER'[^\n]*tot\.sales \/ bs/, 'Store MER of the whole range');
  assert.doesNotMatch(blk, /this\.setDay\(/, 'no bucket picking on a multi-day range');
});

await ok('fix 4: the panel accent is clipped to the panel radius', () => {
  const css = read('pages/metric/styles.js');
  const rule = (css.match(/\.mp\.mx-panel::before \{[^}]*\}/) || [''])[0];
  assert.match(rule, /inset: 0/, 'covers the panel');
  assert.match(rule, /border-radius: inherit/, 'takes the panel radius');
  assert.match(rule, /clip-path: inset\(0 round/, 'clipped at the radius');
  assert.match(rule, /100% 2px no-repeat/, 'a 2px strip painted inside the rounded box');
  assert.match(css, /\.mp-right\.mx-panel \{ --mx-r: var\(--r-card\) 0 0 var\(--r-card\); \}/);
  assert.match(css, /\.mp-bottom\.mx-panel \{ --mx-r: 20px 20px 0 0; \}/);
});

await ok('fix 8: month pace prints "N% of plan" and draws no triangle', () => {
  const p = paceRow({ value: 79000, plan: 50000 });
  assert.equal(p.fill, 1); assert.ok(p.over);
  assert.equal(paceWord(p, 'sales'), '158% of plan');
  assert.equal(paceWord(p, 'spend'), '158% of plan · Over');
  assert.equal(paceWord(paceRow({ value: 25000, plan: 50000 }), 'sales'), '50% of plan');
  assert.equal(paceWord(paceRow({ value: 25000, plan: null }), 'sales'), null);
  const src = read('kit/monthpace.js');
  assert.doesNotMatch(src, /mpc-ov|border-left: \d+px solid|transparent;\s*border-bottom/, 'no triangle marker');
  assert.match(src, /paceWord\(p, r\.kind\)/);
});

await ok('fix 10: Edit layout saves each change, Done leaves, Reset to default layout asks in the page', () => {
  const src = read('kit/tiles.js');
  assert.match(src, /editing \? 'Done' : 'Edit layout'/);
  assert.doesNotMatch(src, /'Customize'|Use Customize/);
  assert.match(src, /btn\('Reset to default layout'/);
  /* every change goes through commit, and commit saves at once */
  assert.match(src, /const commit = \(next, msg\) => \{ layout = next; saveLayout\(gid, o\.brandId, layout\);/);
  const sets = [...src.matchAll(/\blayout = (?!next\b)/g)].map(m => src.slice(m.index - 60, m.index + 40));
  assert.ok(sets.every(t => /loadLayout|resetLayout/.test(t)), 'only load and reset set the layout outside commit: ' + sets.join(' | '));
  /* reset: the kit's in-page dialog, never the browser's */
  assert.match(src, /import \{ popover, toast, confirm(, select)? \} from '\.\/overlay\.js'/);
  assert.match(src, /await confirm\(\{ title: 'Reset to the default layout\?'/);
  assert.doesNotMatch(src, /window\.confirm|globalThis\.confirm/);
  const reset = src.slice(src.indexOf('async function askReset'), src.indexOf('function openCatalog'));
  assert.ok(reset.indexOf('await confirm') < reset.indexOf('resetLayout('), 'asks before it resets');
  assert.match(reset, /if \(!yes\) \{/, 'No keeps the layout');
  /* the status line says changes save as they are made */
  assert.match(src, /Changes save as you make them/);
  /* the confirm is in-app (kit/overlay.js) */
  assert.match(read('kit/overlay.js'), /A small in-app dialog, never the browser one/);
});

done('livefix');
