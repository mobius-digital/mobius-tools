/* Email / SMS > Themes (the new look only, 2026-12-10).
   Its question: which offers and angles sell?
   Its job: pick the offer and the angle of the next send. A group opens its campaigns; nothing here sends or edits.
     1. Sends by offer or angle (?by=): one row per group with campaigns, recipients, open rate, click rate, sales per
        recipient, sales per campaign and sales, each with its change on the period before (rates in points), cells
        shaded by rank. "Over time" (?view=time) draws one line per group over its own 12 weeks. A row opens the
        campaigns in that group (?group=).
     2. Subject lines: the email sends in these dates with the best open rate.
     3. When sends do best: by day of week or hour of day (?timing=), each figure against the average send, over the
        last 90 days of sends.
     4. How it's calculated.
   Labels come from each send's own words (more/label.js), else the calendar's sale on the send day. Reads:
   more/reads.js themesRead. Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, table7, seg, select7 } from '../../kit/v7.js';
import { holdFocus, howFold, ask, shade, pillCell } from '../creative/all/view.js';
import { rankShade } from '../creative/all/model.js';
import { param, setParam } from '../customers/life/view.js';
import { MENU_LABEL } from './v7.js';
import { isV7 } from '../../look.js';
import { FLOWS_ATTR } from './model.js';
import { themesRead } from './more/reads.js';
import { emFrame, ptChip, multiLine, note } from './more/view.js';
import { THEME_BY, themeOf, groupsOf, themeSentence, trendOf, TREND_METRICS, subjectRows, timingOf, TIMING_BY, inside, beforeOf, coverFrom,
  HOW, money, cents, count, pct, plural, spanText, md, SUBJECT_MIN, TIMING_MIN } from './more/model.js';
import { addDays } from '../../window.js';

let FRAME = null;
const FMT = { money, cents, pct };

export default {
  title: () => MENU_LABEL,
  controls: ['range'],
  attrLine: FLOWS_ATTR,
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    /* the old look has no Themes tab: a saved link opens its Overview */
    if (!isV7()) { try { location.replace(String(location.hash).replace('/email/themes', '/email/overview')); } catch {} return; }
    FRAME = emFrame(el, ctx, { words: 'Grouping sends by offer and angle', failTitle: 'Themes did not load', what: 'Themes',
      read: fresh => themesRead(ctx, { fresh }), draw: d => draw(ctx, d) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

const winText = w => (w ? w.dates || spanText(w.from, w.to) : '');

function draw(ctx, d) {
  const win = ctx.win, W = winText(win);
  const cover = coverFrom(d.rows, d.today);
  const before = beforeOf(win);
  const prevOk = !!(before && cover && before.from >= cover);
  const now = inside(d.rows, win), was = prevOk ? inside(d.rows, before) : null;
  const st = { by: THEME_BY.some(t => t.id === param('by')) ? param('by') : 'offer', view: param('view') === 'time' ? 'time' : 'table',
    metric: TREND_METRICS.some(m => m.id === param('metric')) ? param('metric') : 'sales', group: param('group'), timing: param('timing') === 'hour' ? 'hour' : 'day' };
  const holder = h('div', { class: 'cx em8' });
  const paint = () => { const back = holdFocus(holder); holder.replaceChildren(...groupCards(d, st, now, was, W, win, before, paint)); back(); };
  paint();
  const timingBox = h('div', { class: 'cx em8' });
  const paintTiming = () => { const back = holdFocus(timingBox); timingBox.replaceChildren(timingCard(d, st, paintTiming)); back(); };
  paintTiming();
  return h('div', { class: 'l7 cx em8' }, ask('Which offers and angles sell?', ['klaviyo']),
    cover && win.from < cover ? note('Klaviyo gives results from ' + md(cover) + ' on, so sends before that are not in these numbers.') : null,
    !prevOk && before ? note('The days before (' + spanText(before.from, before.to) + ') fall outside Klaviyo’s results, so nothing is compared.') : null,
    holder, subjectCard(now, W, d.testIds), timingBox,
    howFold([...HOW.common, ...HOW.themes, d.cal && d.cal.length ? null : 'The calendar had no sale or drop in these months, so every label came from the words.']));
}

function groupCards(d, st, now, was, W, win, before, paint) {
  const t = themeOf(st.by);
  const groups = groupsOf(now, st.by, was);
  const BW = before ? spanText(before.from, before.to) : 'the period before';
  const c = card({ title: 'Sends by ' + t.label.toLowerCase(), win: st.view === 'time' ? 'Last 12 weeks' : W, own: st.view === 'time', answer: st.view === 'time' ? 'Each point is one week of sends. The dates at the top do not change these lines.' : themeSentence(groups, st.by) });
  const by = seg({ label: 'Group by', value: st.by, items: THEME_BY.map(x => ({ id: x.id, label: x.label })), onChange: v => { st.by = v; st.group = null; setParam('by', v === 'offer' ? null : v); setParam('group', null); paint(); } });
  const view = seg({ label: 'Show', value: st.view, items: [{ id: 'table', label: 'Table' }, { id: 'time', label: 'Over time' }], onChange: v => { st.view = v; setParam('view', v === 'time' ? 'time' : null); paint(); } });
  [...by.querySelectorAll('button')].forEach(b => (b.dataset.fk = 'by:' + b.dataset.id));
  [...view.querySelectorAll('button')].forEach(b => (b.dataset.fk = 'view:' + b.dataset.id));
  c.append(h('div', { class: 'cx-tools' }, by, view));
  const out = [c];
  if (st.view === 'time') {
    const m = TREND_METRICS.find(x => x.id === st.metric);
    const pick = select7({ value: st.metric, label: 'Measure', options: TREND_METRICS.map(x => ({ value: x.id, label: 'Measure: ' + x.label })), onChange: v => { st.metric = v; setParam('metric', v === 'sales' ? null : v); paint(); } });
    const T = trendOf(d.rows, st.by, st.metric, d.today);
    const body = h('div', { class: 'em8-body' }, h('div', { class: 'cx-tools', style: 'padding:0' }, pick.el || pick));
    if (!T.lines.length) body.append(note('No send with results in the last 12 weeks.'));
    else {
      body.append(multiLine({ weeks: T.weeks, lines: T.lines, fmt: FMT[m.fmt], axis: m.fmt === 'pct' ? v => Math.round(v * 1000) / 10 + '%' : m.fmt === 'cents' ? v => '$' + (+v).toFixed(2) : v => (v >= 1000 ? '$' + Math.round(v / 100) / 10 + 'K' : '$' + Math.round(v)),
        label: m.label + ' by week for the ' + T.lines.length + ' ' + t.label.toLowerCase() + ' groups that sold the most' }));
      if (T.more) body.append(h('p', { class: 'cx-q', style: 'margin:0' }, 'Showing the ' + T.lines.length + ' groups that sold the most. ' + plural(T.more, 'smaller group') + ' left out. Switch to Table to see every group.'));
    }
    c.append(body);
    return out;
  }
  if (!groups.length) { c.append(note('No campaign went out in ' + W + '. Pick a longer range at the top.')); return out; }
  const id = g => g.key;
  const s = { spr: rankShade(groups, 'spr', { id }), spc: rankShade(groups, 'spc', { id }), sales: rankShade(groups, 'sales', { id }), open: rankShade(groups, 'open', { id }), click: rankShade(groups, 'click', { id }) };
  const cv = (txt, lvl, chip) => h('span', { class: 'em8-cv' }, shade(txt, lvl), chip || null);
  const open = g => { st.group = st.group === g.key ? null : g.key; setParam('group', st.group); paint(); requestAnimationFrame(() => { const x = document.getElementById('em8-group'); if (x && st.group) x.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); };
  c.append(h('div', { class: 'cx-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'less', h('i', { class: 's4' }), 'more'),
    table7({ caption: 'Sends by ' + t.label.toLowerCase() + ', ' + W, rows: groups, onRow: open, cols: [
      { key: 'label', label: t.label, fmt: (v, g) => {
        const n = h('span', { class: 'em8-subj' }, h('b', null, v), h('small', null, plural(g.campaigns, 'campaign') + (g.fromCal ? ', ' + g.fromCal + ' named by the calendar' : '')));
        queueMicrotask(() => { const tr = n.closest('tr'); if (tr) { tr.setAttribute('aria-expanded', String(st.group === g.key)); tr.dataset.fk = 'group:' + g.key; } });
        return n; } },
      { key: 'recipients', label: 'Recipients', num: true, drop: true, fmt: v => count(v) },
      { key: 'open', label: 'Open rate', num: true, drop: true, fmt: (v, g) => (v == null ? h('span', { class: 'cx-q' }, 'Texts only') : cv(pct(v), s.open.get(g.key), g.was ? ptChip(v, g.was.open) : null)) },
      { key: 'click', label: 'Click rate', num: true, drop: true, fmt: (v, g) => cv(pct(v), s.click.get(g.key), g.was ? ptChip(v, g.was.click) : null) },
      { key: 'spr', label: 'Sales per recipient', num: true, keep: true, fmt: (v, g) => cv(cents(v), s.spr.get(g.key), g.was ? pillCell(v, g.was.spr) : null) },
      { key: 'spc', label: 'Sales per campaign', num: true, drop: true, fmt: (v, g) => cv(money(v), s.spc.get(g.key)) },
      { key: 'sales', label: 'Sales', num: true, keep: true, fmt: (v, g) => cv(money(v), s.sales.get(g.key), g.was ? pillCell(v, g.was.sales) : null) },
    ] }),
    was ? h('p', { class: 'cx-sub' }, 'Changes compare each group with ' + BW + '. Rates move in points.') : null);
  const g = st.group && groups.find(x => x.key === st.group);
  if (g) {
    const list = card({ title: 'Campaigns: ' + g.label, win: W, answer: plural(g.campaigns, 'campaign') + ' sent to ' + count(g.recipients) + ' people made ' + money(g.sales) + ', ' + cents(g.spr) + ' per recipient.' });
    list.id = 'em8-group';
    list.append(sendTable(g.rows, 'Campaigns: ' + g.label));
    out.push(list);
  }
  return out;
}

/** A table of sends with their labels, shaded by rank. */
function sendTable(rows, caption) {
  const s = { spr: rankShade(rows.map(r => ({ ...r, spr: r.recipients && r.sales != null ? r.sales / r.recipients : null })), 'spr', { id: r => r.id }), sales: rankShade(rows, 'sales', { id: r => r.id }) };
  return table7({ caption, rows: rows.map(r => ({ ...r, spr: r.recipients && r.sales != null ? r.sales / r.recipients : null })), sortKey: 'sent', cols: [
    { key: 'name', label: 'Campaign', fmt: (v, r) => h('span', { class: 'em8-subj' }, h('b', null, r.subject || v), h('small', null, (r.channel === 'sms' ? 'Text, ' : '') + (r.subject && r.subject !== v ? v + ', ' : '') + md(r.sent)), tags(r)), title: r => r.subject || r.name },
    { key: 'recipients', label: 'Recipients', num: true, drop: true, fmt: v => count(v) },
    { key: 'open_rate', label: 'Open rate', num: true, drop: true, fmt: (v, r) => (r.channel === 'sms' ? h('span', { class: 'cx-q' }, 'Text') : pct(v)) },
    { key: 'click_rate', label: 'Click rate', num: true, drop: true, fmt: v => pct(v) },
    { key: 'spr', label: 'Sales per recipient', num: true, keep: true, fmt: (v, r) => (r.notRead ? h('span', { class: 'cx-q' }, 'Not read') : shade(cents(v), s.spr.get(r.id))) },
    { key: 'sales', label: 'Sales', num: true, keep: true, fmt: (v, r) => (r.notRead ? h('span', { class: 'cx-q' }, 'Not read') : shade(money(v), s.sales.get(r.id))) },
    { key: 'sent', label: 'Sent', num: true, drop: true, fmt: v => md(v) },
  ] });
}
const tags = r => h('span', { class: 'em8-tags' }, h('span', { class: 'em8-tag' }, r.offer.label + (r.offerFrom === 'calendar' ? ' (calendar)' : '')), h('span', { class: 'em8-tag' }, r.angle.label));

function subjectCard(now, W, testIds) {
  const rows = subjectRows(now, 10, testIds);
  const c = card({ title: 'Subject lines', win: W, answer: rows.length ? '"' + rows[0].subject + '" was opened most: ' + pct(rows[0].open) + ' of ' + count(rows[0].recipients) + ' people.' : null });
  if (!rows.length) { c.append(note('No email in ' + W + ' went to ' + count(SUBJECT_MIN) + ' or more people with an open rate from Klaviyo.')); return c; }
  const s = { open: rankShade(rows, 'open'), click: rankShade(rows, 'click'), sales: rankShade(rows, 'sales') };
  c.append(table7({ caption: 'Subject lines by open rate, ' + W, rows, sortKey: 'open', cols: [
    { key: 'subject', label: 'Subject and preview', fmt: (v, r) => h('span', { class: 'em8-subj' }, h('b', null, v), r.preview ? h('small', null, r.preview) : null), title: r => r.subject },
    { key: 'recipients', label: 'Recipients', num: true, drop: true, fmt: v => count(v) },
    { key: 'open', label: 'Open rate', num: true, keep: true, fmt: (v, r) => shade(pct(v), s.open.get(r.key)) },
    { key: 'click', label: 'Click rate', num: true, drop: true, fmt: (v, r) => shade(pct(v), s.click.get(r.key)) },
    { key: 'sales', label: 'Sales', num: true, keep: true, fmt: (v, r) => shade(money(v), s.sales.get(r.key)) },
    { key: 'sent', label: 'Sent', num: true, drop: true, fmt: v => md(v) },
  ] }));
  return c;
}

function timingCard(d, st, paint) {
  const from = addDays(d.today, -90);
  const rows = d.rows.filter(r => r.sent >= from);
  const T = timingOf(rows, st.timing);
  const best = T.rows.filter(r => r.enough && r.spr != null).sort((a, b) => b.spr - a.spr)[0];
  const c = card({ title: 'When sends do best', win: 'Last 90 days', own: true, answer: best ? best.label + ' sends earned the most per recipient: ' + cents(best.spr) + ', against ' + cents(T.avg.spr) + ' for the average send.' : null });
  const pick = seg({ label: 'Group sends by', value: st.timing, items: TIMING_BY.map(x => ({ id: x.id, label: x.label })), onChange: v => { st.timing = v; setParam('timing', v === 'hour' ? 'hour' : null); paint(); } });
  [...pick.querySelectorAll('button')].forEach(b => (b.dataset.fk = 'timing:' + b.dataset.id));
  c.append(h('div', { class: 'cx-tools' }, pick));
  if (!T.rows.length) { c.append(note('No send with results in the last 90 days.')); return c; }
  if (st.timing === 'hour' && T.local) c.append(note(plural(T.local, 'send') + ' went out in each person\u2019s own time zone or at Klaviyo\u2019s smart send time, so ' + (T.local === 1 ? 'it has' : 'they have') + ' no one hour and ' + (T.local === 1 ? 'is' : 'are') + ' left out here.'));
  if (!T.rows.some(r => r.enough)) c.append(note('No ' + (st.timing === 'hour' ? 'hour' : 'day') + ' has ' + TIMING_MIN + ' sends yet, so nothing is compared with the average.'));
  if (st.timing === 'hour' && T.rows.length === 1) c.append(note('Every send in the last 90 days went out at ' + T.rows[0].label + ', so there is no other hour to compare with.'));
  const vsAvg = (v, avg, rate, r) => (!r.enough ? h('span', { class: 'cx-q' }, 'Under ' + TIMING_MIN + ' sends') : rate ? ptChip(v, avg) : pillCell(v, avg));
  const cv = (txt, chip) => h('span', { class: 'em8-cv' }, h('span', null, txt), chip);
  const avgRow = { key: 'avg', label: 'Average send', ...T.avg, avg: true };
  c.append(table7({ caption: 'Sends by ' + (st.timing === 'hour' ? 'hour of day' : 'day of week') + ', last 90 days, against the average send', rows: T.rows, total: avgRow, sortKey: null, cols: [
    { key: 'label', label: st.timing === 'hour' ? 'Hour, store time' : 'Day', sort: false },
    { key: 'campaigns', label: 'Sends', num: true, sort: false, keep: true, fmt: v => count(v) },
    { key: 'recipients', label: 'Recipients', num: true, drop: true, sort: false, fmt: v => count(v) },
    { key: 'open', label: 'Open rate', num: true, sort: false, drop: true, fmt: (v, r) => (r.avg ? pct(v) : cv(pct(v), vsAvg(v, T.avg.open, true, r))) },
    { key: 'click', label: 'Click rate', num: true, sort: false, drop: true, fmt: (v, r) => (r.avg ? pct(v) : cv(pct(v), vsAvg(v, T.avg.click, true, r))) },
    { key: 'order', label: 'Order rate', num: true, sort: false, drop: true, fmt: (v, r) => (r.avg ? pct(v) : cv(pct(v), vsAvg(v, T.avg.order, true, r))) },
    { key: 'spr', label: 'Sales per recipient', num: true, sort: false, keep: true, fmt: (v, r) => (r.avg ? cents(v) : cv(cents(v), vsAvg(v, T.avg.spr, false, r))) },
  ] }), h('p', { class: 'cx-sub' }, 'Each pill compares that ' + (st.timing === 'hour' ? 'hour' : 'day') + ' with the average send, once it has ' + TIMING_MIN + ' sends. Rates move in points.'));
  return c;
}
