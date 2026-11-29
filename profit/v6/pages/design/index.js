/* #/design: the visual sheet. Every token and every kit part on sample-world data (pages/design/sample.js).
   No API, no metrics.js. A sticky bar sets the theme, the width (the laptop and phone widths draw the sheet
   inside a centered frame of that width) and reduced motion. Query flags for screenshots: &theme=dark, &w=390. */

import {
  swap, h, s, put, ic, svgNode, addStyles, button, iconButton, pill, statusDot, count, delta, sourceBadge, sourceLine, segmented, tabs, field, toggle, checkbox,
  card, section, avatar, defined, tooltip,
  metricCard, metricGrid, metricSheet,
  calendar, datePicker, dateButton, compareButton,
  dataTable, attributionPicker, columnChooser,
  sheet, drawer, popover, select, menuButton, toast, lightbox, confirm,
  sparkline, barChart, lineChart, stackedBar, legend,
  adCard, adDetail, openAd, callChip,
  empty, skeleton, errorState, staleStamp, aiNote,
} from '../../kit.js';
import { ICON_NAMES, SOURCE_IDS, CHIP_IDS, sourceLogo, sourceName, mark } from '../../icons.js';
import { DUR, EASE, HOVER, reduced, enter, leave } from '../../motion.js';
import { phoneMock } from '../../shell.js';
import { fmtValue, money, x, pct, num, datesLabel } from '../../fmt.js';
import { PRESETS as RANGE_PRESETS } from '../../window.js';
import { APP_NAME, AI_NAME } from '../../config.js';
import * as D from './sample.js';
import { emberSec, promoView, EMBER_CSS } from './ember.js';
import { gallerySec, GALLERY_CSS } from './gallery.js';

const TODAY = '2026-11-28';
const wait = (v, ms = 450) => new Promise(r => setTimeout(() => r(v), ms));
const qs = () => { const p = new URLSearchParams(location.search); const hq = location.hash.split('?')[1]; if (hq) new URLSearchParams(hq).forEach((v, k) => p.set(k, v)); return p; };

/* ---------- the bar ---------- */
function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'system') { delete root.dataset.theme; } else root.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]:not([media])') || document.head.appendChild(h('meta', { name: 'theme-color' }));
  meta.content = getComputedStyle(document.body).backgroundColor;
}
/* theme= and w= stay in the address, so a reload or a shared link opens the same sheet */
function keepInUrl(key, val, dflt) {
  try { const p = new URLSearchParams(location.search); if (val == null || val === dflt) p.delete(key); else p.set(key, val); const q = p.toString(); history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch {}
}
function applyMotion(on) { if (on) document.documentElement.dataset.motion = 'reduced'; else delete document.documentElement.dataset.motion; }

function bar(state, rerender) {
  const inFrame = qs().get('frame') === '1';
  return h('div', { class: 'ds-bar', role: 'toolbar', 'aria-label': 'Design sheet settings' },
    segmented([{ id: 'light', label: 'Light', icon: 'sun' }, { id: 'dark', label: 'Dark', icon: 'moon' }], state.theme, t => { state.theme = t; applyTheme(t); keepInUrl('theme', t); rerender('theme'); }, { label: 'Theme', size: 'sm' }),
    !inFrame && segmented([{ id: '1440', label: 'Desktop 1440' }, { id: '1024', label: 'Laptop 1024' }, { id: '390', label: 'Phone 390' }], state.w, w => { state.w = w; keepInUrl('w', w, '1440'); rerender('width'); }, { label: 'Width', size: 'sm' }),
    toggle({ label: 'Reduced motion', checked: state.reduced, onChange: v => { state.reduced = v; applyMotion(v); } }),
    h('span', { class: 'sp' }),
    h('nav', { class: 'ds-jump', 'aria-label': 'Sections' }, menuButton('Jump to', SECTIONS.map(([id, t]) => ({ label: t, onPick: () => document.getElementById('ds-' + id)?.scrollIntoView({ block: 'start' }) })), { size: 'sm', kind: 'ghost' })));
}

/* ---------- section frame ---------- */
const SECTIONS = [['ember', 'Ember kit'], ['color', 'Color'], ['type', 'Type'], ['space', 'Spacing, radius, elevation'], ['motion', 'Motion'], ['icons', 'Icons and source logos'], ['controls', 'Buttons and controls'],
  ['metrics', 'Metric cards'], ['msheet', 'Metric sheet'], ['dates', 'Date picker and compare'], ['table', 'Data table'], ['ads', 'Ad cards'], ['charts', 'Charts'], ['overlays', 'Overlays'],
  ['states', 'States'], ['shell', 'Shell'], ['store', 'Composed: Store']];
const code = t => h('code', { class: 'ds-code' }, t);
function sec(id, ...kids) {
  const t = SECTIONS.find(x => x[0] === id)[1];
  const n = SECTIONS.findIndex(x => x[0] === id) + 1;
  return h('section', { class: 'ds-sec', id: 'ds-' + id, 'aria-labelledby': 'ds-h-' + id }, h('header', { class: 'ds-sh' }, h('span', { class: 'ds-n num' }, String(n).padStart(2, '0')), h('h2', { id: 'ds-h-' + id }, t)), kids);
}
const sample = (label, node, note) => h('figure', { class: 'ds-s' }, h('div', { class: 'ds-st' }, node), h('figcaption', null, code(label), note && h('span', { class: 'muted' }, note)));

/* ---------- 1. color ---------- */
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const rgbOf = str => { const m = String(str).match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0]; };
const alphaOf = str => { const m = String(str).match(/[\d.]+/g); return m && m.length > 3 ? +m[3] : 1; };
/* an alpha token reads as it lands: composited over the surface it sits on */
const over = (fg, a, bg) => fg.map((v, i) => v * a + bg[i] * (1 - a));
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function swatch(token, on = '--surface', { text = false, ratio: showRatio = true } = {}) {
  const box = h('div', { class: 'sw-c', style: { background: `var(${token})` } });
  const info = h('span', { class: 'sw-r num muted' });
  const el = h('div', { class: 'sw-i' }, box, h('div', { class: 'sw-m' }, code(token), info));
  requestAnimationFrame(() => {
    const probe = h('i', { style: { color: `var(${token})`, display: 'none' } }); el.append(probe);
    const bgp = h('i', { style: { color: `var(${on})`, display: 'none' } }); el.append(bgp);
    const c = getComputedStyle(probe).color, bgc = getComputedStyle(bgp).color;
    const a = alphaOf(c), seen = over(rgbOf(c), a, rgbOf(bgc));
    const hex = '#' + seen.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
    const r = ratio(seen, rgbOf(bgc));
    info.textContent = !showRatio ? `${hex}${a < 1 ? ' over ' + on.slice(2) : ''}` : `${hex}  ${r.toFixed(1)}:1 on ${on.slice(2)}${text ? (r >= 4.5 ? ' text ok' : r >= 3 ? ' large only' : ' not for text') : ''}`;
    probe.remove(); bgp.remove();
  });
  return el;
}
function colorSec() {
  const ramp = ['--ember-50', '--ember-100', '--ember-200', '--ember-300', '--ember-400', '--ember-500', '--ember-600', '--ember-700', '--ember-800', '--ember-900'];
  return sec('color',
    h('div', { class: 'ds-grid4' },
      sample('--grad', h('div', { class: 'grad-b', style: { background: 'var(--grad)' } }), 'Mark, primary, counts'),
      sample('--grad-h', h('div', { class: 'grad-b', style: { background: 'var(--grad-h)' } }), 'Bars, progress, underlines'),
      sample('--grad-chart', h('div', { class: 'grad-b', style: { background: 'var(--grad-chart)' } }), 'Area under a lead line'),
      sample('--wash', h('div', { class: 'grad-b', style: { background: 'var(--wash), var(--surface)', boxShadow: 'var(--sh-1)' } }), 'Hero card')),
    h('h3', { class: 'ds-sub' }, 'Ember ramp'), h('div', { class: 'sw-row' }, ramp.map(t => swatch(t))),
    h('div', { class: 'ds-grid2' },
      h('div', null, h('h3', { class: 'ds-sub' }, 'Neutrals'), h('div', { class: 'sw-list' }, ['--bg', '--bg-sunk', '--surface', '--surface-2', '--rail', '--row-hover', '--selected', '--line', '--line-strong'].map(t => swatch(t, '--surface', { ratio: false })))),
      h('div', null, h('h3', { class: 'ds-sub' }, 'Text'), h('div', { class: 'sw-list' }, ['--ink', '--ink-2', '--muted', '--faint', '--brand-ink'].map(t => swatch(t, '--surface', { text: true }))),
        h('h3', { class: 'ds-sub' }, 'Status, always with a word'), h('div', { class: 'sw-list' }, [['--good', '--good-bg'], ['--warn', '--warn-bg'], ['--bad', '--bad-bg']].map(([t, b]) => swatch(t, b, { text: true }))),
        h('div', { class: 'ds-row' }, pill('good', 'On goal'), pill('warn', 'Close to goal'), pill('bad', 'Over goal'), pill('brand', 'Selected'), pill('quiet', 'Quiet')))),
    h('h3', { class: 'ds-sub' }, 'Data and platforms'),
    h('div', { class: 'sw-row' }, ['--ember-500', '--slate', '--muted', '--c-meta', '--c-google', '--c-tiktok', '--c-amazon', '--c-email', '--c-other'].map(t => swatch(t))),
    h('p', { class: 'muted ds-p' }, 'Text on an ember fill is dark ink (', code('--on-brand'), '), never white: white on #FF7A1A is under 3:1. ', button('Primary action', { kind: 'primary', size: 'sm' })));
}

/* ---------- 2. type ---------- */
function typeSec() {
  const rows = [['--fs-11', '11/16', 'Caps label, chip'], ['--fs-12', '12/16', 'Meta, source line, column head'], ['--fs-13', '13/20', 'Body, table cell, control (the base)'], ['--fs-14', '14/20', 'Card title'],
    ['--fs-16', '16/24', 'Section title, sheet title'], ['--fs-20', '20/24', 'Tile number'], ['--fs-24', '24/28', 'Page title'], ['--fs-32', '32/36', 'The one hero number']];
  return sec('type',
    h('div', { class: 'ty-list' }, rows.map(([t, m, use], i) => h('div', { class: 'ty-r' }, h('span', { class: 'ty-m' }, code(t), h('span', { class: 'muted' }, m)),
      h('span', { style: { fontSize: `var(${t})`, lineHeight: `var(--lh-${t.slice(5)})`, fontWeight: i >= 5 ? 600 : i === 3 || i === 4 ? 600 : 400, letterSpacing: i >= 5 ? '-0.02em' : null } }, i >= 5 ? '$90,500' : use)))),
    h('div', { class: 'ds-grid3' },
      card({ title: 'Weights in use' }, h('p', { style: { fontWeight: 400 } }, '400 Regular: body copy'), h('p', { style: { fontWeight: 500 } }, '500 Medium: labels and controls'), h('p', { style: { fontWeight: 600 } }, '600 Semibold: titles and numbers'), h('p', { class: 'mono' }, 'Geist Mono: NG-48210, 2026-11-27 14:02')),
      card({ title: 'Tabular numbers' }, h('table', { class: 'tbl dense' }, h('tbody', null, [[90500, 3.62], [81200, 3.6089], [4800, 11.4], [1039, 0.94]].map(([a, b]) => h('tr', null, h('td', { class: 'r num' }, money(a)), h('td', { class: 'r num' }, x(b))))))),
      card({ title: 'A long headline' }, h('p', { class: 'ds-long' }, 'Black Friday week held a 3.62x store MER while spend rose 11% across Meta and Google'))),
    h('p', { class: 'ds-72' }, 'Body copy stops at 72 characters a line so a note reads in one sweep. Store MER is whole store sales for each dollar of ad spend, and it is worked out here from two sources: Shopify for sales and each ad platform for spend. A number never shows without its source, its window and when it was read.'));
}

/* ---------- 3. space ---------- */
function spaceSec() {
  return sec('space',
    h('div', { class: 'ds-grid3' },
      card({ title: 'Spacing, 4px grid' }, h('div', { class: 'sp-list' }, [1, 2, 3, 4, 5, 6, 8, 10].map(n => h('div', { class: 'sp-r' }, code('--sp-' + n), h('i', { style: { width: `var(--sp-${n})` } }), h('span', { class: 'muted num' }, n * 4 + 'px'))))),
      card({ title: 'Radius, four values' }, h('div', { class: 'rad-list' }, [['--r-chip', '6'], ['--r-ctl', '10'], ['--r-card', '16'], ['--r-pill', '999']].map(([t, v]) => h('div', { class: 'rad-r' }, h('i', { style: { borderRadius: `var(${t})` } }), code(t), h('span', { class: 'muted num' }, v))))),
      card({ title: 'Sizes' }, h('dl', { class: 'facts' }, [['Control', '36 / 28'], ['Touch target', '44'], ['Row', '32 / 40'], ['Rail', '232 / 56'], ['Top bar', '52'], ['Tab bar', '56'], ['Sheet', '560 / 720'], ['Content max', '1680']].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', { class: 'num' }, b)))))),
    h('h3', { class: 'ds-sub' }, 'Elevation, both themes'),
    h('div', { class: 'ds-grid2' }, ['theme-light', 'theme-dark'].map(t => h('div', { class: 'elev ' + t }, ['--sh-1', '--sh-2', '--sh-3'].map((sh, i) => h('div', { class: 'elev-b', style: { boxShadow: `var(${sh})` } }, code(sh), h('span', { class: 'muted' }, ['Cards, tiles', 'Popovers, menus', 'Sheets, lightbox'][i]))),
      h('div', { class: 'elev-b', style: { boxShadow: 'var(--sh-ember)', background: 'var(--grad)', color: 'var(--on-brand)' } }, code('--sh-ember'), h('span', null, 'Primary only'))))));
}

/* ---------- 4. motion ---------- */
function motionSec() {
  const demo = kind => {
    const box = h('div', { class: 'mo-box' }, kind);
    const stage = h('div', { class: 'mo-stage' }, box);
    const row = h('div', { class: 'mo-r' }, stage,
      button('Enter', { size: 'sm', onClick: () => enter(box, kind) }), button('Leave', { size: 'sm', kind: 'ghost', onClick: async () => { await leave(box, kind); box.style.opacity = ''; box.getAnimations().forEach(a => a.cancel()); } }),
      h('span', { class: 'muted num' }, `${kind === 'sheet' ? DUR.sheet : kind === 'fade' ? DUR.fast : DUR.pop}ms in, ${Math.round((kind === 'sheet' ? DUR.sheet : kind === 'fade' ? DUR.fast : DUR.pop) * 0.7)}ms out`));
    return row;
  };
  const tipB = button('Hover me', { size: 'sm' }); tooltip(tipB, `Opened after ${HOVER.open}ms. The next one opens at once for ${HOVER.warm}ms.`);
  const tipB2 = button('Then me', { size: 'sm' }); tooltip(tipB2, 'Warm: no wait.');
  return sec('motion',
    h('div', { class: 'ds-grid2' },
      card({ title: 'Enter and leave', note: 'Ease out ' + EASE.out + '. Transform and opacity only.' }, ['sheet', 'popover', 'toast', 'fade'].map(demo)),
      card({ title: 'Press, tooltip, curves' },
        h('div', { class: 'ds-row' }, button('Press me', { kind: 'primary' }), h('span', { class: 'muted' }, 'Scales to .97 in ' + DUR.press + 'ms')),
        h('div', { class: 'ds-row' }, tipB, tipB2, h('span', { class: 'muted' }, `Open ${HOVER.open}ms, close ${HOVER.close}ms`)),
        h('dl', { class: 'facts' }, [['--dur-1', '120ms hover, press'], ['--dur-2', '180ms popover, toast'], ['--dur-3', '240ms sheet'], ['--ease-out', 'entering'], ['--ease-in-out', 'moving on screen'], ['Chart first draw', '400ms, once']].map(([a, b]) => h('div', null, h('dt', null, code(a)), h('dd', null, b)))),
        h('p', { class: 'muted' }, 'Reduced motion right now: ', h('b', null, reduced() ? 'on' : 'off'), '. Transforms are dropped and fades stay at 120ms.'))));
}

/* ---------- 5. icons ---------- */
function iconsSec() {
  return sec('icons',
    h('div', { class: 'ic-grid' }, ICON_NAMES.map(n => h('div', { class: 'ic-i' }, ic(n), h('span', null, n)))),
    h('h3', { class: 'ds-sub' }, 'Source logos at 14 and 20, light and dark'),
    h('p', { class: 'muted' }, 'Official marks from Simple Icons (CC0). A lettered chip means the official file is not in the repo yet (ICONS.md).'),
    h('div', { class: 'ds-grid2' }, ['theme-light', 'theme-dark'].map(t => h('div', { class: 'logos ' + t }, SOURCE_IDS.map(id => h('div', { class: 'logo-i' }, svgNode(sourceLogo(id, 14)), svgNode(sourceLogo(id, 20)), h('span', null, sourceName(id)), h('span', { class: 'muted mono' }, CHIP_IDS.includes(id) ? id + ', needs official file' : id)))))),
    h('div', { class: 'ds-row' }, sourceBadge(D.SRC.shopify, { label: true }), sourceBadge(D.SRC.meta, { label: true }), sourceBadge(D.SRC.google), sourceLine(D.M.meta_roas), h('code', { class: 'ds-code' }, 'sourceBadge / sourceLine')));
}

/* ---------- 6. controls ---------- */
function controlsSec() {
  const kinds = ['primary', 'secondary', 'ghost', 'danger'];
  const many = D.BRANDS.concat(['Ridgeview Outfitters', 'Cedar Lane Coffee', 'Bluewater Swim', 'Oak & Ember Candles', 'Prairie Seed Co'].map((n, i) => ({ id: 'brand_x' + i, slug: 'x' + i, name: n, color: ['#5B6B8C', '#8A3B12', '#2B4A6F', '#7A5A1E', '#2F6B5E'][i] })));
  return sec('controls',
    h('div', { class: 'ds-grid2' },
      card({ title: 'Buttons', note: 'button(label, { kind, size, icon, busy, disabled })' },
        kinds.map(k => h('div', { class: 'ds-row' }, button(k === 'primary' ? 'Apply dates' : k === 'danger' ? 'Turn off ad' : k === 'ghost' ? 'Cancel' : 'Open orders', { kind: k }), button('Small', { kind: k, size: 'sm' }), button('With icon', { kind: k, icon: k === 'danger' ? 'close' : 'store' }), button('Saving', { kind: k, busy: true }), button('Disabled', { kind: k, disabled: true, title: 'Read only preview' }))),
        h('div', { class: 'ds-row' }, iconButton('refresh', { label: 'Refresh' }), iconButton('columns', { label: 'Columns', kind: 'secondary' }), iconButton('more', { label: 'More actions', size: 'sm' }), iconButton('close', { label: 'Close', disabled: true }), count(6), count(12, 'quiet'), statusDot('good', 'Live'), statusDot('warn', 'Learning'), statusDot('bad', 'Rejected'), statusDot('quiet', 'Off'))),
      card({ title: 'Choices' },
        h('div', { class: 'ds-row' }, segmented(['Data only', 'My rules', 'Rules + AI'].map(t => ({ id: t, label: t })), 'My rules', () => {}, { label: 'Suggestion mode' })),
        h('div', { class: 'ds-row' }, h('span', { class: 'muted' }, 'Notifications'), segmented(D.NOTIFY_PRESETS, 'needs', () => {}, { label: 'Notification preset', size: 'sm' })),
        tabs([{ id: 'campaigns', label: 'Campaigns', count: 3 }, { id: 'adsets', label: 'Ad sets', count: 5 }, { id: 'ads', label: 'Ads', count: 11 }], 'campaigns', () => {}, { label: 'Meta level' }),
        h('div', { class: 'ds-row' }, toggle({ label: 'Hands off this brand', checked: true }), toggle({ label: 'Show paused' }), toggle({ label: 'Locked', disabled: true })),
        h('div', { class: 'ds-row' }, checkbox({ label: 'Meta spend', checked: true }), checkbox({ label: 'Triple Whale sales' }), checkbox({ label: 'Not allowed', disabled: true })))),
    h('div', { class: 'ds-grid3' },
      card({ title: 'Fields' }, field({ label: 'Goal ROAS', hint: 'Meta only. Store MER has its own goal.', inputmode: 'decimal', value: '2.2', autocomplete: 'off' }), field({ label: 'Order number', error: 'No order matches NG-4821.', value: 'NG-4821', autocomplete: 'off' })),
      card({ title: 'Select' },
        h('div', { class: 'ds-col' },
          select({ value: '7d', label: 'Window', options: [{ value: '7d', label: 'Last 7 days' }, { value: '14d', label: 'Last 14 days' }, { value: '30d', label: 'Last 30 days' }] }),
          select({ value: 'northlake-golf', label: 'Brand', search: true, options: many.map(b => ({ value: b.slug, label: b.name, dot: b.color })) }),
          select({ value: 'meta', label: 'Platform', options: ['meta', 'google', 'tiktok', 'amazon'].map(id => ({ value: id, label: sourceName(id), logo: id, group: id === 'amazon' ? 'Marketplaces' : 'Ad platforms' })) }))),
      card({ title: 'Menu button' }, h('div', { class: 'ds-row' },
        menuButton('Actions', [{ label: 'Open orders', icon: 'store', onPick: () => toast('Orders open in a sheet') }, { label: 'Copy link', icon: 'link', onPick: () => toast('Link copied') }, { label: 'Turn off ad', icon: 'close', danger: true, disabled: true, title: 'Read only preview' }]),
        menuButton('More', [{ label: 'Reset columns', icon: 'columns', onPick: () => toast('Columns reset') }], { iconOnly: true }), avatar(D.ME), avatar({ name: 'Jo Park' }, { size: 36 })))));
}

/* ---------- 7. metric cards ---------- */
function metricsSec() {
  const grid8 = ['store_sales', 'ad_spend', 'store_mer', 'new_customer_mer', 'cac', 'aov', 'orders', 'meta_roas', 'meta_spend', 'google_spend', 'new_customers'].map(k => D.M[k]);
  const sheetOpts = m => ({ loadSeries: k => wait({ series: m.series, compareSeries: k === 'year' && m.key === 'store_sales' ? D.SALES_YEAR_SERIES : m.compareSeries }, 250), loadOrders: m.ordersRoute ? () => wait(D.ordersFor(22860, 300)) : null });
  const open = m => metricSheet(m, sheetOpts(m));
  return sec('metrics',
    h('p', { class: 'muted ds-p' }, 'Northlake Golf, last 7 days. Click a tile for its sheet; hover for the definition.'),
    metricGrid(grid8, { heroKey: 'store_mer', onOpen: open }),
    h('h3', { class: 'ds-sub' }, 'Every state'),
    h('div', { class: 'mgrid', style: { '--cols': 4 } }, D.STATES.map(m => h('div', { class: 'ds-state' }, h('span', { class: 'pill quiet' }, m.state + (m.compare ? '' : ', no compare')), metricCard({ ...m, onRetry: () => toast('Trying Google again') }, { onOpen: open })))),
    h('h3', { class: 'ds-sub' }, 'Editable grid'),
    h('p', { class: 'muted ds-p' }, 'Drag a handle, or focus it and press Space, then the arrow keys, then Space. Add metric opens the catalog.'),
    metricGrid(['store_sales', 'orders', 'aov', 'new_customers', 'email_sales'].map(k => D.M[k]), { editable: true, onOpen: open, onReorder: ids => toast('Order saved: ' + ids.length + ' tiles'), onAdd: key => toast('Added ' + key) }));
}

/* ---------- 8. metric sheet ---------- */
function msheetSec() {
  const S = (m, tab, extra = {}) => button(m.label + ': ' + { bars: 'Bars', cmp: 'Comparison', brk: 'Breakdown', orders: 'Orders' }[tab], { icon: 'chart', onClick: () => metricSheet(m, { tab, loadSeries: k => wait({ series: m.series, compareSeries: k === 'year' && m.key === 'store_sales' ? D.SALES_YEAR_SERIES : m.compareSeries }, 250), ...extra }) });
  return sec('msheet', card({ title: 'Open the real sheet on sample data', note: 'metricSheet(metric, { loadSeries, loadBreakdown, loadOrders })' },
    h('div', { class: 'ds-row wrap' },
      S(D.M.store_sales, 'bars'), S(D.M.store_sales, 'cmp'), S(D.M.ad_spend, 'brk'), S(D.M.store_sales, 'brk'), S(D.M.store_mer, 'brk'),
      S(D.M.meta_roas, 'orders', { loadOrders: () => wait(D.ordersFor(22860, 300)) }),
      button('Sales today: Bars by hour', { icon: 'clock', onClick: () => metricSheet(D.STATES[5], { tab: 'bars' }) }))));
}

/* ---------- 9. dates ---------- */
const CMP_WORD = { none: 'No compare', previous: 'Previous period', year: 'Previous year' };
const pickedText = c => { const w = c.preset === 'custom' ? null : RANGE_PRESETS.find(p => p.id === c.preset); return `${w ? w.label : 'Custom'}, ${datesLabel(c.from, c.to)}`; };
function datesSec() {
  const live = dateButton({ value: { ...D.WIN }, today: TODAY, onChange: v => { toast('Range: ' + v.label + ', ' + v.dates); cmp.replaceWith(cmp = compareButton({ value: 'previous', window: v, onChange: k => toast('Compare: ' + CMP_WORD[k]) })); } });
  let cmp = compareButton({ value: 'previous', window: D.WIN, onChange: k => toast('Compare: ' + CMP_WORD[k]) });
  const todayCmp = compareButton({ value: 'previous', window: D.WIN_TODAY });
  return sec('dates',
    h('div', { class: 'ds-row' }, live, cmp, h('span', { class: 'muted' }, 'Today offers:'), todayCmp,
      dateButton({ value: { ...D.WIN }, today: TODAY, sale: { preset: 'sale', label: 'Black Friday week', from: '2026-11-24', to: '2026-11-28', dates: 'Nov 24 to 28' } }), h('span', { class: 'muted' }, 'with a live sale preset')),
    h('div', { class: 'card dp-inline' }, datePicker({ value: { ...D.WIN }, today: TODAY, onApply: c => toast(pickedText(c)), onCancel: () => toast('Cancelled') })),
    h('p', { class: 'muted ds-p' }, 'A whole month reads ', h('b', null, 'October'), ', never October 1 to 31. "Last N days" ends yesterday.'));
}

/* ---------- 10. table ---------- */
let MODEL = 'tw_pixel';
const MODELS = [
  { id: 'tw_pixel', label: 'Triple Whale pixel', logo: 'triple_whale', use: 'The default. Last ad clicked on that platform.' },
  { id: 'tw_first', label: 'First click', logo: 'triple_whale', use: 'Which ads open the door.' },
  { id: 'tw_last', label: 'Last click', logo: 'triple_whale', use: 'Which ads close, any channel.' },
  { id: 'tw_linear', label: 'Linear', logo: 'triple_whale', use: 'Credit split across every click.' },
  { id: 'platform', label: 'Meta', logo: 'meta', use: 'Meta’s own count, as Ads Manager shows it.' }];
const resSrc = () => MODEL === 'platform' ? 'meta' : 'triple_whale';
const rev = r => MODEL === 'platform' ? r.platformRevenue : r.revenue;
const pur = r => MODEL === 'platform' ? r.platformPurchases : r.purchases;
const cmpOf = (now, then, better) => now == null || then == null ? null : { kind: 'previous', window: D.WIN_PREV, value: then, delta: now - then, deltaPct: then ? (now - then) / then : null, better };
function metaColumns() {
  return [
    { id: 'name', label: 'Name', pinned: true, value: r => r.name, cell: r => r.name, format: 'text', width: 280 },
    { id: 'status', label: 'Status', format: 'text', sortable: false, cell: r => statusDot(r.status === 'active' ? 'good' : 'quiet', r.status === 'active' ? 'On' : 'Off'), value: r => r.status },
    { id: 'budget', label: 'Budget', format: 'money', source: 'meta', value: r => r.budget ?? null, defaultShown: true },
    { id: 'spend', label: 'Spend', format: 'money', source: 'meta', value: r => r.spend, compare: r => r.prev && cmpOf(r.spend, r.prev.spend, null), defKey: 'meta_spend' },
    { id: 'impressions', label: 'Impressions', format: 'count', source: 'meta', value: r => r.impressions },
    { id: 'cpm', label: 'CPM', format: 'money_precise', source: 'meta', value: r => r.cpm },
    { id: 'ctr', label: 'CTR', format: 'pct', source: 'meta', value: r => r.ctr },
    { id: 'clicks', label: 'Link clicks', format: 'count', source: 'meta', value: r => r.clicks },
    { id: 'atc', label: 'Add to carts', format: 'count', source: 'meta', value: r => r.atc, defaultShown: false },
    { id: 'purchases', label: 'Sales', format: 'count', get source() { return resSrc(); }, value: r => pur(r), compare: r => r.prev && MODEL !== 'platform' && cmpOf(r.purchases, r.prev.purchases, true), orders: r => MODEL !== 'platform' },
    { id: 'revenue', label: 'Sales value', format: 'money', get source() { return resSrc(); }, value: r => rev(r), compare: r => r.prev && MODEL !== 'platform' && cmpOf(r.revenue, r.prev.revenue, true), orders: r => MODEL !== 'platform' },
    { id: 'roas', label: 'ROAS', format: 'ratio', get source() { return resSrc(); }, value: r => MODEL === 'platform' ? Math.round(r.platformRevenue / r.spend * 100) / 100 : r.roas },
    { id: 'cpa', label: 'CPA', format: 'money_precise', get source() { return resSrc(); }, value: r => MODEL === 'platform' ? Math.round(r.spend / r.platformPurchases * 100) / 100 : r.cpa },
    { id: 'pp', label: 'Meta sales', format: 'count', source: 'meta', value: r => r.platformPurchases, defaultShown: true },
    { id: 'call', label: 'Suggestion', format: 'text', sortable: false, cell: r => r.call ? callChip(r.call) : '', value: r => r.call ? r.call.label : null },
    { id: 'freq', label: 'Frequency', format: 'ratio', source: 'meta', value: r => r.frequency ?? null, defaultShown: false },
  ];
}
const PRESETS = [
  { id: 'default', label: 'Default', text: 'Spend, results and the suggestion', columns: ['status', 'budget', 'spend', 'impressions', 'cpm', 'ctr', 'clicks', 'purchases', 'revenue', 'roas', 'cpa', 'pp', 'call'] },
  { id: 'delivery', label: 'Delivery', text: 'What Meta delivered', columns: ['spend', 'impressions', 'cpm', 'ctr', 'clicks', 'freq'] },
  { id: 'results', label: 'Results', text: 'Credited results by the model in use', columns: ['spend', 'purchases', 'revenue', 'roas', 'cpa', 'pp'] },
  { id: 'creative', label: 'Creative', text: 'Hook, hold and clicks', columns: ['spend', 'ctr', 'clicks', 'atc', 'call'] },
  { id: 'new', label: 'New customers', text: 'New buyers only', columns: ['spend', 'purchases', 'cpa'] }];
function tableSec() {
  const note = h('p', { class: 'tbl-note' });
  const drawNote = () => swap(note, svgNode(sourceLogo(resSrc(), 12)), ` Results by ${MODELS.find(m => m.id === MODEL).label}. Spend and delivery from `, svgNode(sourceLogo('meta', 12)), ' Meta.');
  let t;
  const picker = attributionPicker({ value: MODEL, models: MODELS, size: 'sm', onChange: id => { MODEL = id; drawNote(); t.update(D.CAMPAIGNS); toast('Results now by ' + MODELS.find(m => m.id === id).label); } });
  const cmpToggle = toggle({ label: 'Compare', checked: true, onChange: v => t.setCompare(v) });
  drawNote();
  t = dataTable({ id: 'design.meta.campaigns', label: 'Meta campaigns, ad sets and ads', columns: metaColumns(), rows: D.CAMPAIGNS, presets: PRESETS, total: D.META_TOTAL, compare: true, open: ['/c1', '/c1/as_np'],
    toolbar: [picker, cmpToggle], onRow: r => r.level === 'ad' ? openAd(r, { goal: D.GOALS.cpa, mode: 'ai', siblings: D.ADS.filter(a => a.adsetId === r.adsetId && a.id !== r.id), adset: D.SETS[r.adsetId], loadDays: () => wait(D.AD_DAYS), loadOrders: () => wait(D.ordersFor()) }) : toast((r.level === 'campaign' ? 'Campaign' : 'Ad set') + ' detail opens in the next build'),
    onOrders: (r, c) => metricSheet({ ...D.M.meta_roas, label: r.name + ': ' + c.label, value: rev(r), format: 'money', breakdown: null, series: null, attribution: MODEL }, { tab: 'orders', loadOrders: () => wait(D.ordersFor(Math.min(rev(r), 5300), Math.min(pur(r), 69))) }) });
  const mk = (state, opts) => { const x = dataTable({ id: 'design.meta.state', label: 'Table ' + state, columns: metaColumns(), rows: [], chooser: false, empty: { title: 'No ads spent in this window', text: 'Pick a longer window, or check that the ad account is connected.' } }); x.setState(state, opts); return x.el; };
  return sec('table',
    h('div', { class: 'card flush ds-tcard' }, h('div', { class: 'ds-tin' }, t.el, note)),
    h('div', { class: 'ds-grid3' },
      card({ title: 'Loading' }, mk('loading')),
      card({ title: 'Empty' }, mk('empty', { title: 'No ads spent in this window', text: 'Pick a longer window, or check the ad account.' })),
      card({ title: 'Error' }, mk('error', { title: 'Meta did not answer', text: 'The ad account sync timed out. Your saved numbers stay on screen.', onRetry: () => toast('Trying Meta again') }))));
}

/* ---------- 11. ads ---------- */
async function makeVideo() {
  try {
    const c = h('canvas', { width: 320, height: 400 }); const g = c.getContext('2d');
    const stream = c.captureStream(30); const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '' });
    const chunks = []; rec.ondataavailable = e => chunks.push(e.data);
    const done = new Promise(r => rec.onstop = r);
    rec.start(); const t0 = performance.now();
    await new Promise(res => { const f = () => { const t = (performance.now() - t0) / 1000; const gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#8FB4C9'); gr.addColorStop(1, '#456E8A'); g.fillStyle = gr; g.fillRect(0, 0, 320, 400); g.fillStyle = '#2F5D3A'; g.fillRect(0, 320, 320, 80); g.fillStyle = '#FBF8F3'; g.beginPath(); g.arc(40 + (t / 2) * 240, 300 - Math.sin(t * Math.PI / 2) * 200, 14, 0, 7); g.fill(); g.font = '700 22px Helvetica'; g.fillText('PUTTER DROP', 20, 40); t < 2 ? requestAnimationFrame(f) : res(); }; f(); });
    rec.stop(); await done;
    return URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
  } catch { return null; }
}
let VIDEO = null;
const videoUrl = async () => VIDEO || (VIDEO = await makeVideo());
function adsSec() {
  const withVideo = a => a.mediaType === 'video' ? { ...a, get videoUrl() { return VIDEO; } } : a;
  const detailOpts = a => ({ siblings: D.ADS.filter(b => b.adsetId === a.adsetId && b.id !== a.id), adset: a.adsetId === 'as_np' ? { ...D.SETS.as_np, call: D.CAMPAIGNS[0].children[0].call } : D.SETS[a.adsetId], loadDays: () => wait(D.AD_DAYS), loadOrders: () => wait(D.ordersFor()), onOrders: () => metricSheet({ ...D.M.meta_roas, label: a.name, value: a.revenue, format: 'money', series: null, breakdown: null }, { tab: 'orders', loadOrders: () => wait(D.ordersFor()) }) });
  videoUrl();
  const eight = D.ADS.slice(0, 8);
  return sec('ads',
    h('div', { class: 'adgrid' }, eight.map(a => adCard(withVideo(a), { goal: D.GOALS.cpa, mode: 'ai', detail: detailOpts(a) }))),
    h('div', { class: 'ds-grid2' },
      card({ title: 'Small rows', note: "adCard(ad, { size: 'sm' })" }, h('div', { class: 'sibs' }, D.ADS.slice(4, 9).map(a => adCard(withVideo(a), { size: 'sm', goal: D.GOALS.cpa, mode: 'rules', detail: detailOpts(a) })))),
      card({ title: 'Every suggestion', note: 'Hover for the reason and the rule' },
        h('div', { class: 'ds-row wrap' }, ['scale', 'cut', 'trim', 'refresh', 'hold', 'keep', 'wait'].map(k => callChip({ ...D.ADS[0].call, kind: k, label: { scale: 'Scale', cut: 'Cut', trim: 'Trim', refresh: 'Refresh', hold: 'Hold', keep: 'Keep', wait: 'Wait' }[k], tone: { scale: 'good', cut: 'bad', trim: 'warn', refresh: 'warn' }[k] || 'quiet', reason: 'Sample reason with the numbers.' }))),
        h('div', { class: 'ds-row wrap' }, callChip(D.ADS[5].call), h('span', { class: 'muted' }, 'expired'), callChip(D.ADS[7].call), h('span', { class: 'muted' }, 'AI suggestion'), callChip({ ...D.ADS[0].call, kind: 'mixed', label: 'Mixed', tone: 'warn', reason: 'Last 7 days says raise, today says hold.' }), h('span', { class: 'muted' }, 'mixed')),
        h('div', { class: 'ds-row wrap' },
          button('Open ad detail', { icon: 'arrow', onClick: () => openAd(withVideo(D.ADS[0]), { goal: D.GOALS.cpa, mode: 'ai', ...detailOpts(D.ADS[0]) }) }),
          button('Lightbox: image', { icon: 'image', onClick: () => lightbox([{ kind: 'image', url: D.THUMBS.wedge, name: D.ADS[0].name }, { kind: 'image', url: D.THUMBS.gift, name: D.ADS[3].name }]) }),
          button('Lightbox: video', { icon: 'video', onClick: async () => lightbox([{ kind: 'video', url: await videoUrl(), poster: D.THUMBS.putter, name: D.ADS[1].name }]) })))));
}

/* ---------- 12. charts ---------- */
function chartsSec() {
  return sec('charts',
    h('div', { class: 'ds-grid2' },
      card({ title: 'Bars by day', note: 'barChart({ series, compareSeries, goal, marks })' }, barChart({ series: D.SALES_SERIES, compareSeries: D.SALES_PREV_SERIES, format: 'money', goal: { value: 120000 / 7, name: 'Day goal ' + money(120000 / 7) }, marks: D.MARKS, height: 200, name: 'Store sales', compareName: 'Previous period' }), legend([{ label: 'Nov 21 to 27', kind: 'brand' }, { label: 'Nov 14 to 20', kind: 'cmp' }, { label: 'Day goal', kind: 'goal' }])),
      card({ title: 'Bars by hour', note: 'Today so far, to 2pm' }, barChart({ series: D.HOURS, format: 'money', height: 200, name: 'Sales' })),
      card({ title: 'Line with compare and a goal band' }, lineChart({ series: D.M.store_mer.series, compareSeries: D.M.store_mer.compareSeries, format: 'ratio', goal: D.GOALS.store, band: { from: 2.6, to: 3.2 }, height: 200, name: 'Store MER', compareName: 'Previous period' }), legend([{ label: 'Store MER', kind: 'brand' }, { label: 'Previous period', kind: 'cmp' }, { label: 'Sale goal 2.6x', kind: 'goal' }])),
      card({ title: 'Two series: sales and spend', note: 'Spend on its own axis, slate' }, lineChart({ series: D.SALES_SERIES, second: { series: D.SPEND_SERIES, name: 'Ad spend', format: 'money', ownAxis: true }, format: 'money', marks: D.MARKS, height: 200, name: 'Store sales' }), legend([{ label: 'Store sales', kind: 'brand' }, { label: 'Ad spend', kind: 'slate' }, { label: 'Chart marks: budget change, email send', color: 'var(--slate)' }]))),
    h('div', { class: 'ds-grid3' },
      card({ title: 'Sparkline' }, h('div', { class: 'ds-row' }, sparkline(D.SALES_SERIES, { width: 140, height: 32 }), sparkline(D.M.store_mer.series, { width: 140, height: 32, goal: 2.6 }), sparkline(D.SPEND_SERIES, { width: 140, height: 32, tone: 'slate' }))),
      card({ title: 'Share bar', note: 'stackedBar' }, stackedBar({ rows: D.CHANNELS.map(c => ({ label: c.name, value: c.spend, color: c.id === 'meta' ? null : c.id === 'google' ? 'var(--c-google)' : c.id === 'tiktok' ? 'var(--ink-2)' : 'var(--faint)' })), height: 12, label: 'Ad spend by channel' }),
        legend([{ label: 'Meta $19,800', kind: 'brand' }, { label: 'Google $4,800', color: 'var(--c-google)' }, { label: 'Extra $400', color: 'var(--faint)' }])),
      card({ title: 'Hero area', note: 'The hero card draws a 64px area with the goal dashed' }, metricCard(D.M.store_mer, { hero: true }))));
}

/* ---------- 13. overlays ---------- */
function overlaysSec() {
  const pb = button('Open popover', { icon: 'chevron' });
  pb.addEventListener('click', () => popover(pb, h('div', { class: 'ds-pop' }, h('b', null, 'Ad set first'), h('p', { class: 'muted' }, 'Black Friday | New people takes 75% of the campaign at a $42.86 CPA.'), button('Open the ad set', { size: 'sm', kind: 'primary' })), { label: 'Ad set note' }));
  const tt = button('Hover for a tooltip'); tooltip(tt, 'Waits 350ms, then stays while you read.');
  const def = h('span', null, 'Store MER'); defined(def, 'store_mer');
  return sec('overlays', card({ title: 'Sheet, drawer, popover, tooltip, toast, confirm' },
    h('div', { class: 'ds-row wrap' },
      button('Open sheet', { icon: 'arrow', onClick: () => { const sh = sheet({ title: 'Ad spend by channel', sub: 'Northlake Golf, last 7 days', body: h('div', { class: 'ds-col' }, h('p', null, 'A sheet traps focus, closes on Esc, the close button or the scrim, and gives focus back.'), button('Go deeper (replaces the body)', { onClick: () => sh.push({ title: 'Meta campaigns', body: h('p', null, 'Back returns to the first body. Sheets never stack.') }) })), footer: h('div', { class: 'ds-row' }, button('Close', { kind: 'ghost', onClick: () => sh.close() }), button('Open orders', { kind: 'primary', onClick: () => toast('Orders') })) }); } }),
      button('Open drawer', { icon: 'columns', onClick: () => drawer({ title: AI_NAME + ' note', sub: 'On a desktop the page stays live behind it; on a phone it opens as a sheet', body: aiNote({ text: D.AI_TEXT, asOf: new Date(Date.now() - 6 * 60e3).toISOString(), onAsk: () => toast('Ask opens in the next build') }) }) }),
      pb, tt, h('span', { class: 'muted' }, 'Hover definition:'), def),
    h('div', { class: 'ds-row wrap' },
      button('Toast', { onClick: () => toast('Columns saved for this table') }),
      button('Toast with Undo', { onClick: () => toast('Tile removed from Home', { undo: () => {} }) }),
      button('Failure toast', { onClick: () => toast('Meta did not answer. Nothing changed.', { tone: 'bad' }) }),
      button('Confirm', { kind: 'danger', onClick: async () => toast((await confirm({ title: 'Reset your columns?', text: 'Every table goes back to its default columns on this browser.', yes: 'Reset columns', tone: 'bad' })) ? 'Columns reset' : 'Kept your columns') }))));
}

/* ---------- 14. states ---------- */
function statesSec() {
  return sec('states',
    h('div', { class: 'ds-grid3' },
      card({ title: 'Empty' }, empty({ title: 'No ads spent in this window', text: 'Pick a longer window, or check the ad account is connected.', action: button('Pick dates', { size: 'sm', icon: 'calendar' }) })),
      card({ title: 'Error' }, errorState({ title: 'Shopify did not answer', text: 'The store read timed out. Try again in a minute.', savedAt: new Date(Date.now() - 50 * 60e3).toISOString(), onRetry: () => toast('Trying Shopify again') })),
      card({ title: 'Stale stamp' }, h('div', { class: 'ds-col' }, staleStamp({ asOf: new Date(Date.now() - 4 * 60e3).toISOString(), onRefresh: () => toast('Refreshing') }), staleStamp({ asOf: new Date(Date.now() - 50 * 60e3).toISOString(), onRefresh: () => {} }), staleStamp({ asOf: new Date(Date.now() - 4 * 60e3).toISOString(), busy: true })))),
    h('div', { class: 'ds-grid3' },
      card({ title: "skeleton('tile', 3)" }, skeleton('tile', 3)),
      card({ title: "skeleton('row', 4) and 'line'" }, skeleton('row', 4), skeleton('line', 2)),
      card({ title: "skeleton('chart') and 'card'" }, skeleton('chart'), skeleton('card'))),
    h('div', { class: 'ds-grid2' },
      h('div', { class: 'ds-col' }, code('aiNote, open'), aiNote({ text: D.AI_TEXT, asOf: new Date(Date.now() - 6 * 60e3).toISOString(), onAsk: () => toast('Ask opens in the next build') })),
      h('div', { class: 'ds-col' }, code('aiNote, collapsed'), aiNote({ text: D.AI_TEXT, collapsed: true }))));
}

/* ---------- 15. shell ---------- */
function shellSec() {
  const items = [{ id: 'home', label: 'Home', icon: 'home' }, { id: 'ads', label: 'Ads', icon: 'chart' }, { id: 'store', label: 'Store', icon: 'store' }, { id: 'creative', label: 'Creative', icon: 'image' }, { id: 'more', label: 'More', icon: 'menu' }];
  const ctls = [dateButton({ value: { ...D.WIN }, today: TODAY }), compareButton({ value: 'previous', window: D.WIN }), attributionPicker({ value: 'tw_pixel', models: MODELS })];
  const body = [h('div', { class: 'mgrid phone-grid' }, metricCard(D.M.store_mer, { hero: true }), ['store_sales', 'ad_spend', 'orders', 'aov'].map(k => metricCard(D.M[k]))), button('Review 2 suggestions', { kind: 'primary', cls: 'phone-act' })];
  return sec('shell', h('div', { class: 'ds-grid2 shell-demo' },
    h('div', { class: 'ds-col' }, h('p', { class: 'muted' }, 'The rail and top bar around this page are the real shell. On a phone the rail goes away, the head controls scroll sideways with a fade at both edges, and five tabs sit at the foot.'),
      h('dl', { class: 'facts' }, [['Rail', '232, collapses to 56'], ['Top bar', '52, opaque'], ['Tab bar', '56 + safe area'], ['Ask', 'Ember pill, dark ink']].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))))),
    phoneMock({ items, active: 'home', controls: ctls, title: 'Northlake Golf', body })));
}

/* ---------- 16. composed Store page ---------- */
function storeSec() {
  /* the hero takes two columns, ten tiles fill the rest: two full rows of six at 1440 */
  const tiles = ['store_sales', 'ad_spend', 'orders', 'aov', 'new_customers', 'new_customer_mer', 'cac', 'meta_spend', 'google_spend', 'meta_roas'].map(k => D.M[k]);
  const open = m => metricSheet(m, { loadOrders: m.ordersRoute ? () => wait(D.ordersFor(22860, 300)) : null });
  const ch = dataTable({ id: 'design.store.channels', label: 'Channels', chooser: false, rows: D.CHANNELS, total: D.CHANNEL_TOTAL, columns: [
    { id: 'name', label: 'Channel', pinned: true, format: 'text', cell: r => h('span', { class: 'cell-n' }, r.source && svgNode(sourceLogo(r.source, 14)), r.name), value: r => r.name, width: 200 },
    { id: 'spend', label: 'Spend', format: 'money', value: r => r.spend },
    { id: 'share', label: 'Share of spend', format: 'pct', value: r => r.share },
    { id: 'revenue', label: 'Credited sales', format: 'money', source: 'triple_whale', value: r => r.revenue },
    { id: 'purchases', label: 'Sales', format: 'count', source: 'triple_whale', value: r => r.purchases },
    { id: 'roas', label: 'ROAS', format: 'ratio', source: 'triple_whale', value: r => r.roas },
    { id: 'cpa', label: 'CPA', format: 'money_precise', source: 'triple_whale', value: r => r.cpa }] });
  return sec('store',
    h('div', { class: 'store-page' },
      h('div', { class: 'store-h' }, h('div', null, h('h3', { class: 'store-t' }, 'Store'), h('p', { class: 'muted' }, 'Northlake Golf · Last 7 days · Nov 21 to 27')), h('span', { class: 'sp' }), staleStamp({ asOf: new Date(Date.now() - 4 * 60e3).toISOString(), onRefresh: () => toast('Refreshing') })),
      h('div', { class: 'mgrid store-grid' }, metricCard(D.M.store_mer, { hero: true, onOpen: open }), tiles.map(m => metricCard(m, { onOpen: open }))),
      h('div', { class: 'store-2' },
        section({ title: 'Channels', source: D.SRC.tw, note: 'Spend from each platform, sales by Triple Whale pixel. Rows add up to the total.' }, h('div', { class: 'card flush' }, h('div', { class: 'ds-tin' }, ch.el))),
        h('div', { class: 'ds-col' }, aiNote({ text: D.AI_TEXT, asOf: new Date(Date.now() - 6 * 60e3).toISOString(), onAsk: () => toast('Ask opens in the next build') }),
          card({ title: 'Sales and spend', note: 'Nov 21 to 27' }, lineChart({ series: D.SALES_SERIES, second: { series: D.SPEND_SERIES, name: 'Ad spend', ownAxis: true }, format: 'money', height: 160, name: 'Store sales' }))))));
}

/* ---------- page ---------- */
const CSS = `
.ds { display: grid; gap: var(--sp-8); min-width: 0; grid-template-columns: minmax(0, 1fr); }
.ds-body { display: grid; gap: var(--sp-8); min-width: 0; grid-template-columns: minmax(0, 1fr); }
.ds-bar { position: sticky; top: var(--top-h); z-index: 15; display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; padding: var(--sp-2) var(--sp-3); margin: calc(-1 * var(--sp-2)) 0 0; background: var(--bg); border-radius: var(--r-card); box-shadow: var(--sh-1); }
@media (max-width: 767px) { .ds-bar { top: 0; position: relative; } }
.ds-sec { display: grid; gap: var(--sp-4); scroll-margin-top: 120px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
.ds-sh { display: flex; align-items: baseline; gap: var(--sp-3); padding-bottom: var(--sp-2); border-bottom: 1px solid var(--line); }
.ds-sh h2 { font-size: var(--fs-20); line-height: var(--lh-20); }
.ds-n { font-size: var(--fs-12); font-weight: 600; color: var(--brand-ink); }
.ds-sub { margin-top: var(--sp-2); }
.ds-code { font-family: var(--mono); font-size: var(--fs-11); color: var(--ink-2); background: var(--bg-sunk); padding: 0 var(--sp-1); border-radius: var(--r-chip); white-space: nowrap; }
.ds-p { font-size: var(--fs-12); }
.ds-72 { max-width: 72ch; color: var(--ink-2); }
.ds-row { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; }
.ds-row + .ds-row { margin-top: var(--sp-3); }
.ds-col { display: grid; gap: var(--sp-3); align-content: start; min-width: 0; }
.ds-grid2, .ds-grid3, .ds-grid4 { display: grid; gap: var(--sp-3); align-items: start; }
.ds-grid2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.ds-grid3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ds-grid4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
@media (max-width: 1100px) { .ds-grid3, .ds-grid4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) { .ds-grid2, .ds-grid3, .ds-grid4 { grid-template-columns: minmax(0, 1fr); } }
.card > .ds-row:first-child { margin-top: 0; }
.ds-s { margin: 0; display: grid; gap: var(--sp-2); }
.ds-s figcaption { display: grid; gap: 2px; font-size: var(--fs-12); }
.grad-b { height: 64px; border-radius: var(--r-ctl); }
.sw-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--sp-2); }
.sw-list { display: grid; gap: var(--sp-2); }
.sw-i { display: flex; gap: var(--sp-2); align-items: center; min-width: 0; }
.sw-c { width: 40px; height: 40px; border-radius: var(--r-ctl); flex: none; box-shadow: inset 0 0 0 1px var(--line); }
.sw-m { display: grid; gap: 2px; min-width: 0; }
.sw-r { font-size: var(--fs-11); }
.sw-m .ds-code { white-space: normal; overflow-wrap: anywhere; }
.ty-list { display: grid; }
.ty-r { display: grid; grid-template-columns: 160px 1fr; gap: var(--sp-4); align-items: baseline; padding: var(--sp-2) 0; border-bottom: 1px solid var(--line); min-width: 0; }
.ty-m { display: grid; gap: 2px; font-size: var(--fs-12); }
.ds-long { font-size: var(--fs-24); line-height: var(--lh-24); text-wrap: balance; }
.sp-list, .rad-list { display: grid; gap: var(--sp-2); }
.sp-r { display: grid; grid-template-columns: 72px 1fr 48px; gap: var(--sp-2); align-items: center; }
.sp-r i { display: block; height: 12px; border-radius: var(--r-pill); background: var(--grad-h); }
.rad-r { display: flex; gap: var(--sp-3); align-items: center; }
.rad-r i { width: 48px; height: 32px; background: var(--selected); box-shadow: inset 0 0 0 1.5px var(--ember-500); }
.elev { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4); padding: var(--sp-6); border-radius: var(--r-card); background: var(--bg-sunk); }
.elev-b { display: grid; gap: var(--sp-1); padding: var(--sp-4); border-radius: var(--r-card); background: var(--surface); min-height: 80px; align-content: center; }
.mo-r { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; padding: var(--sp-2) 0; border-bottom: 1px solid var(--line); }
.mo-stage { width: 112px; height: 40px; display: grid; place-items: center; border-radius: var(--r-ctl); background: var(--bg-sunk); overflow: hidden; }
.mo-box { padding: var(--sp-1) var(--sp-3); border-radius: var(--r-chip); background: var(--surface); box-shadow: var(--sh-1); font-size: var(--fs-12); font-weight: 600; }
.ic-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: var(--sp-2); }
.ic-i { display: grid; justify-items: center; gap: var(--sp-1); padding: var(--sp-3) var(--sp-1); border-radius: var(--r-ctl); background: var(--surface); box-shadow: var(--sh-1); font-size: var(--fs-11); color: var(--muted); }
.ic-i .ic { width: 20px; height: 20px; color: var(--ink); }
.logos { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--sp-2); padding: var(--sp-4); border-radius: var(--r-card); }
.logo-i { display: grid; grid-template-columns: 14px 20px 1fr; grid-template-rows: auto auto; gap: 2px var(--sp-2); align-items: center; font-size: var(--fs-12); }
.logo-i .mono { grid-column: 3; font-size: var(--fs-11); }
.ds-state { display: grid; gap: var(--sp-2); align-content: start; justify-items: start; }
.ds-state > .mcard { width: 100%; }
.dp-inline { width: max-content; max-width: 100%; overflow-x: auto; padding: var(--sp-2); }
.ds-tcard { padding: 0; }
.ds-tin { padding: var(--sp-3); display: grid; gap: var(--sp-2); min-width: 0; }
.ds-pop { display: grid; gap: var(--sp-2); padding: var(--sp-3); max-width: 280px; }
.shell-demo { align-items: start; grid-template-columns: minmax(0, 1fr) 360px; }
@media (max-width: 767px) { .shell-demo { grid-template-columns: minmax(0, 1fr); } }
.ds .adgrid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
@media (max-width: 1100px) { .ds .adgrid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .ds .adgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.store-t { font-size: var(--fs-24); line-height: var(--lh-24); }
.store-page { display: grid; gap: var(--sp-4); padding: var(--sp-4); border-radius: var(--r-card); background: var(--bg-sunk); }
.store-h { display: flex; align-items: flex-end; gap: var(--sp-3); }
.store-2 { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: var(--sp-3); align-items: start; }
@media (max-width: 1100px) { .store-2 { grid-template-columns: minmax(0, 1fr); } }
.ds-frame { display: grid; justify-items: center; }
.ds-frame iframe { border: 0; border-radius: var(--r-card); box-shadow: var(--sh-3); background: var(--bg); height: calc(100vh - 180px); max-width: 100%; }
`;

const page = {
  title: 'Design sheet',
  controls: [],
  async load() { return null; },
  render(el) {
    addStyles('ds-css', CSS + EMBER_CSS + GALLERY_CSS);
    const q = qs();
    if (q.get('promo') === '1') { if (q.get('theme')) applyTheme(q.get('theme')); swap(el, promoView()); return; }
    const state = { theme: q.get('theme') || (document.documentElement.dataset.theme) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), w: ['1024', '390'].includes(q.get('w')) && q.get('frame') !== '1' ? q.get('w') : '1440', reduced: q.get('motion') === 'reduced' || document.documentElement.dataset.motion === 'reduced' };
    applyTheme(state.theme); applyMotion(state.reduced);
    const host = h('div', { class: 'ds-body' });
    const draw = () => {
      if (state.w !== '1440') {
        const p = new URLSearchParams(location.search); p.set('frame', '1'); p.set('theme', state.theme); p.delete('w'); if (state.reduced) p.set('motion', 'reduced');
        swap(host, h('div', { class: 'ds-frame' }, h('iframe', { title: 'Design sheet at ' + state.w + ' wide', src: location.pathname + '?' + p.toString() + location.hash, style: { width: state.w + 'px' } })));
        return;
      }
      swap(host, emberSec(), gallerySec(), colorSec(), typeSec(), spaceSec(), motionSec(), iconsSec(), controlsSec(), metricsSec(), msheetSec(), datesSec(), tableSec(), adsSec(), chartsSec(), overlaysSec(), statesSec(), shellSec(), storeSec());
    };
    const barBox = h('div');
    const rerender = what => { if (what === 'width' || what === 'theme') draw(); swap(barBox, bar(state, rerender)); };
    swap(barBox, bar(state, rerender));
    swap(el, h('div', { class: 'ds' }, barBox, host));
    draw();
  },
};
export default page;
