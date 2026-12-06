/* Ads page: parts every platform tab shares (the tile row, the source chip, health line, page address, the empty
   platform state). */
import { srcIcon, h, svgNode, tooltip, ic, numText, grainChart, dayTag, pointName, skeleton, swap, lastLoadedChart, kpiTile, changeChip } from '../../kit.js';
import { dayHours } from '../../metrics.js';
import { block, notConnected, missingText, clientView } from '../../kit.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { sourceLogo } from '../../icons.js';
import { pageQuery, parsePageQuery } from './model.js';
import { isV7 } from '../../look.js';

/* the source icon (kit.js srcIcon): focusable, with its where-from tooltip */
export const logo = (id, size = 13, key) => (id ? srcIcon(id, { size, key }) : null);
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

/* ---------- the platform tiles (chart decisions "Meta" and "TikTok", 2026-11-29) ---------- */
/** One row of the shared tile (kit/tile.js kpiTile) under a section header: the platform's name, subtitle = the dates
    and the attribution model. No card title, no caption. tiles: [{ key, label, logo, value, format, compare, trend:
    [values], goal, goalText, state, foot, note }]. labels: the trend's bucket keys. trendKind / caption: what the
    lines are (kit/tile.js trendKind; one day without an hourly read is the last 7 days by day, said in the foot).
    -> <section class="ads-sec"> */
export function tileRow({ name, logo: lg, sub, tiles = [], labels = [], trendKind = 'day', caption = null, cur, cmpWord = null, extra = null } = {}) {
  const tip = (v, format) => (v == null ? null : numText(v, format || 'count', { cur }));
  const els = tiles.map(t => {
    const live = !t.state || t.state === 'ok';
    const ch = live && t.compare && t.compare.deltaPct != null && isFinite(t.compare.deltaPct) ? t.compare : null;
    const chip = ch ? changeChip({ key: t.key, change: ch.deltaPct, value: null, prev: null, label: cmpWord || 'vs compare' }) : null;
    if (chip && ch.value != null) tooltip(chip, 'Was ' + tip(ch.value, t.format) + (ch.window && ch.window.dates ? ', ' + ch.window.dates : ''));
    /* ROAS and CPA print their goal under the number (the compare is in the chip's tooltip); others the compare */
    const cmp = t.goalText != null ? t.goalText : ch && ch.value != null ? (cmpWord ? cmpWord.replace(/^vs /, '').replace(/^./, c => c.toUpperCase()) + ' ' : 'Was ') + tip(ch.value, t.format) : t.note || '';
    const series = Array.isArray(t.trend) && t.trend.filter(v => v != null).length > 1 ? t.trend : null;
    const trend = series ? { series, labels: labels.length === series.length ? labels.map(l => (/^\d{4}-\d{2}-\d{2}$/.test(l) ? pointName(l) : l)) : null, goal: t.goal, goalLabel: null, format: t.format, caption } : null;
    const el = kpiTile({ key: t.key, label: t.label, logo: t.logo, value: t.value, format: t.format, cur, chip, cmp, trend, foot: t.foot || (caption && series ? caption : ''), state: t.state || 'ok',
      goal: t.goal, trendKind: series ? trendKind : 'none', errorText: t.errorText, connectHref: t.connectHref });
    /* a CPA miss reads 'over goal' with an up arrow: the kit tile takes the metric's direction */
    return el;
  });
  return h('section', { class: 'ads-sec', 'aria-label': name },
    h('div', { class: 'ads-sec-h' }, lg ? logo(lg, 16) : null, h('h2', null, name), sub ? h('span', { class: 'ads-sec-s' }, sub) : null, extra),
    h('div', { class: 'ads-tiles', style: { '--tc': String(tiles.length) } }, els));
}
/** The source of a card as a chip in its head (rule 1: the subtitle holds dates and the model; the source is a chip). */
export const srcChip = text => (text ? h('span', { class: 'ads-src', title: 'Source: ' + text }, text) : null);
/** The goal words under a tile: 'Goal 2.50x', 'Goal $32'. */
export const goalUnder = (g, format, cur) => (g == null ? null : 'Goal ' + numText(g, format === 'money_precise' ? 'money' : format, { cur }));

/* ---------- health line ---------- */
/** items: [{ label, value, tone: 'ok'|'bad'|'unread', icon }]. Problems first; every check not read or not connected
    yet folds into ONE chip, "N checks not read yet", on desktop and phone alike; hover or focus lists them. */
export function healthLine(items, right) {
  /* a check no read serves yet ("not connected yet") is team only and says so plainly (kit/blocks.js missingText) */
  items = items.filter(i => i && !(i.value && /not connected yet/i.test(i.value) && clientView()))
    .map(i => (i.value && /^not connected yet$/i.test(i.value) ? { ...i, value: (t => t.charAt(0).toLowerCase() + t.slice(1))(missingText('not connected yet').text.replace(/\.$/, '')) } : i));
  const order = items.slice().sort((a, b) => (a.tone === 'bad' ? -1 : 0) - (b.tone === 'bad' ? -1 : 0));
  const unread = order.filter(i => i.tone === 'unread');
  const shown = order.filter(i => i.tone !== 'unread');
  let chip = null;
  if (unread.length) {
    chip = h('span', { class: 'hi unread fold', tabindex: '0', role: 'button', 'aria-label': unread.length + (unread.length === 1 ? ' check' : ' checks') + ' not read yet: ' + unread.map(i => i.label).join(', ') },
      ic('clock'), h('b', null, unread.length + (unread.length === 1 ? ' check' : ' checks') + ' not read yet'));
    tooltip(chip, () => h('div', { class: 'hl-tip' }, unread.map(i => h('div', null, h('span', null, i.label), i.value ? h('small', null, ' ' + i.value) : null))));
  }
  /* an item with a tip (a failed read's note) keeps one phrase on the line and the note on hover and focus */
  const item = i => { const el = h('span', { class: 'hi ' + (i.tone || ''), tabindex: i.tip ? '0' : null }, i.icon ? ic(i.icon) : null, h('span', null, i.label), i.value != null ? h('b', null, i.value) : null); if (i.tip) tooltip(el, i.tip); return el; };
  /* nothing left to say (the new look drops the read times): no empty bar */
  if (!shown.length && !chip && !right) return null;
  return h('div', { class: 'ads-health', role: 'status', 'aria-label': 'Account health' }, shown.map(item), chip, h('span', { class: 'sp' }), right || null);
}
/** A read's failure note made safe for one line: never raw server text (JSON, HTML), never longer than a phrase. */
export const shortNote = n => { const t = String(n || '').trim(); if (!t || /^[{[<]/.test(t) || t.length > 90) return 'the read failed'; return t; };
/* The new look (Cole, Dec 1): no read time in a block. The page gives its reads to setHead({ asOf, sources }), so the
   one Refresh at the top shows when a source is behind; the health line keeps a read that has not answered yet, and what is not connected or failed. */
export const syncedItem = (name, asOf) => (isV7() && asOf ? null : { label: name + ' read', value: asOf ? relativeTime(asOf) : 'not yet', tone: asOf ? 'ok' : 'unread', icon: asOf ? 'check' : 'clock' });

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
    for a closed day, so the bars are the store's sales by hour (the same chart Home draws for the day) and the
    platform spend for the day is the Ad spend tile above. No goal band: a day total has no hourly shape to judge.
    -> { el, range } ; range is the subtitle text. onRange(text) fires once the hours load. */
export function dayHourChart({ brand, date, platform = 'Meta', spend = null, cur, width = 1000, onRange } = {}) {
  const isPhone = typeof innerWidth !== 'undefined' && innerWidth < 768;
  const box = h('div', { class: 'ads-hours' }, skeleton('chart'));
  /* rule 1: the subtitle is dates only; the platform's spend for the day is the Ad spend tile above */
  const range = pointName(date) + ', by hour';
  const draw = (x, dd) => {
    const hrs = x.sales.slice(0, 24);
    const now = x.now != null ? x.now : null;
    const c = grainChart({ grain: 'hour', style: 'bars', phone: isPhone, hours: hrs, now, format: 'money',
      title: 'Store sales by hour, ' + pointName(dd), dayLabel: x.today ? 'Today' : dayTag(dd), width: isPhone ? Math.max(300, innerWidth - 40) : width });
    return c.el;
  };
  dayHours(brand, date).then(x => {
    if (x && x.sales) { swap(box, draw(x, date)); if (onRange) onRange(range); return; }
    /* the day's hours did not load: the newest day before it that did, named by the kit's date chip */
    swap(box, lastLoadedChart({ date, back: 7, dayName: pointName, load: dd => dayHours(brand, dd).then(y => (y && y.sales ? y : null)), isEmpty: y => !y,
      render: (y, dd) => { if (onRange) onRange('Showing ' + pointName(dd) + ', the last day that loaded, by hour'); return draw(y, dd); } }));
  }).catch(() => swap(box, h('p', { class: 'muted' }, 'Hourly sales did not load.')));
  return { el: box, range };
}
