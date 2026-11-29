/* Ads page: parts every platform tab shares (KPI strip, health line, page address, the empty platform state). */
import { h, svgNode, tooltip, ic, spark, numText, bigNumber, goalStatus, miniBullet, grainChart, dotValue, dayTag, pointName, skeleton, swap, lastLoadedChart } from '../../kit.js';
import { dayHours } from '../../metrics.js';
import { block, notConnected } from '../../kit.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { sourceLogo } from '../../icons.js';
import { pageQuery, parsePageQuery } from './model.js';

export const logo = (id, size = 13) => (id ? svgNode(sourceLogo(id, size)) : null);
/** The one number rule for every number the page prints (kit numText): $10,714 / $35.12 / 2.69x. */
export const fmtv = (v, k, cur) => (v == null ? NONE : k === 'freq' ? (+v).toFixed(2) : numText(v, k || 'count', { cur }));
export const nt = fmtv;

/* ---------- the page's own keys in the address (after '?', beside the kit's) ---------- */
const hasWin = typeof window !== 'undefined';
export const pageNow = () => parsePageQuery(hasWin ? String(location.hash).split('?')[1] || '' : '');
export function setPage(patch) {
  if (!hasWin) return;
  const [path, q] = String(location.hash || '#/').split('?');
  const next = pageQuery(patch, q || '');
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (next ? '?' + next : '')); } catch {}
}

/* ---------- the compare words (one place, so the tiles, the table and the top bar agree) ---------- */
/** pageCompare(ctx) -> { word, short, today, keep(c), note }. A part day (Today) only compares the same hours: a
    compare that is not a same hours one (Meta, Google and the tree read the whole compare day) is dropped, never
    shown against a part day. word: the compare as the top bar names it ('vs same hours yesterday' on Today).
    note: why no compare is shown on Today. */
export function pageCompare(ctx, platform = 'Meta') {
  const k = ctx && ctx.compare, win = (ctx && ctx.win) || {};
  const today = win.days === 1 && !!win.partial;
  if (!k || k === 'none') return { word: null, short: null, today, keep: () => null, note: null, table: false };
  const word = today ? (k === 'year' ? 'vs same hours a year back' : k === 'week' ? 'vs same hours last week' : 'vs same hours yesterday')
    : k === 'year' ? 'vs last year' : k === 'week' ? 'vs a week back' : 'vs previous period';
  const short = k === 'year' ? 'last yr' : k === 'week' ? 'wk back' : 'prev';
  const keep = c => (!c ? null : today ? (c.window && c.window.sameHours ? c : null) : c);
  return { word, short, today, keep, table: !today, note: today ? 'Same hours compare: ' + platform + ' is not read by the hour yet' : null };
}

/* ---------- KPI strip ---------- */
/** One cell. m: { label, value, format, src, delta (compare object), spark: [values], sparkLabels: [dates], goal,
    goalLabel, goalText, lowerIsBetter, sub, big, def }. Numbers follow the one number rule (numText / bigNumber). A
    cell with a goal reads it like a table cell does: a bar with the goal tick, the fill muted and the word "Under
    goal" when it misses (never color alone). */
export function kpiCell(m, cur) {
  const v = m.value;
  const show = x => (m.format === 'freq' ? (+x).toFixed(2) : numText(x, m.format || 'count', { cur }));
  const status = m.goal != null ? goalStatus(v, m.goal, m.lowerIsBetter ? 'down' : 'up') : null;
  /* a value too long for a tile (a million and up) reads compact; the exact value is in the tooltip */
  const huge = v != null && /money|count/.test(m.format || 'count') && Math.abs(v) >= 1e6;
  const value = h('div', { class: 'kv num' + (v == null ? ' none' : '') + (status === 'under' ? ' under' : '') },
    v == null ? (m.none || 'No data') : huge ? h('span', { class: 'kv-c' }, fmtValue(v, /money/.test(m.format) ? 'money' : 'count', { compact: true, cur }))
      : m.big && m.format !== 'freq' ? bigNumber({ value: v, format: m.format || 'count', cur, size: 'tile', tone: 'muted', label: m.label }) : show(v));
  if (huge) tooltip(value, m.label + ' ' + show(v));
  const missWord = m.lowerIsBetter ? 'Over goal' : 'Under goal';
  const sub = h('div', { class: 'ks' });
  if (m.delta && m.delta.deltaPct != null && isFinite(m.delta.deltaPct)) {
    const d = m.delta.deltaPct, up = d >= 0, tone = m.delta.better == null || Math.abs(d) < 0.005 ? 'flat' : m.delta.better ? 'up' : 'down';
    const chip = h('span', { class: 'dchip ' + tone, tabindex: '0', 'aria-label': (up ? 'Up ' : 'Down ') + fmtValue(Math.abs(d), 'pct') + ' vs compare' + (m.delta.value != null ? ', was ' + show(m.delta.value) : '') }, ic(up ? 'arrow-up' : 'arrow-down'), fmtValue(Math.abs(d), 'pct'));
    if (m.delta.value != null) tooltip(chip, 'Was ' + show(m.delta.value) + (m.delta.window && m.delta.window.dates ? ', ' + m.delta.window.dates : ''));
    sub.append(chip);
  }
  if (m.sub) sub.append(h('span', null, m.sub));
  let mark = null;
  if (m.goal != null && v != null) {
    /* the same goal read as the table cells: the kit's miniBullet (goal tick, muted fill under goal) and the same
       small "under" / "over" word beside it, never color alone */
    const goalWords = m.goalText || (m.goalLabel || 'Goal') + ' ' + numText(m.goal, m.format, { cur });
    const bar = h('span', { class: 'kmb', role: 'img', tabindex: '0', 'aria-label': `${m.label} ${show(v)} against ${goalWords}${status === 'under' ? ', ' + missWord.toLowerCase() : status === 'met' ? ', on goal' : ''}` },
      miniBullet({ value: v, goal: m.goal, better: m.lowerIsBetter ? 'down' : 'up', width: 120 }));
    tooltip(bar, () => [h('b', null, m.label + ' ' + show(v)), h('span', null, goalWords), status === 'under' ? h('span', null, missWord) : h('span', null, 'On goal')]);
    mark = h('div', { class: 'kgl' }, bar, status === 'under' ? h('span', { class: 'c-under' }, m.lowerIsBetter ? 'over' : 'under') : null, h('span', { class: 'kgw' }, goalWords));
  } else if (m.spark && m.spark.filter(x => x != null).length > 1) {
    mark = Array.isArray(m.sparkLabels) && m.sparkLabels.length === m.spark.length
      ? spark(m.spark, { width: 160, height: 26, labels: m.sparkLabels, format: m.format === 'freq' ? 'count' : m.format, label: m.label + ' by day' })
      : spark(m.spark, { width: 160, height: 26 });
  }
  const label = h('div', { class: 'kl' }, logo(m.src, 12), h('span', null, m.label));
  if (m.def) tooltip(label, m.def);
  return h('div', { class: 'kpi' + (m.big ? ' big' : '') + (status === 'under' ? ' miss' : '') }, label, value, sub, mark);
}
export function kpiStrip(cells, cur, note) {
  const el = h('div', { class: 'kpis', role: 'group', 'aria-label': 'Key numbers', style: { '--kc': String(cells.length) } }, cells.map((c, i) => { const k = kpiCell(c, cur); if (i === cells.length - 1 && cells.length % 2) k.classList.add('odd-last'); return k; }));
  if (note) el.append(h('div', { class: 'kpi-note' }, note));
  return el;
}

/* ---------- health line ---------- */
/** items: [{ label, value, tone: 'ok'|'bad'|'unread', icon }]. Problems first; every check not read or not connected
    yet folds into ONE chip, "N checks not read yet", on desktop and phone alike; hover or focus lists them. */
export function healthLine(items, right) {
  const order = items.slice().sort((a, b) => (a.tone === 'bad' ? -1 : 0) - (b.tone === 'bad' ? -1 : 0));
  const unread = order.filter(i => i.tone === 'unread');
  const shown = order.filter(i => i.tone !== 'unread');
  let chip = null;
  if (unread.length) {
    chip = h('span', { class: 'hi unread fold', tabindex: '0', role: 'button', 'aria-label': unread.length + (unread.length === 1 ? ' check' : ' checks') + ' not read yet: ' + unread.map(i => i.label).join(', ') },
      ic('clock'), h('b', null, unread.length + (unread.length === 1 ? ' check' : ' checks') + ' not read yet'));
    tooltip(chip, () => h('div', { class: 'hl-tip' }, unread.map(i => h('div', null, h('span', null, i.label), i.value ? h('small', null, ' ' + i.value) : null))));
  }
  return h('div', { class: 'ads-health', role: 'status', 'aria-label': 'Account health' }, shown.map(i => h('span', { class: 'hi ' + (i.tone || '') },
    i.icon ? ic(i.icon) : null, h('span', null, i.label), i.value != null ? h('b', null, i.value) : null)), chip, h('span', { class: 'sp' }), right || null);
}
/** A read's failure note made safe for one line: never raw server text (JSON, HTML), never longer than a phrase. */
export const shortNote = n => { const t = String(n || '').trim(); if (!t || /^[{[<]/.test(t) || t.length > 90) return 'the read failed'; return t; };
export const syncedItem = (name, asOf) => ({ label: name + ' read', value: asOf ? relativeTime(asOf) : 'not yet', tone: asOf ? 'ok' : 'unread', icon: asOf ? 'check' : 'clock' });

/* ---------- a platform with no connection ---------- */
export function platformEmpty({ name, id, brandName, holds = [], why }) {
  return block({ title: name + ' is not connected for ' + (brandName || 'this brand'), source: why || 'Connect it in Brand settings, Connections', share: false },
    h('div', { class: 'nc-list' }, holds.map(t => notConnected(t))));
}

/* ---------- the campaign tree read ---------- */
/** True when the campaign list did not load: the tree read failed, or it came back with no campaigns while the
    window has spend (or the spend read failed too). An empty tree is then a failed read, never "every ad is off". */
export function treeFailed(tree, spend) {
  if (!tree) return true;
  if (tree.state === 'error') return true;
  const none = !(tree.campaigns && tree.campaigns.length);
  if (!none) return false;
  const spent = (tree.total && +tree.total.spend > 0) || (spend && +spend.value > 0);
  return !!(spent || (spend && spend.state === 'error'));
}

/** The table's "Scroll for more" pill above the table on a phone, so it never sits over the total row. */
export function hintAbove(tableEl) {
  const hint = tableEl && tableEl.querySelector('.tbl-hint');
  const wrap = tableEl && tableEl.querySelector('.tbl-wrap');
  if (hint && wrap) { hint.classList.add('above'); wrap.before(hint); }
}

/** One day on an Ads tab (Cole fix 4): the chart is by hour, like Home and the panel. No platform reads spend by hour
    for a closed day, so the dots are the store's sales by hour (the same dot value Home draws for the day) and the
    platform's spend for the day rides in the legend line. No goal band: a day total has no hourly shape to judge.
    -> { el, range } ; range is the subtitle text. onRange(text) fires once the hours load. */
export function dayHourChart({ brand, date, platform = 'Meta', spend = null, cur, width = 1000, onRange } = {}) {
  const isPhone = typeof innerWidth !== 'undefined' && innerWidth < 768;
  const box = h('div', { class: 'ads-hours' }, skeleton('chart'));
  const spendText = spend != null ? ` · ${platform} spend ${numText(spend, 'money', { cur })} that day` : '';
  const range = pointName(date) + ' · by hour' + spendText;
  const draw = (x, dd) => {
    const hrs = x.sales.slice(0, 24);
    const now = x.now != null ? x.now : null;
    const c = grainChart({ grain: 'hour', phone: isPhone, hours: hrs, unit: dotValue(Math.max(0, ...hrs.map(v => +v || 0))), now, format: 'money',
      title: 'Store sales by hour, ' + pointName(dd), dayLabel: x.today ? 'Today' : dayTag(dd), width: isPhone ? Math.max(300, innerWidth - 40) : width });
    return c.el;
  };
  dayHours(brand, date).then(x => {
    if (x && x.sales) { swap(box, draw(x, date)); if (onRange) onRange(range); return; }
    /* the day's hours did not load: the newest day before it that did, named by the kit's date chip */
    swap(box, lastLoadedChart({ date, back: 7, dayName: pointName, load: dd => dayHours(brand, dd).then(y => (y && y.sales ? y : null)), isEmpty: y => !y,
      render: (y, dd) => { if (onRange) onRange('Showing ' + pointName(dd) + ', the last day that loaded · by hour'); return draw(y, dd); } }));
  }).catch(() => swap(box, h('p', { class: 'muted' }, 'Hourly sales did not load.')));
  return { el: box, range };
}
