/* Email and SMS: the Send sheet (one campaign, opened from a Sent row; the address keeps ?send=<id>, so a reload
   opens it again) and the small parts the three tabs share: the address helpers, the "not connected" state, the
   foot line on how each number is counted, a tile, the stacked day columns and the mirrored list columns.
   Read only: nothing here sends anything. Server words always go in as text nodes. */

import { h, ic, swap, drawer, empty, button, tooltip, pill, srcIcon, stackBar } from '../../kit.js';
import { money, num, pct, datesLabel } from '../../fmt.js';
import { sendFacts, audienceText, HOW_COUNTED, TW_TIP, ok } from './model.js';
import { isV7 } from '../../look.js';
import { chartHover, tipTitle, deltaPct } from '../../kit/hovertip.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = s => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? MON[+String(s).slice(5, 7) - 1] + ' ' + (+String(s).slice(8, 10)) : '');
/** 'Dec 2, 5:00 PM' from Klaviyo's local time string (no zone math: Klaviyo's account time). */
export function when(s) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(String(s || ''));
  if (!m) return day(s) || null;
  const hr = +m[2], ap = hr >= 12 ? 'PM' : 'AM', h12 = hr % 12 || 12;
  return `${day(m[1])}, ${h12}:${m[3]} ${ap}`;
}
export const usd = v => (ok(v) ? money(Math.round(+v)) : 'No data');
export const rate = (v, digits = 1) => (ok(v) ? pct(v, { digits }) : 'No data');
export const count = v => (ok(v) ? num(v) : 'No data');

/* ---------- the address after '?' ---------- */
export const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
export function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}

/* ---------- shared parts ---------- */
const settingsHref = brand => '#/brand/' + encodeURIComponent(brand.slug || brand.id) + '/settings/index';
/** The state when Klaviyo cannot be read: "not connected" with the Brand settings link, or Klaviyo's own words. */
export function klaviyoState(brand, { noKey, error }, what = 'These numbers') {
  if (noKey) return empty({ title: 'Klaviyo is not connected', icon: 'plug',
    text: `${what} come from Klaviyo. Add the brand's Klaviyo key in Brand settings and they show here.`,
    action: button('Open Brand settings', { href: settingsHref(brand), size: 'sm', icon: 'gear' }) });
  return empty({ title: 'Klaviyo did not answer', icon: 'alert', text: String(error || 'Try again in a minute.') });
}
/** The line every tab ends on: how each number is counted. Both are Klaviyo's credit, so never added. */
export function footLine(extra, { share = false } = {}) {
  return h('footer', { class: 'em-foot' },
    h('p', null, srcIcon('triple_whale', { size: 12, tip: TW_TIP }), ' ', HOW_COUNTED.lead),
    h('p', null, srcIcon('klaviyo', { size: 12 }), ' ', HOW_COUNTED.second),
    h('p', null, HOW_COUNTED.never),
    share ? h('p', null, HOW_COUNTED.share) : null,
    extra ? h('p', null, extra) : null);
}
/** A plain-words line for a part Klaviyo did not return (never shown on a healthy read). */
export const notReadLine = text => (text ? h('p', { class: 'em-warn', role: 'status' }, ic('alert'), ' ', text) : null);
/** A tile: label with its source logo, the big value, a line under it, an optional part (a bar) and a foot. */
export function tile({ label, source, value, under, part, foot, state }) {
  return h('div', { class: 'em-tile' + (state ? ' ' + state : '') },
    h('div', { class: 'em-tl' }, source ? srcIcon(source, { size: 14, tip: source === 'triple_whale' ? TW_TIP : undefined }) : null, h('span', null, label)),
    h('div', { class: 'em-tv num' }, value),
    under ? h('div', { class: 'em-tu' }, under) : null,
    part || null,
    foot ? h('div', { class: 'em-tf' }, foot) : null);
}
export const chTag = ch => (ch === 'sms' ? h('span', { class: 'em-ch' }, 'Text') : null);

/** Stacked day columns: campaigns (the data orange) under flows (the light orange), the compare as a dashed mark on
    each day. rows: [{ date, campaigns, flows, total, ghost, ghostDate }] */
export function dayColumns(rows, { ghostLabel } = {}) {
  const V7 = isV7();
  const max = Math.max(1, ...rows.map(r => Math.max(r.total || 0, (r.campaigns || 0) + (r.flows || 0), r.ghost || 0)));
  const every = Math.max(1, Math.ceil(rows.length / 10));
  const cols = rows.map((r, i) => {
    const c = r.campaigns || 0, f = r.flows || 0, rest = Math.max(0, (r.total || 0) - c - f);
    const col = h('div', { class: 'em-col', tabindex: '0', 'aria-label': `${day(r.date)}: ${usd(r.total)}, campaigns ${usd(r.campaigns)}, flows ${usd(r.flows)}` + (ok(r.ghost) ? `, ${ghostLabel || 'compare'} ${usd(r.ghost)}` : '') },
      h('div', { class: 'em-stk' },
        rest > 0 ? h('b', { class: 'bk bk-wait', style: { height: (100 * rest / max).toFixed(2) + '%' } }) : null,
        h('b', { class: 'bk bk-part', style: { height: (100 * f / max).toFixed(2) + '%' } }),
        h('b', { class: 'bk bk-data', style: { height: (100 * c / max).toFixed(2) + '%' } })),
      ok(r.ghost) ? h('b', { class: 'em-ghost', style: { bottom: (100 * r.ghost / max).toFixed(2) + '%' }, 'aria-hidden': 'true' }) : null,
      h('span', { class: 'em-x' }, i % every === 0 ? day(r.date) : ''));
    if (!V7) tooltip(col, () => [h('b', null, day(r.date)), h('span', null, 'Campaigns ' + usd(r.campaigns)), h('span', null, 'Flows ' + usd(r.flows)),
      ok(r.ghost) ? h('span', null, (ghostLabel || 'Compare') + (r.ghostDate ? ' (' + day(r.ghostDate) + ')' : '') + ' ' + usd(r.ghost)) : null].filter(Boolean), { delay: 0 });
    return col;
  });
  const box = h('div', { class: 'em-cols', role: 'group', 'aria-label': 'Email and SMS sales by day' }, h('div', { class: 'em-scale num' }, usd(max)), cols);
  /* the new look: one shared box (kit/hovertip.js) over the whole row of columns, the guide and dot on the day */
  if (V7) colHover(box, cols, i => { const r = rows[i];
    return { title: tipTitle(r.date, 'day'), rows: [
      { name: 'Campaigns', value: usd(r.campaigns), sw: 'bar' }, { name: 'Flows', value: usd(r.flows), sw: 'part' },
      { name: 'Total', value: usd(r.total), sw: 'none', delta: ok(r.ghost) ? deltaPct(r.total, r.ghost) : null },
      ok(r.ghost) ? { name: (ghostLabel || 'Compare') + (r.ghostDate ? ' (' + day(r.ghostDate) + ')' : ''), value: usd(r.ghost), sw: 'dash' } : null] }; }, '.em-stk');
  return box;
}
/* the shared tooltip over a row of HTML columns: x at each column's middle, the dot on top of its mark */
function colHover(box, cols, content, markSel) {
  const at = (i, r) => { const c = cols[i]; if (!c) return null; const b = c.getBoundingClientRect(); return { x: b.left - r.left + b.width / 2, c }; };
  chartHover(box, box, { n: cols.length, content,
    xPx: (i, r) => { const a = at(i, r); return a ? a.x : 0; },
    yPx: (i, r) => { const a = at(i, r); if (!a) return null; const m = a.c.querySelector(markSel); const kids = m ? [...m.children].filter(k => k.offsetHeight > 0) : []; return kids.length ? Math.min(...kids.map(k => k.getBoundingClientRect().top)) - r.top : null; },
    pick: e => { const c = e.target.closest && e.target.closest('.em-col, .em-mc'); const i = c ? cols.indexOf(c) : -1; return i >= 0 ? i : null; } });
  box.tabIndex = 0;
}
/** Mirrored columns: joined above the line, left below it. rows: [{ date, joined, left }] */
export function mirrorColumns(rows) {
  const V7 = isV7();
  const max = Math.max(1, ...rows.map(r => Math.max(r.joined || 0, r.left || 0)));
  const every = Math.max(1, Math.ceil(rows.length / 10));
  const box = h('div', { class: 'em-mir', role: 'group', 'aria-label': 'Joined and left by day' }, rows.map((r, i) => {
    const col = h('div', { class: 'em-mc', tabindex: '0', 'aria-label': `${day(r.date)}: ${num(r.joined)} joined, ${num(r.left)} left` },
      h('div', { class: 'em-up' }, h('b', { class: 'bk bk-data', style: { height: (100 * (r.joined || 0) / max).toFixed(2) + '%' } })),
      h('div', { class: 'em-dn' }, h('b', { class: 'bk bk-part', style: { height: (100 * (r.left || 0) / max).toFixed(2) + '%' } })),
      h('span', { class: 'em-x' }, i % every === 0 ? day(r.date) : ''));
    if (!V7) tooltip(col, () => [h('b', null, day(r.date)), h('span', null, num(r.joined) + ' joined'), h('span', null, num(r.left) + ' left'), h('span', null, 'Net ' + ((r.joined || 0) - (r.left || 0) >= 0 ? '+' : '') + num((r.joined || 0) - (r.left || 0)))], { delay: 0 });
    return col;
  }));
  if (V7) colHover(box, [...box.children], i => { const r = rows[i], net = (r.joined || 0) - (r.left || 0);
    return { title: tipTitle(r.date, 'day'), rows: [{ name: 'Joined', value: num(r.joined), sw: 'bar' }, { name: 'Left', value: num(r.left), sw: 'part' },
      { name: 'Net', value: (net >= 0 ? '+' : '−') + num(Math.abs(net)), sw: 'none' }] }; }, '.em-up');
  return box;
}
/** The flows against campaigns bar (kit stackBar) with its note. */
export const splitBar = split => h('div', { class: 'em-split' },
  stackBar({ parts: [{ label: 'Campaigns', value: split.campaigns }, { label: 'Flows', value: split.flows }], format: 'money', label: 'Flows against campaigns', height: 10 }));
export const windowWords = win => (win ? win.label && win.label !== win.dates ? `${win.label}, ${win.dates}` : win.dates || datesLabel(win.from, win.to) : '');

/* ---------- the Send sheet ---------- */
const kv = pairs => h('dl', { class: 'em-kv' }, pairs.filter(Boolean).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', { class: 'num' }, v))));
/** openSend(row): one sent campaign in a drawer. Subject, time, audience, then its results (Klaviyo's count). */
export function openSend(r) {
  setParam('send', r.id);
  const f = sendFacts(r), sms = r.channel === 'sms';
  const body = h('div', { class: 'em-send' },
    h('section', { class: 'em-msg' },
      h('small', null, sms ? 'Text' : 'Email', r.send_local ? ', sent ' + when(r.send_local) : r.sent ? ', sent ' + day(r.sent) : ''),
      h('b', null, r.subject || r.name),
      r.preview ? h('p', null, r.preview) : null),
    kv([
      ['Sent', when(r.send_local) || day(r.sent) || 'Not read'],
      ['Audience', audienceText(r.audiences) || 'Not read'],
      ['Sent to', ok(r.recipients) ? num(r.recipients) + ' people' : r.notRead ? 'Not read' : 'No data'],
    ]),
    h('h3', { class: 'em-h3' }, 'Results', pill('quiet', "Klaviyo's count")),
    r.notRead ? notReadLine('Klaviyo did not return results for this send, so none are shown. They are not zero.') : kv([
      !sms && ['Opened', rate(r.open_rate) + (ok(f.opened) ? ', ' + num(f.opened) + ' people' : '')],
      ['Clicked', rate(r.click_rate, 2) + (ok(f.clicked) ? ', ' + num(f.clicked) + ' people' : '')],
      ['Orders', count(r.orders)],
      ['Sales', usd(r.sales)],
      ['Sales per message', ok(f.perMessage) ? money(f.perMessage, { cents: true }) : 'No data'],
      ['Unsubscribed', rate(r.unsub_rate, 2) + (ok(f.unsubs) ? ', ' + num(f.unsubs) + ' people' : '')],
    ]),
    h('p', { class: 'em-quiet' }, "Klaviyo's own count for this send: orders within its window after an open or a click. Triple Whale does not split sales by send."));
  const sh = drawer({ title: r.name, sub: sms ? 'Text campaign' : 'Email campaign', body, width: 520, more: { link: false },
    onClose: () => { if (!sh.leaving && query().get('send') === r.id) setParam('send', null); } });
  sh.leave = () => { sh.leaving = true; sh.close(true); };
  return sh;
}
export { swap, ic };
