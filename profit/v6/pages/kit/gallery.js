/* The v7 kit gallery: every shared part (kit/v7.js) in light and Charcoal, side by side, on real numbers
   (pages/kit/data.js, a snapshot). The sheet Cole approves before the page sessions start. It runs inside the app
   (#/kit) and on its own (v6/kit.html, the published copy), so it imports only the parts, the icons and config. */

import { h, ic } from '../../kit/v7-dom.js';
import { APP_NAME, AI_NAME } from '../../config.js';
import * as K from '../../kit/v7.js';
import { sourceLogo } from '../../icons.js';
import * as D from './data.js';

/* ---------- numbers ---------- */
const money = v => (v == null ? 'No data' : '$' + Math.round(v).toLocaleString('en-US'));
const short = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1000 ? '$' + (v / 1000).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
const x2 = v => (v == null || !isFinite(v) ? 'No data' : v.toFixed(2) + 'x');
const num = v => Math.round(v).toLocaleString('en-US');
const DAY = 864e5;
const dateAt = i => new Date(new Date(D.FROM + 'T12:00:00').getTime() + i * DAY);
const md = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const dow = d => d.toLocaleDateString('en-US', { weekday: 'short' });
const sum = a => a.reduce((s, v) => s + v, 0);
const N = D.SALES.length;
const last = (a, n) => a.slice(a.length - n);
const prior = (a, n) => a.slice(a.length - 2 * n, a.length - n);
const s30 = sum(last(D.SALES, 30)), p30 = sum(prior(D.SALES, 30)), sp30 = sum(last(D.SPEND, 30));
const e30 = sum(last(D.EMAIL, 30));
const WIN30 = md(dateAt(N - 30)) + ' to ' + md(dateAt(N - 1));
const pctChange = (a, b) => (b ? ((a - b) / b) * 100 : null);
const deltaChip = (a, b, goodUp = true, vs = 'the 30 days before') => { const p = pctChange(a, b); if (p == null) return null; const up = p >= 0; return K.stateChip(up === goodUp ? 'good' : 'bad', (up ? 'Up ' : 'Down ') + Math.abs(p).toFixed(0) + '% vs ' + vs); };

/* ---------- layout helpers ---------- */
const SECTIONS = [];
function section(id, title, note, build, { stack = false } = {}) { SECTIONS.push({ id, title, note, build, stack }); }
const label = t => h('div', { class: 'kx-lbl' }, t);
const row = (...kids) => h('div', { class: 'kx-row' }, ...kids);
const spec = (name, node) => h('div', { class: 'kx-spec' }, label(name), node);

/* ---------- 1. chips, pills ---------- */
section('chips', 'Chips and pills', 'Chips are flat pills you can press: one fill, a 1px border. On is an ink fill. The window pill and state pills are words, never color alone.', () => h('div', null,
  label('Filter chips: rest, on, pressed, disabled, with a count, keyboard focus, opens a menu'),
  row(K.chip('Online store'), K.chip('Meta', { on: true }), K.chip('Google', { cls: 'is-press' }), K.chip('TikTok Shop', { disabled: true, aria: 'TikTok Shop, not connected' }), K.chip('Ads to check', { count: 7 }), K.chip('Email', { cls: 'is-focus', aria: 'Email, keyboard focus shown' }),
    (() => { const c = K.chip('Last 30 days', { icon: 'calendar', menu: true }); c.addEventListener('click', () => K.dateMenu(c, { value: '30d', compare: 'the 30 days before', today: D.AS_OF.slice(0, 10), first: D.FROM, onPick: (id, a, b) => { c.querySelector('span').textContent = id === 'custom' ? md(new Date(a + 'T12:00:00')) + ' to ' + md(new Date(b + 'T12:00:00')) : K.RANGES.find(r => r.id === id).label; } })); return c; })()),
  label('Pills: the window, goal state, soon, stale'),
  row(h('span', { class: 'l7-win' }, WIN30), K.stateChip('good', 'Above goal'), K.stateChip('bad', 'Under goal'), K.stateChip(null, 'No goal set'), h('em', { class: 'l7-soon' }, 'Soon'), K.staleTag(new Date(new Date(D.AS_OF).getTime() - 14 * 60000), { now: new Date(D.AS_OF).getTime() }))));

/* ---------- 2. buttons ---------- */
section('buttons', 'Buttons', 'Flat: one fill and a 1px border, no bevel. Ember is the one primary action. Press darkens a step and scales to .97 in 100ms. A disabled button says why.', () => h('div', null,
  row(spec('Primary', K.btn('Make the change', { kind: 'yes' })), spec('Secondary', K.btn('Export')), spec('Quiet', K.btn('Not now', { kind: 'quiet' })), spec('Icon', K.btn('', { kind: 'ico', icon: 'info', aria: 'Why' }))),
  row(spec('Primary, pressed', K.btn('Make the change', { kind: 'yes is-press' })), spec('Secondary, pressed', K.btn('Export', { kind: 'is-press' })), spec('Quiet, pressed', K.btn('Not now', { kind: 'quiet is-press' })), spec('Keyboard focus', K.btn('Export', { kind: 'is-focus' })),
    spec('Disabled, with the reason', h('div', null, K.btn('Send to client', { disabled: true }), h('span', { class: 'l7-why' }, 'Needs a goal for December first.')))),
  row(spec('With an icon', K.btn('Refresh', { icon: 'refresh' })), spec('Toast with Undo', K.btn('Hide this card', { onClick: () => K.toast7({ text: 'Card hidden from Home.', undo: () => {} }) })))));

/* ---------- 3. tabs, segmented ---------- */
section('tabs', 'Tabs and segmented controls', 'Tabs switch what a card or page shows; the open one is in the address. Segmented picks one of two to four. Arrow keys move both.', () => h('div', null,
  label('Tabs'), K.tabs7({ items: [{ id: 'sales', label: 'Sales' }, { id: 'orders', label: 'Orders' }, { id: 'aov', label: 'AOV' }, { id: 'new', label: 'New customers' }], value: 'sales' }),
  h('div', { class: 'kx-gap' }),
  label('Segmented'), row(K.seg({ items: ['Day', 'Week', 'Month'], value: 'Day', label: 'Bars by' }), K.seg({ items: ['Data only', 'Suggestions'], value: 'Suggestions', label: 'Mode' }))));

/* ---------- 4. tiles ---------- */
section('tiles', 'Tiles and stat tiles', 'One row of KPI tiles per page at most. Every number says its window and where it comes from (the badge), and opens its pop-up. A sparkline is the one small chart a tile may hold. Change metric picks any metric from any connected platform.', () => {
  const c = K.card({ title: 'Last 30 days', win: WIN30 });
  const mer = last(D.SALES, 30).map((v, i) => ({ label: md(dateAt(N - 30 + i)), value: v / last(D.SPEND, 30)[i] }));
  const pop = (title, value, rows, text) => () => K.metricPop({ title, value, win: WIN30, rows, text });
  c.append(h('div', { class: 'kx-tiles' },
    K.tile({ src: 'shopify', label: 'Store sales', value: s30, fmt: money, win: '30 days', sub: deltaChip(s30, p30), onClick: pop('Store sales', money(s30), [['Online store', money(s30)], ['The 30 days before', money(p30)]], 'Shopify total sales minus tax, online store only.') }),
    K.tile({ src: 'meta', label: 'Ad spend', value: sp30, fmt: money, win: '30 days', onClick: pop('Ad spend', money(sp30), [['All platforms', money(sp30)]], 'Every platform\'s own spend.') }),
    K.tile({ src: 'tw', label: 'MER', value: s30 / sp30, fmt: x2, win: '30 days', sub: h('div', { class: 'kx-spark' }, K.spark({ points: mer, fmt: x2, label: 'MER by day' })), onClick: pop('MER', x2(s30 / sp30), [['Store sales', money(s30)], ['Ad spend', money(sp30)]], 'Online store sales over all ad spend.') }),
    K.tile({ src: 'shopify', label: 'Orders', value: sum(last(D.ORDERS, 30)), fmt: num, win: '30 days', onClick: pop('Orders', num(sum(last(D.ORDERS, 30))), [['Paid orders', num(sum(last(D.ORDERS, 30)))]], 'Paid online store orders, above $0.') })));
  // pin any metric: the picker lists every platform; one not connected says so
  const PICK = [
    { id: 'shopify', connected: true, metrics: [{ id: 'sales', label: 'Store sales', note: 'Total sales minus tax, online store' }, { id: 'orders', label: 'Orders', note: 'Paid orders above $0' }, { id: 'aov', label: 'AOV', note: 'Sales over orders' }, { id: 'new', label: 'New customers', note: 'First orders' }] },
    { id: 'meta', connected: true, metrics: [{ id: 'spend', label: 'Meta spend', note: "Meta's own" }, { id: 'cpm', label: 'CPM', note: 'Cost per 1,000 impressions' }, { id: 'ctr', label: 'CTR', note: 'Link clicks over impressions' }] },
    { id: 'tw', connected: true, metrics: [{ id: 'mer', label: 'MER', note: 'Online store sales over all ad spend' }, { id: 'roas', label: 'Meta ROAS', note: 'Last platform click' }, { id: 'ncmer', label: 'New customer MER', note: 'New customer sales over all ad spend' }] },
    { id: 'google', connected: true, metrics: [{ id: 'gspend', label: 'Google spend', note: "Google's own" }, { id: 'groas', label: 'Google ROAS', note: 'Triple Whale last platform click', src: 'tw' }] },
    { id: 'klaviyo', connected: true, metrics: [{ id: 'email', label: 'Email sales', note: 'Placed orders from email and SMS' }] },
    { id: 'tts', connected: false, metrics: [{ id: 'ttsales', label: 'TikTok Shop sales', note: '' }] }];
  const VAL = { sales: [s30, money], orders: [sum(last(D.ORDERS, 30)), num], aov: [s30 / sum(last(D.ORDERS, 30)), money], spend: [D.PLATFORM_60.meta / 2, money], mer: [s30 / sp30, x2], email: [e30, money], gspend: [D.PLATFORM_60.google / 2, money] };
  let pinned = { src: 'shopify', id: 'orders' };
  const slot = h('div', { class: 'kx-pin' });
  const drawPin = () => {
    const v = VAL[pinned.id];
    const t = K.tile({ src: pinned.src, label: PICK.find(p => p.id === pinned.src).metrics.find(m => m.id === pinned.id).label, value: v ? v[0] : null, text: v ? null : 'Example only', fmt: v ? v[1] : null, win: '30 days' });
    const ch = K.btn('Change metric', { kind: 'quiet', icon: 'refresh', onClick: () => K.metricPicker({ platforms: PICK, value: pinned, onPick: m => { pinned = m; drawPin(); } }) });
    slot.replaceChildren(t, ch);
  };
  drawPin();
  c.append(h('div', { class: 'kx-gap' }), label('A pinned tile, with its source and Change metric'), slot);
  return c;
});

/* ---------- 5. table ---------- */
section('table', 'Tables', 'A real table: sortable headers, numbers right, totals row, sticky header. On a phone each row stacks to the name and the two numbers that matter.', () => {
  const rows = D.BRANDS_7D.map(b => ({ ...b, cpa: b.spend / b.sales, roas: b.rev / b.spend }));
  const T = rows.reduce((a, b) => ({ spend: a.spend + b.spend, sales: a.sales + b.sales, rev: a.rev + b.rev }), { spend: 0, sales: 0, rev: 0 });
  const c = K.card({ title: 'Meta by brand', win: 'Last 7 days', answer: 'Sales and ROAS are Triple Whale last platform click; spend is Meta\'s own.' });
  const tbl = density => K.table7({ density,
    cols: [{ key: 'name', label: 'Brand' }, { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true }, { key: 'sales', label: 'Sales', num: true, fmt: num }, { key: 'cpa', label: 'CPA', num: true, fmt: money },
      { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: (v, r) => (r.goal ? h('span', { class: 'kx-roas ' + (v >= r.goal ? 'good' : 'bad') }, ic(v >= r.goal ? 'arrow-up' : 'arrow-down'), x2(v), h('small', null, v >= r.goal ? 'Above goal' : 'Under goal')) : x2(v)) }],
    rows, sortKey: 'spend', total: { name: 'All brands', spend: T.spend, sales: T.sales, cpa: T.spend / T.sales, roas: T.rev / T.spend },
    onRow: r => K.metricPop({ title: r.name, value: x2(r.roas), win: 'Last 7 days', rows: [['Spend', money(r.spend)], ['Sales', num(r.sales)], ['CPA', money(r.cpa)], ['Goal ROAS', x2(r.goal)]], text: r.roas >= r.goal ? 'Above its goal ROAS.' : 'Under its goal ROAS.' }) });
  const host = h('div', null, tbl('comfy'));
  c.append(h('div', { class: 'kx-dens' }, K.seg({ items: [{ id: 'comfy', label: 'Comfortable, 44px' }, { id: 'compact', label: 'Compact, 32px' }], value: 'comfy', label: 'Row height', onChange: v => host.replaceChildren(tbl(v)) })), host);
  return c;
});

section('paths', 'Names, channel rows and click paths', 'A name cell carries the platform mark (a color dot here) and a quiet line under it. A logo row shows every channel an order touched, first click first; the one that got the credit has an ink ring and says so on hover and to a screen reader. A path lists the touches oldest first and ends on the order. Example orders, not a real store.', () => {
  const c = K.card({ title: 'Orders and the clicks before them', win: 'Last 7 days', answer: 'Open an order to see its path. The ring is the credited channel under Last click.' });
  const ch = (label, on) => ({ label, on });
  const rows = [
    { id: 'a', order: '#1042', when: 'Dec 4, 9:12pm', src: K.nameCell({ color: 'var(--meta)', label: 'Spring wedges, broad', sub: 'Paid ads' }), path: [ch('Meta'), ch('Google', true)], total: 212 },
    { id: 'b', order: '#1041', when: 'Dec 4, 6:40pm', src: K.nameCell({ color: 'var(--email)', label: 'Weekend email', sub: 'No paid click' }), path: [ch('Meta', true), ch('Klaviyo')], total: 96.5 },
    { id: 'c', order: '#1039', when: 'Dec 3, 11:02am', src: K.nameCell({ color: 'var(--tiktok-c)', label: 'Creators, US', sub: 'Paid ads' }), path: [ch('TikTok', true)], total: 148 },
  ];
  const steps = [
    { title: 'Meta', when: '3 days before', body: [h('p', null, 'Holiday › Broad › Gift guide video')] },
    { title: 'Google', when: 'Same day', flag: 'Credited: Last click', body: [h('p', null, 'Brand search'), h('p', null, 'Landed on ', h('code', null, '/products/wedge-56'))] },
    { end: true, title: 'Bought $212.00', when: 'Dec 4, 9:12pm', body: [h('p', null, '2 products in the cart')] },
  ];
  c.append(K.table7({ rows, onRow: () => K.sheet7({ title: '#1042', body: K.pathList({ steps }) }),
    cols: [{ key: 'order', label: 'Order', sort: false }, { key: 'when', label: 'When', sort: false }, { key: 'src', label: 'Last campaign', sort: false, fmt: v => v },
      { key: 'path', label: 'Channels touched', sort: false, keep: true, fmt: v => K.logoRow({ items: v }) }, { key: 'total', label: 'Total', num: true, sort: false, keep: true, fmt: v => '$' + v.toFixed(2) }] }),
    K.well('', K.pathList({ steps })),
    h('p', { class: 'l7-note' }, 'Sources: ', K.srcBadge('meta'), ' ', K.srcBadge('google'), ' ', K.srcBadge('tiktok'), ' ', K.srcBadge('tw')));
  return c;
});

section('treetable', 'Tree table and search', 'Campaigns, ad sets and ads in one table, like Ads Manager. A disclosure opens a row; the info button opens its sheet. Each level sorts inside its parent, ArrowRight opens, ArrowLeft closes. Search by name keeps the match and the rows above it. Fictional rows.', () => {
  const ad = (id, name, spend, roas) => ({ id, name, spend, roas });
  const rows = [
    { id: 'c1', name: 'Winter sale', spend: 4200, roas: 2.8, children: [
      { id: 's1', name: 'Winter sale | New people', spend: 3100, roas: 2.4, children: [ad('a1', 'Snow hat | Video', 1900, 2.1), ad('a2', 'Snow hat | Still', 1200, 2.9)] },
      { id: 's2', name: 'Winter sale | Past buyers', spend: 1100, roas: 3.9, children: [ad('a3', 'Gift box | Still', 1100, 3.9)] }] },
    { id: 'c2', name: 'Evergreen', spend: 2600, roas: 2.2, children: [{ id: 's3', name: 'Everyone', spend: 2600, roas: 2.2, children: [ad('a4', 'Founder story | Video', 2600, 2.2)] }] }];
  const match = (list, q) => list.reduce((out, r) => { const kids = match(r.children || [], q); if (r.name.toLowerCase().includes(q) || kids.length) out.push({ ...r, children: r.name.toLowerCase().includes(q) ? r.children : kids }); return out; }, []);
  const c = K.card({ title: 'Campaigns, ad sets and ads', win: 'Last 7 days', answer: 'Spend is the platform’s own; ROAS is Triple Whale last platform click.' });
  const cols = [{ key: 'name', label: 'Name', name: true }, { key: 'spend', label: 'Spend', num: true, keep: true, fmt: money }, { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: x2 }];
  const host = h('div');
  const draw = q => { const list = q ? match(rows, q.toLowerCase()) : rows; host.replaceChildren(K.treeTable7({ cols, rows: list, sortKey: 'spend', open: q ? ['c1', 'c2', 's1', 's2', 's3'] : ['c1'], onRow: r => K.metricPop({ title: r.name, value: x2(r.roas), win: 'Last 7 days', rows: [['Spend', money(r.spend)]] }), empty: 'Nothing matches "' + q + '".' }).el); };
  const find = K.search7({ label: 'Search by name', placeholder: 'Search by name, like Winter', onInput: v => draw(v.trim()) });
  draw('');
  c.append(h('div', { class: 'l7-tbar' }, find.el), host);
  return c;
});

/* what a card shows for ?state=... (the address opens a state for review) */
const STATE_BODIES = {
  empty: () => K.stateBox({ kind: 'empty', title: 'No sales in this window', text: 'The store is connected; nothing was sold in these 30 days.' }),
  filtered: () => K.stateBox({ kind: 'filtered', title: 'No days match "paymnt"', text: 'Check the spelling or clear the search.', action: 'Clear the search' }),
  loading: () => K.skeleton7('line'),
  stale: () => h('div', null, K.staleTag(new Date(D.AS_OF).getTime() - 14 * 60000, { now: new Date(D.AS_OF).getTime() }), K.skeleton7('line')),
  error: () => K.stateBox({ kind: 'error', title: 'Shopify did not answer', text: 'The last read failed at 10:58 AM. Your filters are kept.', action: 'Retry' }),
  noaccess: () => K.stateBox({ kind: 'noaccess', title: 'Store sales are for the team', text: 'Ask the account owner for access if you need it.' }),
};

/* ---------- 6. charts ---------- */
const T2 = (a, b) => ({ cols: [{ key: 'k', label: a, sort: false }, { key: 'v', label: b, num: true, fmt: money }] });
const tOf = (points, a, b = 'Store sales') => ({ ...T2(a, b), rows: points.map(p => ({ k: p.tip?.t || p.label, v: p.value })) });
const barsDay = (n, opts = {}) => last(D.SALES, n).map((v, i) => { const d = dateAt(N - n + i); return { label: md(d).replace(/^\w+ /, ''), sub: i === 0 || d.getDate() === 1 ? md(d).split(' ')[0] : null, value: v, prev: n <= 14 ? prior(D.SALES, n)[i] : null, tip: { t: dow(d) + ', ' + md(d), v: money(v), s: 'Spend ' + money(last(D.SPEND, n)[i]) + ', MER ' + x2(v / last(D.SPEND, n)[i]) } }; });
function weeks() { const out = []; for (let i = N % 7; i + 7 <= N; i += 7) { const s = sum(D.SALES.slice(i, i + 7)), p = sum(D.SPEND.slice(i, i + 7)); out.push({ label: md(dateAt(i)), value: s, tip: { t: 'Week of ' + md(dateAt(i)), v: money(s), s: 'MER ' + x2(s / p) } }); } return out; }
function months() { const m = {}; D.SALES.forEach((v, i) => { const k = dateAt(i).toLocaleDateString('en-US', { month: 'short' }); (m[k] = m[k] || { s: 0, p: 0, d: 0 }); m[k].s += v; m[k].p += D.SPEND[i]; m[k].d++; }); return Object.entries(m).map(([k, o]) => ({ label: k, sub: o.d < 28 ? o.d + ' days' : null, value: o.s, tip: { t: k + ' 2026' + (o.d < 28 ? ', ' + o.d + ' days in the window' : ''), v: money(o.s), s: 'MER ' + x2(o.s / o.p) } })); }

section('line', 'Line with compare', 'This period solid in ember, the period before dashed. Scrub with the pointer, a finger or the arrow keys; one tooltip beside the point.', () => {
  const c = K.card({ title: 'Store sales by day', win: WIN30, answer: K.stateParam() ? null : money(s30) + ', ' + (pctChange(s30, p30) >= 0 ? 'up ' : 'down ') + Math.abs(pctChange(s30, p30)).toFixed(0) + '% on the 30 days before.' });
  const cur = last(D.SALES, 30).map((v, i) => ({ label: md(dateAt(N - 30 + i)), value: v, tip: { t: dow(dateAt(N - 30 + i)) + ', ' + md(dateAt(N - 30 + i)), v: money(v), s: '30 days earlier ' + money(prior(D.SALES, 30)[i]) } }));
  c.append(K.byState(() => K.withTable(K.lineChart({ axis: short, cur, prev: prior(D.SALES, 30).map(v => ({ value: v })), legend: ['Last 30 days', 'The 30 days before'], from: md(dateAt(N - 30)), to: md(dateAt(N - 1)), fmt: money }),
    { cols: [{ key: 'k', label: 'Day', sort: false }, { key: 'v', label: 'Last 30 days', num: true, fmt: money }, { key: 'p', label: 'The 30 days before', num: true, fmt: money }], rows: cur.map((p, i) => ({ k: p.tip.t, v: p.value, p: prior(D.SALES, 30)[i] })) }), STATE_BODIES));
  return c;
});
section('chan', 'Channels on one chart', 'One line per channel, colored by the channel and never by rank, one y-axis, a legend, one crosshair that names every channel at that day. Amazon is gold and TikTok Shop is pink so neither reads as ember or as a goal color.', () => {
  const n = 30, base = last(D.SALES, n);
  const wobble = (i, k) => 0.75 + ((Math.sin(i * 1.7 + k) + 1) / 2) * 0.5;
  const amz = base.map((v, i) => Math.round(v * 0.22 * wobble(i, 1))), tts = base.map((v, i) => Math.round(v * 0.09 * wobble(i, 2)));
  const em = last(D.EMAIL, n), meta = base.map((v, i) => Math.max(0, Math.round(v * 0.45 * wobble(i, 3))));
  const labels = Array.from({ length: n }, (_, i) => md(dateAt(N - n + i)));
  const series = [{ label: 'Meta', color: 'var(--meta)', values: meta }, { label: 'Email', color: 'var(--email)', values: em }, { label: 'Amazon', color: 'var(--amz)', values: amz }, { label: 'TikTok Shop', color: 'var(--tts)', values: tts }];
  const c = K.card({ title: 'Sales by channel', win: WIN30, answer: 'Meta is Triple Whale last platform click, email is Klaviyo. The Amazon and TikTok Shop lines are example numbers until Brand settings counts them in MER.' });
  c.append(K.withTable(K.channelLines({ series, labels, fmt: money, axis: short }),
    { cols: [{ key: 'k', label: 'Day', sort: false }, ...series.map((s, j) => ({ key: 's' + j, label: s.label, num: true, fmt: money }))], rows: labels.map((l, i) => Object.fromEntries([['k', l], ...series.map((s, j) => ['s' + j, s.values[i]])])) }));
  return c;
});
section('bars', 'Bars by day, week and month', 'The bucket follows the range and the title says which. Neutral bars, ember on the best one, 4px tops, a quiet y-axis. Hover brightens, click pins.', () => {
  const tbl = (pts, a) => tOf(pts, a);
  const pick = (i, p) => K.metricPop({ title: p.tip.t, value: p.tip.v, win: D.BRAND, rows: [['Store sales', p.tip.v]], text: p.tip.s });
  const day = K.card({ title: 'Sales by day', win: 'Last 14 days' }); const d14 = barsDay(14); day.append(K.withTable(K.barChart({ points: d14, axis: short, legend: [h('span', null, h('i', { class: 'sw' }), 'Sales'), h('span', null, h('i', { class: 'sb' }), 'Best day'), h('span', null, h('i', { class: 'ds' }), 'The 14 days before')], onPick: pick, height: 220 }), tbl(d14, 'Day')));
  const wk = K.card({ title: 'Sales by week', win: 'Last 8 weeks' }); const wks = weeks(); wk.append(K.withTable(K.barChart({ points: wks, axis: short, bestLabel: 'Best week', onPick: pick, height: 200 }), tbl(wks, 'Week')));
  const mo = K.card({ title: 'Sales by month', win: 'Oct 6 to Dec 4' }); const mos = months(); mo.append(K.withTable(K.barChart({ points: mos, axis: short, bestLabel: 'Best month', onPick: pick, height: 200 }), tbl(mos, 'Month')));
  return h('div', { class: 'kx-col' }, day, wk, mo);
});
section('stack', 'Stacked bars', 'One column per day split into parts by series: a channel and its parts (email inside store sales, campaigns over flows), colored by the series and never by rank, 2px between parts, a key above. No ember best bar here: color already says which part it is. Same hover, scrub and table view as the other bars.', () => {
  const n = 14, store = last(D.SALES, n), em = last(D.EMAIL, n);
  const points = store.map((v, i) => { const d = dateAt(N - n + i), e = Math.min(em[i], v); return { label: md(d), sub: n <= 10 ? dow(d) : null, parts: { email: e, rest: v - e },
    tip: { t: dow(d) + ', ' + md(d), v: 'Email and SMS ' + money(e), s: 'Store ' + money(v) + ', ' + (v ? Math.round((e / v) * 100) : 0) + '% from email and SMS' } }; });
  const series = [{ id: 'email', label: 'Email and SMS', color: 'var(--email)' }, { id: 'rest', label: 'Rest of store sales', color: 'color-mix(in oklab, var(--ink) 16%, var(--surface))' }];
  const c = K.card({ title: 'How much of the store email made', win: 'Last 14 days', answer: Math.round((sum(em) / sum(store)) * 100) + '% of store sales came from email and SMS.' });
  c.append(K.withTable(K.stackBars({ series, points, axis: short, height: 220, label: 'Email and SMS inside store sales by day' }),
    { cols: [{ key: 'd', label: 'Day', keep: true }, { key: 's', label: 'Store sales', num: true, fmt: money }, { key: 'e', label: 'Email and SMS', num: true, fmt: money, keep: true }],
      rows: points.map(p => ({ d: p.label, s: p.parts.email + p.parts.rest, e: p.parts.email })) }));
  return c;
});
section('hours', 'Hourly bars', 'Today so far by hour, in a well. Hours not yet run are dashed.', () => {
  const c = K.card({ title: 'Dec 4 by hour', win: 'Central time', answer: money(sum(D.HOUR_SALES)) + ' in store sales on ' + money(sum(D.HOUR_SPEND)) + ' of ad spend, MER ' + x2(sum(D.HOUR_SALES) / sum(D.HOUR_SPEND)) + '.' });
  const hr = i => (i % 12 || 12) + (i < 12 ? 'a' : 'p');
  const hp = D.HOUR_SALES.map((v, i) => ({ label: hr(i), value: v, tip: { t: hr(i) + 'm', v: money(v), s: 'Spend ' + money(D.HOUR_SPEND[i]) } }));
  c.append(K.withTable(K.well('kx-wellpad', K.barChart({ inWell: true, points: hp, axis: short, bestLabel: 'Best hour', height: 180, labelEvery: 3 })),
    { cols: [{ key: 'k', label: 'Hour', sort: false }, { key: 'v', label: 'Store sales', num: true, fmt: money }, { key: 's', label: 'Ad spend', num: true, fmt: money }], rows: hp.map((p, i) => ({ k: p.tip.t, v: p.value, s: D.HOUR_SPEND[i] })) }));
  return c;
});
section('split', 'Split bar and donut', 'A color follows the channel, never its rank. The split bar is for one total in parts; the donut only for a share of five slices or fewer.', () => {
  const other = Math.max(0, s30 - D.META_TW_30 - e30);
  const parts = [{ label: 'Meta', value: D.META_TW_30, color: 'var(--meta)' }, { label: 'Email', value: e30, color: 'var(--email)' }, { label: 'Direct and other', value: other, color: 'var(--direct)' }];
  const a = K.card({ title: 'Where sales came from', win: '30 days', answer: 'Triple Whale last platform click for Meta, Klaviyo for email, the rest of online store sales after both.' });
  const ptbl = ps => ({ cols: [{ key: 'label', label: 'Source', sort: false }, { key: 'value', label: 'Amount', num: true, fmt: money }], rows: ps });
  a.append(K.withTable(K.stackBar({ parts, fmt: money, label: 'Store sales by source' }), ptbl(parts)));
  const sm = sum(last(D.SPEND, 60));
  const b = K.card({ title: 'Ad spend by platform', win: 'Last 60 days' });
  const dparts = [{ label: 'Meta', value: D.PLATFORM_60.meta, color: 'var(--meta)' }, { label: 'Google', value: D.PLATFORM_60.google, color: 'var(--google)' }, { label: 'Other', value: Math.max(0, sm - D.PLATFORM_60.meta - D.PLATFORM_60.google), color: 'var(--direct)' }];
  b.append(K.withTable(K.donut({ parts: dparts, fmt: money, center: { v: short(sm), l: 'all platforms' }, label: 'Ad spend by platform' }), ptbl(dparts)));
  return h('div', { class: 'kx-col' }, a, b);
});
section('funnel', 'Funnel', 'Each bar is its share of the first step; the step rate sits under it. The biggest drop is said in words.', () => {
  const c = K.card({ title: 'From visit to order', win: 'Dec 4', answer: 'Triple Whale pixel.' });
  c.append(K.withTable(K.funnel({ steps: D.FUNNEL, fmt: num }), { cols: [{ key: 'label', label: 'Step', sort: false }, { key: 'value', label: 'People', num: true, fmt: num }, { key: 'r', label: 'Of the step before', num: true, fmt: v => (v == null ? 'Start' : v.toFixed(1) + '%') }], rows: D.FUNNEL.map((s, i) => ({ ...s, r: i ? (s.value / D.FUNNEL[i - 1].value) * 100 : null })) }));
  return c;
});
section('rank', 'Ranked bars', 'For names too long to sit under a column (products, pages, devices): a row per item, longest first, ember on the top row. Hover dims the rest a step, a press opens the item. Phone: the bar drops under the name.', () => {
  const rows = [['Carver 02 Black', 41, 9214], ['Stryker Wedge', 28, 6105], ['Eclipse Mallet', 19, 4880], ['Lucky Rope Hat', 52, 1734], ['Gold Ball Marker', 37, 612]]
    .map(([label, n, v]) => ({ label, sub: n + ' orders', value: v, valueText: money(v), tip: { t: label, v: money(v), s: n + ' orders' } }));
  const c = K.card({ title: 'What sold most', win: 'Last 30 days', answer: 'Carver 02 Black made the most, ' + money(9214) + '.' });
  c.append(K.withTable(K.rankBars({ rows, label: 'Products by sales', onPick: () => {} }), { cols: [{ key: 'label', label: 'Product' }, { key: 'value', label: 'Sales', num: true, fmt: money }], rows }));
  return c;
});
section('combo', 'Combinations (UpSet)', 'Which things happen together, when there are more than three of them and a Venn stops reading. A dot per set, joined in a row; the bar is how many. Biggest first, ember on the top row. Example numbers.', () => {
  const sets = [{ id: 'meta', label: 'Meta', color: 'var(--meta)' }, { id: 'google', label: 'Google', color: 'var(--google)' }, { id: 'tiktok', label: 'TikTok', color: 'var(--tiktok)' }];
  const rows = [[['meta'], 2460], [['google'], 1390], [['meta', 'google'], 600], [['tiktok'], 220], [['meta', 'tiktok'], 110], [['google', 'tiktok'], 50], [['meta', 'google', 'tiktok'], 40]]
    .map(([members, v]) => ({ members, value: v, valueText: num(v) + ' orders', sub: Math.round((v / 4870) * 100) + '% of orders' }));
  const c = K.card({ title: 'Which ad channels reached the same buyers', win: 'Last 30 days', answer: '800 orders clicked ads on more than one channel. Example numbers.' });
  c.append(K.withTable(K.comboBars({ sets, rows, label: 'Orders by the ad channels they clicked', onPick: () => {} }), { cols: [{ key: 'name', label: 'Channels', sort: false }, { key: 'value', label: 'Orders', num: true, fmt: num }], rows: rows.map(r => ({ ...r, name: r.members.join(' and ') })) }));
  return c;
});
section('combologo', 'Combinations with logos', 'The same combinations for ad channels, in logo mode: give every set a logo (icons.js sourceLogo) and each row leads with the logos joined by "+" and the names. Rows with hl are ember (here: more than one channel). Example numbers.', () => {
  const sets = [['meta', 'Meta'], ['google', 'Google'], ['tiktok', 'TikTok']].map(([id, label]) => ({ id, label, logo: sourceLogo(id, 16) }));
  const rows = [[['meta', 'google'], 600], [['meta', 'tiktok'], 110], [['google', 'tiktok'], 50], [['meta', 'google', 'tiktok'], 40], [['meta'], 2460], [['google'], 1390], [['tiktok'], 220]]
    .map(([members, v]) => ({ members, hl: members.length > 1, name: members.length > 1 ? members.map(m => m[0].toUpperCase() + m.slice(1)).join(' + ') : members[0][0].toUpperCase() + members[0].slice(1) + ' only', value: v, valueText: num(v), sub: Math.round((v / 4870) * 100) + '%' }));
  const c = K.card({ title: 'Buyers who clicked more than one channel', win: 'Last 30 days', answer: '800 orders came from buyers who clicked two or more channels. Example numbers.' });
  c.append(K.comboBars({ sets, rows, label: 'Orders by the channels the buyer clicked', onPick: () => {} }));
  return c;
});
section('goalbars', 'Bars against a goal line', 'A dashed ink line across the bars for a goal or a cost (cost to win a customer, a target). Its words sit at the right end. Never a color on the bars. Example numbers.', () => {
  const pts = [['First order', 58], ['Day 30', 61], ['Day 60', 68], ['Day 90', 74], ['Day 180', 88], ['Day 365', 106]].map(([label, v]) => ({ label, value: v, tip: { t: label, v: money(v), s: v >= 39.81 ? (v / 39.81).toFixed(2) + 'x the cost to win' : 'Under the cost to win' } }));
  const c = K.card({ title: 'What a customer is worth over time', win: 'All order history', answer: 'A new customer passes the $39.81 it costs to win them with the first order. Example numbers.' });
  c.append(K.barChart({ points: pts, axis: v => '$' + Math.round(v), goal: { value: 39.81, label: 'Cost to win $39.81' }, best: false, height: 220 }));
  return c;
});
section('heat', 'Heatmap: when people buy', 'Weekday down the side, time of day across the top. Three steps plus gray: calm, busy, peak, with the legend under it. A cell with no data is a dashed ring, never a fourth color.', () => {
  // the weekday shape from the last 8 weeks of sales, the hour shape from the hourly read; real cells come from order times
  const wk = Array.from({ length: 7 }, () => []);
  last(D.SALES, 56).forEach((v, i) => { const d = (dateAt(N - 56 + i).getDay() + 6) % 7; wk[d].push(v); });
  const wAvg = wk.map(a => sum(a) / a.length), wMean = sum(wAvg) / 7;
  const blocks = Array.from({ length: 12 }, (_, b) => D.HOUR_SALES[b * 2] + D.HOUR_SALES[b * 2 + 1]);
  const bSum = sum(blocks) || 1;
  const rowsL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const hr = i => (i % 12 || 12) + (i < 12 ? 'a' : 'p');
  const cols = blocks.map((_, b) => hr(b * 2) + ' to ' + hr(b * 2 + 2));
  const cells = rowsL.map((_, d) => blocks.map(v => Math.round(wAvg[d] * (v / bSum))));
  cells[2][1] = null;
  const c = K.card({ title: 'When people buy', win: 'Last 8 weeks', answer: 'Store sales by weekday and time of day, Central time. Darker means more sales; the busiest slots are peak.' });
  c.append(K.withTable(K.heatmap({ rows: rowsL.map(r => r.slice(0, 3)), cols, cells, fmt: money, label: 'Store sales by weekday and time of day', xTitle: 'Time of day, two-hour blocks', yTitle: 'Weekday', colLabel: (_, i) => (i % 3 === 0 ? hr(i * 2) : ''),
    tip: (r, ci, v) => ({ t: rowsL[r] + ', ' + cols[ci], v: v == null ? 'No data (shown as a gap)' : money(v), s: v == null ? null : 'Average for this slot' }) }),
    { cols: [{ key: 'k', label: 'Weekday', sort: false }, ...cols.map((w, i) => ({ key: 'b' + i, label: w, num: true, sort: false, fmt: v => (v == null ? 'No data' : money(v)) }))], rows: rowsL.map((r, ri) => Object.fromEntries([['k', r], ...cols.map((_, i) => ['b' + i, cells[ri][i]])])) }));
  void wMean;
  return c;
});

/* ---------- 6b. every chart type, and when to use it ---------- */
section('charts', 'Charts: which one, when', 'Eight kinds, each with the question it answers. Pick by the question, never by looks.', () => {
  const one = (title, use, node) => { const k = K.card({ title, answer: 'Use it when ' + use }); k.append(node); return k; };
  const n30 = last(D.SALES, 30);
  const line = K.lineChart({ axis: short, cur: n30.map((v, i) => ({ label: md(dateAt(N - 30 + i)), value: v })), prev: prior(D.SALES, 30).map(v => ({ value: v })), legend: ['Last 30 days', 'The 30 days before'], from: md(dateAt(N - 30)), to: md(dateAt(N - 1)), fmt: money });
  const bar = K.barChart({ points: barsDay(14).map(p => ({ ...p, prev: null })), axis: short, height: 160 });
  const sm = sum(last(D.SPEND, 60));
  const donut = K.donut({ parts: [{ label: 'Meta', value: D.PLATFORM_60.meta, color: 'var(--meta)' }, { label: 'Google', value: D.PLATFORM_60.google, color: 'var(--google)' }, { label: 'Other', value: Math.max(0, sm - D.PLATFORM_60.meta - D.PLATFORM_60.google), color: 'var(--direct)' }], fmt: money, center: { v: short(sm), l: 'ad spend' }, label: 'Ad spend by platform' });
  const fun = K.funnel({ steps: D.FUNNEL, fmt: num });
  const hm = K.heatmap({ rows: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], cols: ['Morning', 'Afternoon', 'Evening'], cells: [0, 1, 2, 3, 4, 5, 6].map(d => [0, 1, 2].map(k => Math.round(sum(D.HOUR_SALES.slice(6 + k * 6, 12 + k * 6)) * (0.8 + ((d * 3 + k) % 5) / 10)))), fmt: money, label: 'Sales by weekday and part of the day', xTitle: 'Part of the day', yTitle: 'Weekday' });
  const coh = K.cohortTable({ cols: ['Month 0', '1', '2', '3', '4'], fmtSize: num, label: 'Repeat buyers by first order month (example numbers)', cohorts: [
    { label: 'Aug', size: 412, cells: [1, .14, .09, .07, .06] }, { label: 'Sep', size: 388, cells: [1, .12, .08, .06, null] }, { label: 'Oct', size: 455, cells: [1, .16, .1, null, null] }, { label: 'Nov', size: 1290, cells: [1, .09, null, null, null] }] });
  const wkSpend = []; for (let i = N - 56; i < N; i += 7) { const m = Math.round(sum(D.SPEND.slice(i, i + 7)) / 7 / 50) * 50; for (let j = 0; j < 7; j++) wkSpend.push({ label: md(dateAt(i + j)), value: m }); }
  const step = K.stepChart({ points: wkSpend, fmt: money, axis: short, label: 'Ad spend per day, the week average' });
  const aov = D.SALES.map((v, i) => (D.ORDERS[i] ? v / D.ORDERS[i] : null)).filter(v => v != null);
  const hist = K.histogram({ values: aov, bins: 8, fmt: v => '$' + Math.round(v), unit: 'days', label: 'Average order value that day' });
  return h('div', { class: 'kx-col' },
    one('Line', 'the question is a trend over time, this period against the last.', line),
    one('Bar', 'you compare amounts across days, weeks, months or a handful of names.', bar),
    one('Donut', 'you show the share of one total, five slices or fewer.', donut),
    one('Funnel', 'people drop off step by step and you need the worst step.', fun),
    one('Heatmap', 'the answer is when: weekday against time of day.', hm),
    one('Cohort table', 'you follow customers from their first order month and ask who came back. Example numbers.', coh),
    one('Step line', 'a value changes in jumps and holds, like a daily budget or a goal.', step),
    one('Histogram', 'the question is how values spread out, like order sizes.', hist));
});

/* ---------- 7. hero ---------- */
section('hero', 'Hero glow and glass', 'Once per page: the drifting ember glow with grain, the number first, and the frosted glass 8px outside the corner holding the one metric the person picks. On tablet and phone the glass becomes solid chips.', () => {
  const s7 = sum(last(D.SALES, 7)), p7 = sum(prior(D.SALES, 7)), sp7 = sum(last(D.SPEND, 7)), mer = s7 / sp7;
  const sw = h('button', { type: 'button', class: 'l7-gsw', 'aria-haspopup': 'menu' }, 'MER', ic('chevron'));
  sw.addEventListener('click', () => K.menu(sw, { title: 'Show on the glass', items: [{ label: 'MER', note: 'Online store sales over all ad spend', checked: true }, { label: 'New customer MER' }, { label: 'Blended ROAS' }, { label: 'Cost per new customer' }] }));
  const g = K.glass({ switcher: sw, value: K.fig(mer, x2), ok: h('span', { class: 'l7-ok' }, ic('arrow-up'), 'Above goal'), fill: Math.min(100, (mer / 4) * 100), ticks: [{ kind: 'goal', at: (2.5 / 4) * 100, label: 'Goal 2.5x' }, { kind: 'be', at: (1.55 / 4) * 100, label: 'Break-even 1.55x' }] });
  const chips = h('div', { class: 'l7-gchips' }, [['MER', x2(mer)], ['New customer MER', '2.71x'], ['Ad spend', short(sp7)], ['Orders', num(sum(last(D.ORDERS, 7)))]].map(([t, v], i) => h('button', { type: 'button', class: 'l7-gchip' + (i === 0 ? ' on' : '') }, h('span', { class: 'l7-sheen', 'aria-hidden': 'true' }), h('span', { class: 'gl-t' }, t), h('b', null, v))));
  const cur = last(D.SALES, 7).map((v, i) => ({ label: md(dateAt(N - 7 + i)), value: v, tip: { t: dow(dateAt(N - 7 + i)) + ', ' + md(dateAt(N - 7 + i)), v: money(v), s: 'Week before ' + money(prior(D.SALES, 7)[i]) } }));
  const hero = K.heroPanel({ label: 'Store sales', glass: g, chips, kids: [
    h('div', { class: 'l7-card-h' }, h('h2', null, 'Store sales'), h('span', { class: 'l7-win' }, md(dateAt(N - 7)) + ' to ' + md(dateAt(N - 1)))),
    h('div', { class: 'l7-hero-n' }, K.fig(s7, money, { cls: 'l7-hn' }), deltaChip(s7, p7, true, 'the week before')),
    h('div', { class: 'l7-hero-line' }, K.heroLine({ axis: short, cur, prev: prior(D.SALES, 7).map(v => ({ value: v })), legend: ['This week', 'The week before'], from: md(dateAt(N - 7)), to: md(dateAt(N - 1)), fmt: money }))] });
  return K.rise(hero);
}, { stack: true });

/* ---------- 8. AI ---------- */
section('ai', AI_NAME + ' card', 'Clearly AI, not loud: the ember rim and the ring mark, "Suggested by ' + AI_NAME + '" and what it read, the reason in numbers, what it is worth, Yes / Not now / Why. Example moves; nothing here changes an account.', () => {
  const r7 = D.BRANDS_7D[0];
  const why = t => () => K.sheet7({ title: 'Why', body: h('p', null, t) });
  return K.aiCard({ read: 'Read 7 days of Meta spend and Triple Whale sales.',
    head: h('div', null, h('p', null, 'Two moves for ' + D.BRAND), h('span', { class: 'l7-num' }, '$1,240', h('small', null, 'a week, if both work'))),
    moves: [
      { title: 'Move $150 a day from Google to Meta', reason: 'Meta returned ' + x2(r7.rev / r7.spend) + ' ROAS on ' + money(r7.spend) + ' this week; Google brand search is capped by impression share.', worth: '+$820 a week', kind: 'Budget', icon: 'wallet', onWhy: why('Meta ROAS (Triple Whale last platform click) was ' + x2(r7.rev / r7.spend) + ' against a 2.5x goal. Example only.') },
      { title: 'Turn off one ad under goal for 9 days', reason: 'Spent $612 since Nov 26 with 2 sales, $306 per sale against a $64 goal.', worth: 'Saves $420 a week', worthTone: 'cut', kind: 'Ad', icon: 'image', onWhy: why('Example only. Real moves go through the Meta check and the decision log.') }],
    none: 'Nothing to change right now.' });
});

/* ---------- 8a. ad set rows ---------- */
section('setrow', 'Ad set with its ads', 'The ad set first: its scorecard on the left, its ads as picture cards beside it, biggest spend first. Each ad shows its share of the set, so the anchor that opens the funnel is never judged alone. Goal colors always carry an arrow and a word. On a phone the ads scroll sideways.', () => {
  const gc = (v, good, low) => { const up = good !== !!low; return h('span', { class: 'l7-gc l7-t-' + (good ? 'good' : 'bad') }, ic(up ? 'arrow-up' : 'arrow-down'), v, h('span', { class: 'l7-sr' }, good ? (low ? ', under goal' : ', above goal') : (low ? ', over goal' : ', under goal'))); };
  const card = K.card({ title: 'Ad sets and their ads', win: 'Last 7 days', answer: 'Holiday | Broad took 64% of Meta spend.' });
  card.append(h('div', { class: 'l7-rows' },
    K.adSetRow({ set: { name: 'Holiday | Broad', sub: 'Holiday 2026 · Live', state: { tone: 'good', text: 'Above goal ROAS' }, note: '4 of Meta’s 50 active ad slots in use.',
      stats: [{ label: 'Spend', src: 'meta', value: '$6,140' }, { label: 'Sales', src: 'tw', value: '$17,820' }, { label: 'ROAS', value: gc('2.90x', true) }, { label: 'CPA', value: gc('$41.20', true, true) }] },
      ads: [
        { name: 'Gift guide | Video', video: true, tag: 'Anchor', share: 0.68, stats: [{ label: 'Spend', value: '$4,175' }, { label: 'ROAS', value: gc('2.61x', true) }] },
        { name: 'Bundle | Static', share: 0.21, stats: [{ label: 'Spend', value: '$1,289' }, { label: 'ROAS', value: gc('3.80x', true) }], call: K.stateChip('good', 'Scale') },
        { name: 'Founder story | UGC', video: true, share: 0.11, stats: [{ label: 'Spend', value: '$676' }, { label: 'ROAS', value: gc('1.40x', false) }], call: K.stateChip('bad', 'Trim') }] }),
    K.adSetRow({ set: { name: 'Wedges | Retarget', sub: 'Evergreen · Live', state: { tone: 'bad', text: 'Under goal ROAS' },
      stats: [{ label: 'Spend', src: 'meta', value: '$1,420' }, { label: 'Sales', src: 'tw', value: '$2,690' }, { label: 'ROAS', value: gc('1.89x', false) }, { label: 'CPA', value: gc('$71.00', false, true) }] },
      ads: [{ name: 'Spin test | Static', share: 1, stats: [{ label: 'Spend', value: '$1,420' }, { label: 'ROAS', value: gc('1.89x', false) }] }] })));
  return card;
}, { stack: true });

/* ---------- 8a1. a page's question, ad tiles and the ad wall (v7-creative, 2026-12-05) ---------- */
section('adwall', 'A page’s question, ad tiles, the ad wall', 'A page opens on its one question and says what it covers (which platforms, which source) before the first card. Creative is visual: the ad wall leads with the real pictures, a video plays in place from its play mark, the card says its goal state in words and how much of its ad set it carries. The whole card opens the ad’s sheet.', () => {
  const gc = (v, good) => h('span', { class: 'l7-gc l7-t-' + (good ? 'good' : 'bad') }, ic(good ? 'arrow-up' : 'arrow-down'), v);
  const pic = n => 'pages/_sample/ads/ad-' + String(n).padStart(2, '0') + '.jpg';
  const card = K.card({ title: 'The ads, biggest spend first', win: 'Last 7 days', answer: '2 of 4 ads meet the goal.' });
  card.append(K.adWall([
    K.adTile({ ad: { name: 'Gift guide | Video', thumb: pic(1), mediaType: 'video' }, state: { tone: 'good', text: 'Meeting goal' }, stats: [{ label: 'Spend', value: '$4,175' }, { label: 'ROAS', value: gc('2.61x', true) }], set: { name: 'Holiday | Broad', share: 0.68 } }),
    K.adTile({ ad: { name: 'Bundle | Static', thumb: pic(5), mediaType: 'image' }, state: { tone: 'good', text: 'Meeting goal' }, stats: [{ label: 'Spend', value: '$1,289' }, { label: 'ROAS', value: gc('3.80x', true) }], set: { name: 'Holiday | Broad', share: 0.21 } }),
    K.adTile({ ad: { name: 'Founder story | UGC', thumb: pic(9), mediaType: 'video' }, state: { tone: 'bad', text: 'Under goal' }, stats: [{ label: 'Spend', value: '$676' }, { label: 'ROAS', value: gc('1.40x', false) }], set: { name: 'Holiday | Broad', share: 0.11 } }),
    K.adTile({ ad: { name: 'Spin test | Static', mediaType: 'image' }, state: { tone: null, text: 'Too early to judge' }, stats: [{ label: 'Spend', value: '$42' }], set: { name: 'Wedges | Retarget', share: 1 } }),
  ], { label: 'Ads' }));
  return h('div', { class: 'l7', style: { display: 'grid', gap: '16px' } },
    K.pageAsk({ q: 'Which ads are making money, and which are wearing out?', a: 'Meta ads only. Sales by Triple Whale, spend and clicks by Meta.', src: [K.srcBadge('meta'), K.srcBadge('tw')] }), card);
}, { stack: true });

/* ---------- 8a2. stat grid (inside a sheet) ---------- */
section('statgrid', 'Numbers in a sheet', 'The figures for one ad, set or campaign inside a side sheet. Every label names its source; a goal cell carries an arrow and a word. A second line under a value says what the other source claims. Two columns on any width, never a card inside a card.', () => {
  const gc = (v, good, low) => { const up = good !== !!low; return h('span', { class: 'l7-gc l7-t-' + (good ? 'good' : 'bad') }, ic(up ? 'arrow-up' : 'arrow-down'), v, h('span', { class: 'l7-sr' }, good ? (low ? ', under goal' : ', above goal') : (low ? ', over goal' : ', under goal'))); };
  const card = K.card({ title: 'Holiday | Broad', win: 'Last 7 days' });
  card.append(K.statGrid([{ label: 'Spend', value: '$6,140', src: 'meta' }, { label: 'Sales', value: '$17,820', src: 'tw' }, { label: 'ROAS', value: gc('2.90x', true), src: 'tw' }, { label: 'CPA', value: gc('$41.20', true, true), src: 'tw' }, { label: 'Orders', value: '149', src: 'tw', sub: 'Meta claims 171' }, { label: 'Active ads', value: '4 of 50', src: 'meta' }]));
  return card;
});

/* ---------- 8b. forms ---------- */
section('forms', 'Form fields', 'The label above, never a placeholder as the label. Checked when you leave the field, never while you type. 16px on a phone. A field you cannot use says why.', () => {
  const goal = K.field({ label: 'Goal ROAS', type: 'number', value: '2.5', step: 0.1, min: 0, hint: 'Online store sales per dollar of ad spend.', validate: v => (v === '' ? 'Type a goal ROAS.' : !(+v > 0) ? 'Use a number above 0, like 2.5.' : +v > 20 ? 'That is higher than any brand runs. Check it.' : '') });
  const cpa = K.field({ label: 'Goal cost per sale', type: 'number', value: '0', step: 1, min: 0, validate: v => (!(+v > 0) ? 'Use a dollar amount above $0.' : '') });
  cpa.check();
  const model = K.field({ label: 'Attribution', type: 'select', value: 'lpc', options: [{ value: 'lpc', label: 'Triple Whale, last platform click' }, { value: 'fc', label: 'Triple Whale, first click' }, { value: 'lin', label: 'Triple Whale, linear' }], hint: 'Spend and delivery stay each platform\'s own.' });
  const sync = K.field({ label: 'Store', type: 'text', value: D.BRAND + ' online store', disabled: true, why: 'Set when the store was connected. Reconnect it in Settings to change it.' });
  const range = K.field({ label: 'Start date', type: 'date', value: D.FROM, max: D.AS_OF.slice(0, 10), hint: 'Data starts ' + md(new Date(D.FROM + 'T12:00:00')) + '.' });
  return h('div', { class: 'kx-form' }, goal.el, cpa.el, model.el, range.el, sync.el,
    h('div', { class: 'kx-row' }, K.btn('Save the goals', { kind: 'yes', onClick: () => { const ok = [goal.check(), cpa.check()].every(Boolean); if (ok) K.toast7({ text: 'Goals saved.' }); } }), K.btn('Pick a custom range', { icon: 'calendar', onClick: () => K.customRange({ today: D.AS_OF.slice(0, 10), first: D.FROM, onApply: (a, b) => K.toast7({ text: 'Range set to ' + a + ' to ' + b + '.' }) }) })));
});

/* ---------- 9. floating parts ---------- */
section('pop', 'Metric pop-up, bottom sheet, card library, date range menu', 'Each opens from the part that owns it: a side panel on a desk, a bottom sheet with a grabber on a phone (drag down or flick to close). The static copies show their insides; the buttons open the real thing.', () => {
  const kv = rows => K.well('l7-kv', rows.map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v))));
  const s7 = sum(last(D.SALES, 7)), sp7 = sum(last(D.SPEND, 7));
  const popStatic = h('div', { class: 'l7-sheet on kx-static', role: 'group', 'aria-label': 'Metric pop-up' }, h('div', { class: 'l7-sh-h' }, h('h2', null, 'MER'), h('span', { class: 'l7-x', 'aria-hidden': 'true' }, ic('close'))),
    h('div', { class: 'l7-sh-b' }, h('span', { class: 'l7-num' }, x2(s7 / sp7)), h('span', { class: 'l7-win' }, 'Last 7 days'), kv([['Online store sales', money(s7)], ['All ad spend', money(sp7)], ['Goal', '2.50x']]), h('p', null, 'Online store sales over all ad spend. Amazon and TikTok Shop are left out unless Brand settings counts them in MER.')));
  const rStatic = K.rangePicker(null, { inline: true, months: 1, value: { id: '30d' }, today: D.AS_OF.slice(0, 10), first: D.FROM });
  const lib = () => K.cardLibrary({ groups: [
    { name: 'Store', items: [{ id: 'sales', label: 'Sales by day', note: 'Online store, by day', on: true, preview: last(D.SALES, 7) }, { id: 'orders', label: 'Orders', note: 'Paid orders', preview: last(D.ORDERS, 7) }, { id: 'aov', label: 'AOV', note: 'Sales over orders', preview: last(D.SALES, 7).map((v, i) => v / last(D.ORDERS, 7)[i]) }] },
    { name: 'Ads, Meta', items: [{ id: 'roas', label: 'Meta ROAS', note: 'Triple Whale last platform click', preview: [2.1, 2.3, 1.9, 2.6, 2.2, 2.4, 2.3] }] },
    { name: 'Email and SMS', items: [{ id: 'email', label: 'Email sales', note: 'Klaviyo placed orders', preview: last(D.EMAIL, 7) }] },
    { name: 'Creative', items: [{ id: 'ads', label: 'Top ads', soon: true }] }] });
  const libStatic = h('div', { class: 'l7-sheet on wide kx-static', role: 'group', 'aria-label': 'Card library' }, h('div', { class: 'l7-sh-h' }, h('h2', null, 'Add a card'), h('span', { class: 'l7-x', 'aria-hidden': 'true' }, ic('close'))),
    h('div', { class: 'l7-sh-b' }, h('input', { type: 'search', class: 'l7-lib-q', placeholder: 'Search cards', 'aria-label': 'Search cards', tabindex: '-1' }),
      h('div', { class: 'l7-lib' }, h('div', { class: 'l7-lib-g' }, h('h3', null, 'Store'), h('div', { class: 'l7-lib-list' },
        [['Sales by day', 'Online store, by day', true, last(D.SALES, 7)], ['Orders', 'Paid orders', false, last(D.ORDERS, 7)], ['Top ads', 'Soon', false, null]].map(([l, n, on, pv]) => {
          const m = pv ? Math.max(...pv) : 1;
          return h('div', { class: 'l7-lib-i', 'aria-pressed': String(on), 'aria-disabled': pv ? null : 'true' }, h('b', null, l), h('small', null, n), on ? h('span', { class: 'on-tag' }, 'On Home') : null,
            h('span', { class: 'pv', 'aria-hidden': 'true' }, (pv || [3, 4, 3, 5, 4, 6, 5]).map((v, i) => h('i', { class: pv && v === m ? 'hot' : '', style: `height:${Math.max(12, (v / (pv ? m : 6)) * 100)}%` }))));
        }))))));
  const btns = row(
    K.btn('Open the metric pop-up', { onClick: () => K.metricPop({ title: 'MER', value: x2(s7 / sp7), win: 'Last 7 days', rows: [['Online store sales', money(s7)], ['All ad spend', money(sp7)], ['Goal', '2.50x']], text: 'Online store sales over all ad spend.' }) }),
    K.btn('Open the card library', { icon: 'plus', onClick: lib }),
    (() => { const b = K.btn('Date range', { icon: 'calendar' }); b.setAttribute('aria-haspopup', 'menu'); b.addEventListener('click', () => K.dateMenu(b, { value: '30d', compare: 'the 30 days before', today: D.AS_OF.slice(0, 10), first: D.FROM, onCustom: (x, y) => K.toast7({ text: 'Range set to ' + x + ' to ' + y + '.' }) })); return b; })());
  return h('div', null, btns, h('div', { class: 'kx-statics' }, spec('Metric pop-up', popStatic), spec('Date range picker', rStatic)), h('div', { class: 'kx-gap' }), spec('Card library', libStatic));
});

/* ---------- 10. states ---------- */
section('states', 'Empty, filtered, loading, stale, error, no access', 'Every card ships all six. Loading is a skeleton shaped like the card, shown only after 300ms. Each opens by address (?state=empty) for review.', () => {
  const c = (title, kid) => { const k = K.card({ title, win: 'Last 7 days' }); k.append(kid); return k; };
  const now = new Date(D.AS_OF).getTime();
  const stale = K.card({ title: 'Sales by day', win: 'Last 7 days', head: K.staleTag(now - 14 * 60000, { now }) });
  stale.append(K.barChart({ points: barsDay(7), axis: short, height: 140, bestLabel: null }));
  const addr = h('div', { class: 'kx-addr' }, h('span', null, 'Open a state by address. The line chart above shows it:'),
    h('div', { class: 'kx-row' }, K.STATES.map(st => h('a', { class: 'l7-chip' + (K.stateParam() === st ? ' on' : ''), href: '?state=' + st + '#kx-line' }, h('span', null, '?state=' + st))), K.stateParam() ? h('a', { class: 'l7-chip', href: location.pathname + '#kx-line' }, h('span', null, 'Clear')) : null));
  return h('div', { class: 'kx-col' }, addr,
    c('Email sales', K.stateBox({ kind: 'empty', title: 'No email sales in this window', text: 'Klaviyo is connected; nothing was placed from an email or SMS in the last 7 days.' })),
    c('Ads', K.stateBox({ kind: 'filtered', title: 'No ads match "paymnt"', text: 'Check the spelling or clear the search.', action: 'Clear the search' })),
    c('Sales by day', K.skeleton7('bars')),
    c('This week', K.skeleton7('tiles')),
    c('Top ads', K.skeleton7('rows')),
    stale,
    c('Meta by brand', K.stateBox({ kind: 'error', title: 'Meta did not answer', text: 'The last read failed at 10:58 AM. Your filters are kept.', action: 'Retry' })),
    c('Profit', K.stateBox({ kind: 'noaccess', title: 'Profit is for the owner', text: 'Ask the account owner for access if you need it.' })));
});

/* ---------- the page ---------- */
const CSS = `
.kx { display: flex; flex-direction: column; gap: 32px; padding: 8px 0 64px; }
.kx-top h1 { font-family: var(--display); font-size: var(--t4); font-weight: 700; letter-spacing: -.02em; margin-bottom: 6px; }
.kx-top p { color: var(--ink-2); max-width: 70ch; }
.kx-nav { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.kx-nav a { font-size: var(--t1); font-weight: 600; color: var(--ink-2); text-decoration: none; padding: 7px 12px; border-radius: var(--pill); background: color-mix(in oklab, var(--ink) 6%, transparent); border: 1px solid transparent; }
.kx-nav a:hover { color: var(--ink); }
.kx-sec { scroll-margin-top: 90px; }
.kx-sec > h2 { font-family: var(--display); font-size: var(--t3); font-weight: 700; margin-bottom: 4px; }
.kx-sec > p { color: var(--muted); font-size: var(--t2); margin-bottom: 14px; max-width: 90ch; text-wrap: pretty; }
.kx-pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; }
.kx-pair.stack { grid-template-columns: minmax(0, 1fr); }
.kx-pane { border-radius: calc(var(--r1) + 8px); padding: 20px; min-width: 0; container-type: inline-size; }
.kx-mode { display: inline-flex; align-items: center; gap: 6px; font-size: var(--t1); font-weight: 600; color: var(--muted); margin-bottom: 14px; }
.kx-mode .ic { width: 14px; height: 14px; }
.kx-lbl { font-size: var(--t1); font-weight: 600; color: var(--muted); margin: 0 0 10px; }
.kx-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; margin-bottom: 20px; }
.kx-spec { display: flex; flex-direction: column; }
.kx-gap { height: 20px; }
.kx-col { display: flex; flex-direction: column; gap: 16px; }
.kx-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
@container (min-width: 900px) { .kx-tiles { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.kx-tiles .l7-tile .l7-num { font-size: var(--t4); font-weight: 700; display: block; margin: 6px 0 4px; }
.kx-tiles .l7-state { margin-top: 8px; font-size: var(--t1); padding: 4px 10px 4px 6px; white-space: normal; }
.kx-tiles .l7-wn { font-size: var(--t1); color: var(--muted); margin-top: 6px; }
.kx-spark { margin-top: 6px; }
.kx-wellpad { padding: 20px 12px 4px 0; }
.kx-roas { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }
.kx-roas .ic { width: 14px; height: 14px; stroke-width: 2.4; }
.kx-roas small { font-size: var(--t1); font-weight: 500; margin-left: 2px; }
@media (max-width: 767px) { .kx-roas { display: grid; grid-template-columns: auto auto; justify-content: end; align-items: center; column-gap: 4px; } .kx-roas small { grid-column: 1 / -1; text-align: right; margin: 0; } }
.kx-roas.good { color: var(--good); } .kx-roas.bad { color: var(--bad); }
.kx-dens { display: flex; justify-content: flex-end; margin-bottom: 12px; }
.kx-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px 20px; align-items: start; }
.kx-form > .kx-row { grid-column: 1 / -1; margin: 4px 0 0; }
.kx-addr > span { display: block; font-size: var(--t1); font-weight: 600; color: var(--muted); margin-bottom: 10px; }
.kx-addr a { text-decoration: none; }
.kx-pin { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.kx-pin .l7-tile { width: 260px; max-width: 100%; }
.kx-pin .l7-tile .l7-num { font-size: var(--t4); display: block; margin: 6px 0 4px; }
.kx-statics { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
.l7-sheet.kx-static, .l7-menu.kx-static { position: relative; inset: auto; right: auto; top: auto; left: auto; width: auto; max-width: none; max-height: none; transform: none; opacity: 1; visibility: visible; pointer-events: auto; z-index: 0; transition: none; }
.l7-sheet.kx-static { border-radius: var(--r1); }
.kx-pane .l7-hero { min-height: 420px; }
@media (max-width: 1180px) { .kx-pair { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) { .kx-pane { padding: 12px; border-radius: var(--r1); } }
`;

function pane(mode, sec) {
  const p = h('div', { class: 'kx-pane l7 l7-' + mode });
  p.append(h('div', { class: 'kx-mode' }, ic(mode === 'light' ? 'sun' : 'moon'), mode === 'light' ? 'Light' : 'Charcoal'));
  try { p.append(sec.build()); } catch (e) { p.append(K.stateBox({ kind: 'error', title: 'This part failed to draw', text: String(e && e.message || e) })); console.error(e); }
  return p;
}

/** Draw the gallery into root. Both modes for every section. */
export function buildKit(root, { addCss } = {}) {
  if (addCss) addCss('kit-v7', CSS); else if (!document.getElementById('kit-v7')) { const st = document.createElement('style'); st.id = 'kit-v7'; st.textContent = CSS; document.head.append(st); }
  const top = h('header', { class: 'kx-top' }, h('h1', null, APP_NAME + ' v7 parts'),
    h('p', null, 'Every shared part in light and Charcoal, side by side, on ' + D.SOURCE + ' (' + D.BRAND + ', read ' + new Date(D.AS_OF).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '). Hover, scrub, click and press everything: the tooltip, pop-ups, menus and sheets are the real ones.'),
    h('nav', { class: 'kx-nav', 'aria-label': 'Parts' }, SECTIONS.map(s => h('a', { href: '#kx-' + s.id, onclick: e => { e.preventDefault(); document.getElementById('kx-' + s.id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } }, s.title))));
  const body = h('div', { class: 'kx' }, top, ...SECTIONS.map(s => h('section', { class: 'kx-sec', id: 'kx-' + s.id, 'aria-labelledby': 'kx-h-' + s.id },
    h('h2', { id: 'kx-h-' + s.id }, s.title), h('p', null, s.note), h('div', { class: 'kx-pair' + (s.stack ? ' stack' : '') }, pane('light', s), pane('dark', s)))));
  root.append(body);
  return body;
}
