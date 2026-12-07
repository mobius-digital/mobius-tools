/* Tracking > Side by side (own tracking PR 5): our own tracking against Triple Whale. All brands: one row per brand
   (GET /api/attr/compare-all, last platform click, the 14 days ending yesterday). A row opens the brand: the window
   picker, per platform, the top 20 Meta ads by spend with the "within 15% or 2 orders" mark, the coverage strip, and
   the cutover checks with the number behind each (GET /api/attr/compare). Read only. Every orders and sales column names
   its model and carries its source's logo (rule 4). */

import { h, swap, pill, empty, srcIcon, segmented } from '../../kit.js';
import { sheet } from '../../kit/overlay.js';
import { numText } from '../../kit/number.js';
import { APP_NAME } from '../../config.js';
import { style as abStyle } from '../all-brands/style.js';
import { style as apStyle } from '../approvals/style.js';
import { cmpColumns, adColumns, adMark, gateRows, coverageStrip, compareBrands, compareAsk, pctText, platformName, ageNote, CMP_WINS, AGE_NOTE, WHY_NOTE } from './cmpmodel.js';
import { span as dates } from '../approvals/model.js';
import { SOURCES } from '../../sources.js';
import { loadCompare, loadCompareAll } from './reads.js';

const fig = (label, value, sub) => h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, label), h('span', { class: 'v' }, value), sub ? h('span', { class: 's' }, sub) : null);
/* a blank cell read as broken (audit 12-06): an unknown value says No data */
const val = (v, f) => (v == null ? 'No data' : f === 'ratio' ? pctText(v) : numText(v, f === 'money' ? 'money' : 'count'));
/* short header, the logo says whose; the full label (model and window) is the hover title */
const th = c => h('th', { scope: 'col', title: c.label }, c.source ? srcIcon(c.source, { size: 12 }) : null, c.source ? ' ' : null, c.short || c.label);
/** Our share of Triple Whale as a small bar to 100% (the line is parity). */
const shareBar = v => (v == null ? 'No data' : h('span', { style: 'display:inline-flex;align-items:center;gap:8px;white-space:nowrap' },
  h('span', { style: 'position:relative;display:inline-block;width:72px;height:6px;border-radius:3px;background:var(--line,rgba(127,127,127,.25));overflow:hidden' },
    h('span', { style: `position:absolute;left:0;top:0;bottom:0;width:${Math.max(2, Math.min(100, Math.round(v * 100)))}%;border-radius:3px;background:${v >= 0.9 ? 'var(--good,#3fb950)' : v >= 0.5 ? 'var(--warn,#d29922)' : 'var(--bad,#f85149)'}` })),
  pctText(v)));

export function comparePage(el, ctx, data) {
  const rows = compareBrands(data);
  const passing = rows.filter(r => r.pass).length, withLc = rows.filter(r => r.hasLc).length;
  const head = h('div', { class: 'ab-strip' },
    fig('Brands', numText(rows.length, 'count'), `${withLc} with our own data`),
    fig('Ready to switch', numText(passing, 'count'), 'every check passed, 28 days run'),
    fig('Window', data && data.from ? dates(data.from, data.to) : 'Not read yet', 'last platform click'));
  const ask = compareAsk(rows);
  const q = h('div', null, h('p', { class: 'ap-lab' }, ask.q), h('p', { class: 'ap-where' }, ask.a));
  const notes = [h('p', { class: 'ap-note' }, AGE_NOTE)];
  if (!rows.length) return swap(el, h('div', { class: 'ab' }, q, head, empty({ title: 'No brands to compare yet', text: 'Brands show here once their store sends orders.', icon: 'grid' })));
  const cols = cmpColumns('lastPlatformClick', '30', APP_NAME);
  const table = h('div', { class: 'ab-card' }, h('div', { class: 'ab-scroll' }, h('table', { class: 'ab-t' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Brand'), th(cols[0]), th(cols[1]), th(cols[2]),
      h('th', { scope: 'col', title: 'Web orders we saw the visit for' }, 'Visit seen'), h('th', { scope: 'col', title: 'The 5 checks before we switch from Triple Whale. Open a brand to see each one.' }, 'Checks'), h('th', { scope: 'col', title: 'Days of our own data, 28 needed' }, 'Days'))),
    h('tbody', null, rows.map(r => h('tr', { onClick: () => openBrand(r) },
      h('td', null, h('span', { class: 'ab-name' }, h('span', null, r.name))),
      h('td', null, val(r.tw, 'count')), h('td', null, r.hasLc ? val(r.lc, 'count') : 'No data yet'), h('td', null, shareBar(r.ratio)),
      h('td', null, val(r.coverage, 'ratio')),
      h('td', null, r.pass ? pill('good', 'Ready') : pill('quiet', `${r.passed} of ${r.apply} pass`)),
      h('td', null, numText(r.daysRun, 'count'))))))));
  swap(el, h('div', { class: 'ab' }, q, head, table, ...notes));
}

function openBrand(r) {
  const body = h('div', { class: 'ap-sheet' });
  const out = h('div');
  let win = '30';
  const load = () => {
    swap(out, h('p', { class: 'ap-note' }, 'Reading both sides...'));
    loadCompare(r.act, { win }).then(d => swap(out, ...brandBody(d, win))).catch(e => swap(out, h('p', { class: 'ap-err' }, (e && e.message) || 'Could not read the comparison.')));
  };
  swap(body, h('p', { class: 'ap-lab' }, `Window for ${APP_NAME}`), segmented(CMP_WINS, win, id => { win = id; load(); }, { label: 'Click window', size: 'sm' }), out);
  load();
  return sheet({ title: r.name, sub: `${APP_NAME} and Triple Whale, side by side`, body });
}

function table(cols, rows, first) {
  return h('div', { class: 'ab-scroll' }, h('table', { class: 'ab-t' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, first.label), ...cols.map(th), ...(first.extra ? [h('th', { scope: 'col' }, first.extra)] : []))),
    h('tbody', null, rows.map(x => h('tr', null, h('td', null, first.cell(x)), ...cols.map(c => h('td', null, val(x[c.key], c.format))), ...(first.extraCell ? [h('td', null, first.extraCell(x))] : []))))));
}

export function brandBody(d, win = '30') {
  const cols = cmpColumns(d.model, win, APP_NAME);
  const g = gateRows(d.gates || {});
  const cov = coverageStrip(d.coverage);
  const ads = adColumns(d.model, win, APP_NAME);
  return [
    h('p', { class: 'ap-where' }, d.lc_from ? `Our own data from ${dates(d.lc_from)}${d.pixel_from ? `, our pixel from ${dates(d.pixel_from)}` : ''}. ${dates(d.from, d.to)}.` : `No ${APP_NAME} data for this brand yet. ${dates(d.from, d.to)}.`),
    h('p', { class: 'ap-lab' }, `Checks before switching: ${g.pass ? 'all pass' : `${g.passed} of ${g.apply} pass`}, ${g.daysRun} of 28 days run`),
    ...g.rows.map(x => h('div', { class: 'ap-row' }, h('span', { class: 'ap-what' }, h('b', null, x.label), h('small', null, x.why ? `${x.why} ${x.text}` : x.text)), h('span', { class: 'ap-acts' }, pill(x.tone, x.word)))),
    h('p', { class: 'ap-lab' }, 'Per platform'),
    table(cols, d.platforms || [], { label: 'Platform', cell: x => platformName(x.platform, SOURCES) }),
    ageNote(win) ? h('p', { class: 'ap-note' }, ageNote(win)) : null,
    h('p', { class: 'ap-note' }, WHY_NOTE),
    h('p', { class: 'ap-lab' }, 'Top 20 Meta ads by spend'),
    (d.ads || []).length ? table(ads, d.ads, { label: 'Ad', cell: x => x.name, extra: 'Match', extraCell: x => { const m = adMark(x); return m.word ? pill(m.tone, m.word) : ''; } })
      : h('p', { class: 'ap-note' }, 'No Meta ad spent in this window.'),
    h('p', { class: 'ap-lab' }, 'Coverage'),
    cov ? h('p', { class: 'ap-where' }, cov.line) : h('p', { class: 'ap-note' }, 'Coverage is worked out each morning; nothing stored for this window yet.'),
    cov && cov.parts.length ? h('p', { class: 'ap-note' }, cov.parts.join(', ') + '.') : null,
    cov && cov.zero.length ? h('p', { class: 'ap-warn' }, `Days with orders and no visits: ${cov.zero.join(', ')}.`) : null,
  ];
}

export default {
  title: 'Tracking',
  controls: [],
  async load() { return loadCompareAll(); },
  render(el, ctx, data) {
    abStyle(); apStyle();
    comparePage(el, ctx, data);
  },
};
