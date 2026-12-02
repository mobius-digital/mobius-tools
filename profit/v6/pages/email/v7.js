/* Email / SMS in the new look (v7, look.js isV7; Cole's Dec 1 walkthrough: "Mostly tables, no charts. Wants to SEE
   the emails, and a calendar of what went out when"). The four tabs draw here when html[data-look="v7"] is on; the
   reads (overview.js, campaigns.js, flows.js, calendar.js) and the numbers (model.js, v7-model.js) are the same as the
   old look's, so the two looks cannot disagree. The old look never reaches this file.

     Overview   one sentence, then two charts: email and SMS against store sales (with the share), campaigns against
                flows. The tables (the two reads of Klaviyo's credit, email against SMS, list growth) fold under them.
     Calendar   a month grid like Klaviyo's and Hyros's: each send on its day in the store's time zone with its subject
                and Klaviyo's count; scheduled sends dashed. A send opens the email.
     Campaigns  revenue per send over time on top (a column per send, tap one to open it), the compact table below.
     Flows      revenue by flow as a sorted bar chart, the five core flows as one strip, the table below.
     Send       the pop-up: the email itself in a sandboxed frame (srcdoc, no scripts), beside its subject, preview
                text, send time, audience size, opens, clicks, orders and revenue (Klaviyo's count).

   Charts use the one shared tooltip (kit/hovertip.js) through pages/metric/v7.js (sized, hoverLayer). Read only. */

import { h, swap, addStyles, block, dataTable, statusDot, iconButton, button, sheet, ic, skeleton } from '../../kit.js';
import { money, num } from '../../fmt.js';
import { sized, hoverLayer, niceMax, axisText, barPath, esc, V7_CSS } from '../metric/v7.js';
import { tipTitle } from '../../kit/hovertip.js';
import { ok, sendFacts, audienceText } from './model.js';
import { usd, rate, when, day, setParam, query, klaviyoState, notReadLine } from './sheet.js';
import { messageFor } from './reads.js';
import { storeDays, splitDays, headline, sendSeries, flowBars, calendarModel, addMonths, monthOf, shortDay, safeDoc, FRAME_SANDBOX } from './v7-model.js';
import { EMV_CSS } from './v7-style.js';

const NS = 'http://www.w3.org/2000/svg';
export const MENU_LABEL = 'Email / SMS';
export function styles() { addStyles('mx-v7-styles', V7_CSS); addStyles('emv-css', EMV_CSS); }

const legend = items => h('div', { class: 'emv-lg' }, items.map(([cls, label]) => h('span', null, h('i', { class: 'emv-sw ' + cls, 'aria-hidden': 'true' }), label)));
const stat = (label, value, cls) => h('div', { class: 'emv-st' + (cls ? ' ' + cls : '') }, h('span', null, label), h('b', { class: 'num' }, value));
const pctText = v => (ok(v) ? Math.round(v * 1000) / 10 + '%' : 'No data');
/** A folded part: drawn the first time it opens, so the page starts with its charts only. */
function fold(label, build) {
  const d = h('details', { class: 'emv-fold' }, h('summary', null, ic('chevron'), h('span', null, label)));
  let built = false;
  d.addEventListener('toggle', () => { if (d.open && !built) { built = true; d.append(h('div', { class: 'emv-fold-b' }, build())); } });
  return d;
}

/* ---------- charts ---------- */
const L = 52, R = 10, T = 12, B = 26;
const xLabels = (n, pw, labels, H, x) => {
  const every = Math.ceil(n / Math.max(2, Math.floor(pw / 64)));
  let s = '';
  for (let i = 0; i < n; i++) if (i % every === 0 || i === n - 1) s += `<text class="v7c-ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>`;
  return s;
};
const grid = (top, step, y, W) => { let s = ''; for (let v = 0; v <= top + 1e-9; v += step) s += `<line class="v7c-g${v === 0 ? ' base' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="v7c-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(axisText(v, 'money'))}</text>`; return s; };

/** Store sales by day (the muted column) with the email and SMS part of each day in orange inside it. */
export function storeChart(rows) {
  const n = rows.length, H = 250;
  const { top, step } = niceMax(Math.max(1, ...rows.map(r => Math.max(r.store || 0, r.email || 0))));
  const geo = W => { const pw = W - L - R, ph = H - T - B, slot = pw / n, bw = Math.max(3, Math.min(30, slot * 0.62)); return { pw, ph, slot, bw, x: i => L + slot * i + slot / 2, y: v => T + ph - (v / top) * ph }; };
  const draw = W => {
    const g = geo(W);
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Email and SMS sales against store sales by day">` + grid(top, step, g.y, W);
    rows.forEach((r, i) => {
      const x0 = g.x(i) - g.bw / 2;
      if (ok(r.store) && r.store > 0) s += `<path class="emv-store" data-i="${i}" d="${barPath(x0, g.y(r.store), g.bw, Math.max(1, (r.store / top) * g.ph))}"/>`;
      if (ok(r.email) && r.email > 0) s += `<path class="v7c-bar" data-i="${i}" d="${barPath(x0, g.y(r.email), g.bw, Math.max(1, (r.email / top) * g.ph))}"/>`;
    });
    return s + xLabels(n, g.pw, rows.map(r => shortDay(r.date)), H, g.x) + '</svg>';
  };
  return sized(draw, { height: H, hover: (box, svg, tip, W) => { const g = geo(W);
    hoverLayer(box, svg, tip, { n, x: g.x, y: i => (ok(rows[i].email) && rows[i].email > 0 ? g.y(rows[i].email) : null), plotTop: T, plotBottom: H - B,
      sw: { cur: 'bar', store: 'muted', none: 'none' },
      rows: i => { const r = rows[i]; return { title: tipTitle(r.date, 'day'), lines: [
        { cls: 'store', label: 'Store sales', value: ok(r.store) ? usd(r.store) : 'Not read' },
        { cls: 'cur', label: 'Email and SMS', value: usd(r.email) },
        { cls: 'none', label: 'Share', value: pctText(r.share) }] }; } }); } });
}

/** Campaigns over flows by day, stacked with a 2px gap (anything Triple Whale did not split sits on top, hatched). */
export function splitChart(rows) {
  const n = rows.length, H = 220;
  const tot = r => Math.max(r.total || 0, (r.campaigns || 0) + (r.flows || 0));
  const { top, step } = niceMax(Math.max(1, ...rows.map(tot)));
  const geo = W => { const pw = W - L - R, ph = H - T - B, slot = pw / n, bw = Math.max(3, Math.min(30, slot * 0.62)); return { pw, ph, slot, bw, x: i => L + slot * i + slot / 2, y: v => T + ph - (v / top) * ph }; };
  const draw = W => {
    const g = geo(W);
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Campaigns and flows by day">` + grid(top, step, g.y, W);
    rows.forEach((r, i) => {
      const x0 = g.x(i) - g.bw / 2, f = r.flows || 0, c = r.campaigns || 0, rest = Math.max(0, (r.total || 0) - c - f);
      const hgt = v => (v / top) * g.ph;
      let base = T + g.ph;
      const seg = (v, cls, last) => { if (!(v > 0)) return; const hh = Math.max(1, hgt(v)); const y0 = base - hh;
        s += last ? `<path class="${cls}" data-i="${i}" d="${barPath(x0, y0, g.bw, hh)}"/>` : `<rect class="${cls}" data-i="${i}" x="${x0}" y="${y0}" width="${g.bw}" height="${hh}"/>`; base = y0 - 2; };
      const order = [[f, 'emv-flow'], [c, 'v7c-bar'], [rest, 'emv-rest']].filter(p => p[0] > 0);
      order.forEach((p, k) => seg(p[0], p[1], k === order.length - 1));
    });
    return s + xLabels(n, g.pw, rows.map(r => shortDay(r.date)), H, g.x) + '</svg>';
  };
  return sized(draw, { height: H, hover: (box, svg, tip, W) => { const g = geo(W);
    hoverLayer(box, svg, tip, { n, x: g.x, y: i => (tot(rows[i]) > 0 ? g.y(tot(rows[i])) + 0 : null), plotTop: T, plotBottom: H - B, sw: { cur: 'bar', flow: 'part', none: 'none' },
      rows: i => { const r = rows[i]; return { title: tipTitle(r.date, 'day'), lines: [
        { cls: 'cur', label: 'Campaigns', value: usd(r.campaigns) }, { cls: 'flow', label: 'Flows', value: usd(r.flows) },
        { cls: 'none', label: 'Total', value: usd(r.total) }] }; } }); } });
}

/** Revenue per send over time: a column per send, oldest on the left, email orange and texts slate. Tap one to open. */
export function sendChart(series, onOpen) {
  const n = series.length, H = 240;
  const { top, step } = niceMax(Math.max(1, ...series.map(r => r.value || 0)));
  const geo = W => { const pw = W - L - R, ph = H - T - B, slot = pw / n, bw = Math.max(4, Math.min(34, slot * 0.6)); return { pw, ph, slot, bw, x: i => L + slot * i + slot / 2, y: v => T + ph - (v / top) * ph }; };
  let api = null;
  const draw = W => {
    const g = geo(W);
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sales per send, Klaviyo's count">` + grid(top, step, g.y, W);
    series.forEach((r, i) => {
      const x0 = g.x(i) - g.bw / 2;
      if (ok(r.value) && r.value > 0) s += `<path class="${r.channel === 'sms' ? 'emv-sms' : 'v7c-bar'}" data-i="${i}" d="${barPath(x0, g.y(r.value), g.bw, Math.max(1, (r.value / top) * g.ph))}"/>`;
      else s += `<rect class="emv-zero" data-i="${i}" x="${x0}" y="${T + g.ph - 2}" width="${g.bw}" height="2" rx="1"/>`;
    });
    return s + xLabels(n, g.pw, series.map(r => shortDay(r.sent)), H, g.x) + '</svg>';
  };
  const box = sized(draw, { height: H, hover: (bx, svg, tip, W) => { const g = geo(W);
    api = hoverLayer(bx, svg, tip, { n, x: g.x, y: i => (ok(series[i].value) && series[i].value > 0 ? g.y(series[i].value) : null), plotTop: T, plotBottom: H - B,
      sw: { cur: 'bar', sms: 'slate', none: 'none' },
      rows: i => { const r = series[i]; return { title: r.subject || r.name, lines: [
        { cls: 'none', label: 'Sent', value: when(r.send_local) || day(r.sent) },
        { cls: r.channel === 'sms' ? 'sms' : 'cur', label: "Sales, Klaviyo's count", value: r.notRead ? 'Not read' : usd(r.value) },
        { cls: 'none', label: 'Sent to', value: ok(r.recipients) ? num(r.recipients) : 'No data' },
        { cls: 'none', label: 'Orders', value: ok(r.orders) ? num(r.orders) : 'No data' }] }; } }); } });
  box.classList.add('emv-click');
  box.addEventListener('click', () => { const i = api && api.at ? api.at() : -1; if (i >= 0 && series[i]) onOpen(series[i]); });
  box.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const i = api && api.at ? api.at() : -1; if (i >= 0 && series[i]) onOpen(series[i]); });
  return box;
}

/** Revenue by flow, sorted, one bar each with its share of all flow sales. */
export function flowChart(fb, { onPick } = {}) {
  const max = Math.max(1, ...fb.bars.map(r => r.sales));
  return h('div', { class: 'emv-fb', role: 'list' }, fb.bars.map(r => h('div', { class: 'emv-fb-r', role: 'listitem', title: r.name },
    h('span', { class: 'emv-fb-n' }, h('i', { class: 'emv-dot ' + (r.status === 'live' ? 'live' : 'off'), 'aria-hidden': 'true' }), h('span', null, r.name)),
    h('span', { class: 'emv-fb-t' }, h('i', { style: { width: Math.max(1.5, (r.sales / max) * 100) + '%' } })),
    h('b', { class: 'num' }, usd(r.sales)),
    h('span', { class: 'emv-fb-p num' }, ok(r.share) ? Math.round(r.share * 100) + '%' : ''))));
}

/* ---------- Overview ---------- */
export function overviewV7(root, ctx, d, parts) {
  styles();
  const m = d.model, W = parts.windowWords(ctx.win), cmpWord = d.cw ? (d.cw.label ? d.cw.label.charAt(0).toLowerCase() + d.cw.label.slice(1) : 'the compare period') : null;
  const rows = storeDays(m.days, d.store ? d.store.series : null);
  const say = h('p', { class: 'emv-say' }, headline(m, rows, { usd, cmpWord }));
  const any = m.days.some(r => (r.total || 0) > 0);
  const storeTotal = m.share.revenue;
  const one = block({ title: 'Email and SMS against store sales', range: W, share: false },
    h('div', { class: 'emv-stats' }, stat('Email and SMS', usd(m.sales.lead), 'data'), stat('Store sales', ok(storeTotal) ? usd(storeTotal) : 'Not read', 'store'), stat('Share of store sales', pctText(m.share.value))),
    m.tw.error ? notReadLine('Triple Whale did not answer: ' + m.tw.error) : any ? storeChart(rows) : h('p', { class: 'emv-quiet' }, 'No email or SMS sales came through for these dates.'),
    any ? legend([['store', 'Store sales'], ['data', "Email and SMS, Klaviyo's credit"]]) : null,
    d.store && d.store.state === 'error' ? notReadLine('Store sales by day were not read: ' + (d.store.stateNote || 'the store read failed') + '.') : null);
  const sp = m.split, split = splitDays(m);
  const two = block({ title: 'Campaigns against flows', range: W, share: false },
    sp ? h('div', { class: 'emv-stats' }, stat('Campaigns', usd(sp.campaigns) + '  ' + Math.round((sp.campaigns / (sp.campaigns + sp.flows)) * 100) + '%', 'data'),
      stat('Flows', usd(sp.flows) + '  ' + Math.round((sp.flows / (sp.campaigns + sp.flows)) * 100) + '%', 'part')) : null,
    sp && sp.by === 'klaviyo' ? h('p', { class: 'emv-quiet' }, sp.note) : null,
    /* the days come from whichever read gave the split (Triple Whale's series or Klaviyo's daily read); no split by
       day means no chart, never a row of zeros */
    split ? splitChart(split) : sp ? null : h('p', { class: 'emv-quiet' }, 'Neither Triple Whale nor Klaviyo split these dates.'),
    split ? legend([['data', 'Campaigns'], ['part', 'Flows']].concat(split.some(r => (r.total || 0) - (r.campaigns || 0) - (r.flows || 0) > 0.5) ? [['rest', 'Not split']] : [])) : null);
  const more = fold("The numbers: Klaviyo's credit read two ways, email against SMS, list growth", () => [parts.twoReads(m), parts.channels(m, ctx.brand, W), parts.growth(m, ctx.brand, W)]);
  swap(root, h('div', { class: 'emv' }, say, one, two, more));
}

/* ---------- Campaigns ---------- */
export function campaignsV7(root, ctx, d, parts) {
  styles();
  const m = d.model, W = parts.windowWords(ctx.win);
  if (m.error) { swap(root, h('div', { class: 'emv' }, block({ title: 'Campaigns', range: W, share: false }, klaviyoState(ctx.brand, m, 'Campaigns')))); return; }
  const series = sendSeries(m.sent);
  const open = r => openSendV7(r, ctx.brand);
  const read = series.filter(r => ok(r.value));
  const best = read.slice().sort((a, b) => b.value - a.value)[0];
  const chart = block({ title: 'Sales per send', range: W + " · Klaviyo's count", share: false },
    series.length ? h('div', { class: 'emv-stats' }, stat('Sends', num(series.length)), stat("Sales, Klaviyo's count", ok(m.totals.second) ? usd(m.totals.second) : 'Not read', 'data'),
      best ? stat('Best send', usd(best.value) + ', ' + shortDay(best.sent)) : null) : null,
    series.length ? sendChart(series, open) : h('p', { class: 'emv-quiet' }, 'No campaign went out in these dates. Pick a longer range to see earlier sends.'),
    series.some(r => r.channel === 'sms') ? legend([['data', 'Email'], ['sms', 'Text']]) : null,
    notReadLine(m.reason));
  const coming = m.upcoming.length ? parts.coming(m) : null;
  swap(root, h('div', { class: 'emv' }, chart, coming, series.length ? parts.table(m, W, open) : null));
}

/* ---------- Flows ---------- */
const HOW = { both: 'by trigger and name', name: 'by name', trigger: 'by trigger only' };
export function flowsV7(root, ctx, d, parts) {
  styles();
  const m = d.model;
  if (m.error) { swap(root, h('div', { class: 'emv' }, block({ title: 'Flows', range: 'Last 90 days', share: false }, klaviyoState(ctx.brand, m, 'Flows')))); return; }
  const fb = flowBars(m.rows);
  const chart = block({ title: 'Sales by flow', range: "Klaviyo's last 90 days · Klaviyo's count", share: false },
    fb.bars.length ? h('div', { class: 'emv-stats' }, stat('All flows', usd(fb.total), 'data'), stat('Live flows', num(m.rows.filter(r => r.status === 'live').length) + ' of ' + num(m.rows.length))) : null,
    fb.bars.length ? flowChart(fb) : h('p', { class: 'emv-quiet' }, m.failed ? 'Klaviyo did not return flow results.' : 'No flow made a sale in the last 90 days.'),
    fb.idle ? h('p', { class: 'emv-quiet' }, fb.idle + (fb.idle === 1 ? ' flow made' : ' flows made') + ' no sales; they are in the table below.') : null,
    notReadLine(m.reason));
  const core = h('div', { class: 'emv-core', role: 'list', 'aria-label': 'The five core flows' }, m.core.map(c => {
    const f = c.flow;
    return h('div', { class: 'emv-slot' + (f ? (f.status === 'live' ? ' live' : ' off') : ' miss'), role: 'listitem', title: f ? f.name + ', matched ' + HOW[c.how] : 'No flow found by name or trigger' },
      h('span', null, c.label), f ? (f.status === 'live' ? statusDot('good', 'Live') : statusDot('warn', f.status === 'manual' ? 'Off' : 'Draft')) : statusDot('bad', 'Missing'));
  }));
  const tableBox = h('div');
  swap(root, h('div', { class: 'emv' }, chart, block({ title: 'The five core flows', range: 'Live or not', share: false }, core),
    block({ title: 'Every flow', range: "Last 90 days · Klaviyo's count", share: false, flush: true }, tableBox)));
  parts.flowTable(tableBox);
}

/* ---------- Calendar ---------- */
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const hourText = local => { const mm = /T(\d{2}):(\d{2})/.exec(String(local || '')); if (!mm) return ''; const hr = +mm[1]; return (hr % 12 || 12) + (mm[2] === '00' ? '' : ':' + mm[2]) + (hr < 12 ? 'am' : 'pm'); };
export function calendarV7(root, ctx, d, { month, onMonth, klaviyoLink }) {
  styles();
  const tz = (ctx.brand && ctx.brand.tz) || 'America/Chicago';
  const cal = calendarModel({ camps: d.camps, tz, month, today: d.today });
  if (cal.error) { swap(root, h('div', { class: 'emv' }, block({ title: 'Send calendar', share: false }, klaviyoState(ctx.brand, cal, 'Sends')))); return; }
  const prev = addMonths(month, -1), next = addMonths(month, 1);
  const nav = h('div', { class: 'emv-mnav' },
    iconButton('chevron-left', { label: 'Previous month', size: 'sm', kind: 'secondary', disabled: prev < cal.first, onClick: () => onMonth(prev) }),
    h('h2', { class: 'emv-mon' }, cal.label),
    iconButton('chevron-right', { label: 'Next month', size: 'sm', kind: 'secondary', disabled: next > cal.last, onClick: () => onMonth(next) }),
    monthOf(d.today) !== month ? button('This month', { size: 'sm', onClick: () => onMonth(monthOf(d.today)) }) : null,
    h('span', { class: 'sp' }),
    h('div', { class: 'emv-stats inline' }, stat('Sends', num(cal.count)), stat("Sales, Klaviyo's count", cal.total == null ? 'Not read' : usd(cal.total), 'data'),
      cal.upcomingCount ? stat('Scheduled', num(cal.upcomingCount)) : null));
  const open = r => openSendV7(r, ctx.brand);
  const cell = c => {
    const empty = !c.sends.length && !c.upcoming.length;
    return h('div', { class: 'emv-day' + (c.inMonth ? '' : ' out') + (c.today ? ' today' : '') + (empty ? ' empty' : ''), role: 'gridcell', 'aria-label': shortDay(c.date) },
      h('div', { class: 'emv-dn' }, h('span', { class: 'wd' }, DOW[new Date(c.date + 'T12:00:00Z').getUTCDay()] + ', ' + shortDay(c.date)), h('span', { class: 'dd num' }, String(c.day))),
      c.sends.map(r => h('button', { type: 'button', class: 'emv-chip ' + r.channel, onClick: () => open(r), 'aria-label': (r.channel === 'sms' ? 'Text: ' : 'Email: ') + (r.subject || r.name) + ', ' + (r.notRead ? 'results not read' : usd(r.sales)) },
        h('span', { class: 'emv-ct' }, ic(r.channel === 'sms' ? 'send' : 'mail'), h('span', null, hourText(r.send_local))),
        h('span', { class: 'emv-cs' }, r.subject || r.name),
        h('b', { class: 'emv-cv num' }, r.notRead ? 'Not read' : usd(r.sales || 0)))),
      c.upcoming.map(u => h('a', { class: 'emv-chip up', href: klaviyoLink(u.id), target: '_blank', rel: 'noopener noreferrer', title: 'Open in Klaviyo' },
        h('span', { class: 'emv-ct' }, ic(u.channel === 'sms' ? 'send' : 'mail'), h('span', null, u.status + ' ' + hourText(u.send_local))),
        h('span', { class: 'emv-cs' }, u.subject || u.name))));
  };
  const grid = h('div', { class: 'emv-cal', role: 'grid', 'aria-label': 'Sends in ' + cal.label },
    h('div', { class: 'emv-dow', role: 'row' }, DOW.map(x => h('span', { role: 'columnheader' }, x))),
    cal.weeks.map(w => h('div', { class: 'emv-wk', role: 'row' }, w.map(cell))));
  const cover = !cal.covered && cal.coverFrom ? notReadLine(cal.coverWhy === 'cap' ? 'Klaviyo lists the newest 60 sends: sends before ' + day(cal.coverFrom) + ' are not shown.' : 'Klaviyo keeps 90 days of send results: results before ' + day(cal.coverFrom) + ' are incomplete.') : null;
  swap(root, h('div', { class: 'emv' }, h('section', { class: 'eb emv-calbox' }, nav, legend([['data', 'Email'], ['sms', 'Text'], ['up', 'Scheduled']]), grid,
    !cal.count && !cal.upcomingCount ? h('p', { class: 'emv-quiet' }, 'Nothing went out in ' + cal.label + '.') : null, cover, notReadLine(cal.reason))));
}

/* ---------- the Send pop-up: the email itself ---------- */
let OPEN = null;
export function closeSend() { if (OPEN) { try { OPEN.close(true); } catch {} OPEN = null; } }
/** The email in a sandboxed frame: srcdoc with no scripts and no access to this app. */
export function emailFrame(html, title) {
  return h('iframe', { class: 'emv-frame', title: title || 'The email as sent', sandbox: FRAME_SANDBOX, referrerpolicy: 'no-referrer', srcdoc: safeDoc(html) });
}
export function openSendV7(r, brand) {
  styles();
  closeSend();
  setParam('send', r.id);
  const sms = r.channel === 'sms', f = sendFacts(r);
  const facts = h('dl', { class: 'emv-kv' }, [
    ['Sent', when(r.send_local) || day(r.sent) || 'Not read'],
    ['Sent to', ok(r.recipients) ? num(r.recipients) + ' people' : r.notRead ? 'Not read' : 'No data'],
    ['Audience', audienceText(r.audiences) || 'Not read'],
    !sms && ['Opened', r.notRead ? 'Not read' : rate(r.open_rate) + (ok(f.opened) ? ', ' + num(f.opened) : '')],
    ['Clicked', r.notRead ? 'Not read' : rate(r.click_rate, 2) + (ok(f.clicked) ? ', ' + num(f.clicked) : '')],
    ['Orders', r.notRead ? 'Not read' : ok(r.orders) ? num(r.orders) : 'No data'],
    ["Sales, Klaviyo's count", r.notRead ? 'Not read' : usd(r.sales)],
    ['Per message', ok(f.perMessage) ? money(f.perMessage, { cents: true }) : 'No data'],
  ].filter(Boolean).map(([k, v], i) => h('div', { class: i === 6 ? 'big' : null }, h('dt', null, k), h('dd', { class: 'num' }, v))));
  const env = h('div', { class: 'emv-env' },
    /* the title is the campaign's name; the subject shows here when it says something else */
    r.subject && r.subject !== r.name ? h('b', { class: 'emv-subj' }, r.subject) : null,
    r.preview ? h('p', { class: 'emv-prev' }, r.preview) : null);
  const stage = h('div', { class: 'emv-stage' }, skeleton('chart'));
  const widths = h('div', { class: 'v7-seg', role: 'group', 'aria-label': 'Width' },
    ['Desktop', 'Phone'].map((w, i) => h('button', { type: 'button', 'aria-pressed': String(i === 0), onClick: e => {
      widths.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      stage.classList.toggle('phone', w === 'Phone'); } }, w)));
  const body = h('div', { class: 'emv-send' },
    h('div', { class: 'emv-look' }, env, sms ? null : h('div', { class: 'emv-bar' }, widths), stage),
    h('aside', { class: 'emv-side' }, h('p', { class: 'emv-sidet' }, "Results, Klaviyo's count"), facts,
      r.notRead ? notReadLine('Klaviyo did not return results for this send. They are not zero.') : null,
      h('a', { class: 'btn secondary sm', href: 'https://www.klaviyo.com/campaign/' + encodeURIComponent(r.id) + '/wizard', target: '_blank', rel: 'noopener noreferrer' }, 'Open in Klaviyo', ic('external'))));
  const sh = sheet({ title: r.name, sub: sms ? 'Text campaign' : 'Email campaign', body, width: 1080,
    onClose: () => { if (!sh.leaving && query().get('send') === r.id) setParam('send', null); if (OPEN === sh) OPEN = null; } });
  sh.leave = () => { sh.leaving = true; sh.close(true); };
  OPEN = sh;
  messageFor(brand, r.message_id || r.id).then(res => {
    if (OPEN !== sh) return;
    const msg = res.data;
    if (res.error || !msg) { swap(stage, h('p', { class: 'emv-quiet' }, 'Klaviyo did not return this email: ' + (res.error || 'no answer') + '.')); return; }
    if (sms || msg.channel === 'sms' || (!msg.html && msg.text && !msg.subject)) {
      swap(stage, h('div', { class: 'emv-sms-ph' }, h('div', { class: 'emv-sms-b' }, msg.text || 'Klaviyo returned no text for this message.'),
        msg.media_url ? h('img', { src: msg.media_url, alt: '', class: 'emv-sms-img', referrerpolicy: 'no-referrer' }) : null));
      stage.classList.add('sms');
      return;
    }
    if (msg.from_label || msg.from_email) env.prepend(h('span', { class: 'emv-from' }, 'From ', h('b', null, msg.from_label || ''), msg.from_email ? ' <' + msg.from_email + '>' : ''));
    if (!msg.html) { swap(stage, h('p', { class: 'emv-quiet' }, msg.html_error || 'Klaviyo returned no design for this email.')); return; }
    swap(stage, emailFrame(msg.html, 'The email: ' + (r.subject || r.name)));
  });
  return sh;
}
