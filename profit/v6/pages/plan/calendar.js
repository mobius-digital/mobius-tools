/* Plan > Calendar: what is on, what is next, and how past sales did. Its own month stepper and address state
   (?m=YYYY-MM&view=month|list&layers=sales,launches,sends,changes).
   Order (plan 3.4): Live now and the next 7 days (same-size cards: kind, dates, status in words), the month with
   layer chips (Sales and offers, Launches, Sends with planned ones outlined, Ad changes counted per day, the day's
   store sales at the foot of a closed day), a day opens a sheet with that day's store sales, ad spend, Store MER,
   events, sends and changes; Sales and offers with results for up to 6 past events; work due ("4 of 6 ready", team
   only); "Add or move a date" opens the current app calendar (team only). A client and See as client get each
   event's title, kind, dates and status only (model.js whitelist); the change count is the client-safe read.
   Numbers from metrics.js (store Metrics, eventResults). Read only. */

import { h, put, swap, ic, iconButton, button, segmented, sheet, empty, errorState, statusDot } from '../../kit.js';
import { block, clientView } from '../../kit/blocks.js';
import { dataTable } from '../../kit/table.js';
import { numText } from '../../kit/number.js';
import { isSample } from '../../data.js';
import { NONE } from '../../fmt.js';
import { localDate, addDays } from '../../window.js';
import { refresh } from '../../router.js';
import { loadCalendar, dayNumbers } from './reads.js';
import { monthName, monthFrom, monthDates, shiftMonth, span, dayName, LAYERS, layerOf, layersFrom, viewFrom, eventsByDay, liveAndNext, filterLayers,
  workDue, STATUS, statusWord, endOf, changesHref, editCalendarHref, isClientView } from './model.js';
import { style, hashQuery, setParams, watchMonth, stopWatch } from './style.js';

const money = (v, cur) => (v == null ? NONE : numText(v, 'money', { cur }));
const fig = (m, cur) => (m && m.value != null && m.state !== 'error' ? numText(m.value, m.format, { cur }) : (m && m.state === 'not_connected' ? 'Not connected' : NONE));
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const away = (today, d) => { const n = Math.round((Date.parse(d + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 864e5); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? `in ${n} days` : n === -1 ? 'yesterday' : `${-n} days ago`; };

function stepper(month, today) {
  const cur = today.slice(0, 7), lo = shiftMonth(cur, -2), hi = shiftMonth(cur, 4);
  const go = m => { setParams({ m: m === cur ? null : m }); refresh(); };
  return h('span', { class: 'pl-step', role: 'group', 'aria-label': 'Month' },
    iconButton('chevron-left', { label: 'Month before', size: 'sm', disabled: month <= lo, onClick: () => go(shiftMonth(month, -1)) }),
    h('b', null, monthName(month) + ' ' + month.slice(0, 4)),
    iconButton('chevron-right', { label: 'Month after', size: 'sm', disabled: month >= hi, onClick: () => go(shiftMonth(month, 1)) }),
    month !== cur ? button('Today', { size: 'sm', kind: 'ghost', onClick: () => go(cur) }) : null);
}

let OPEN_SHEET = null;   // the day sheet, closed when the route changes
function openDay(d, date, client) {
  const cur = d.brand.currency || 'USD';
  const evs = d.cal.items.filter(e => e.start <= date && endOf(e) >= date);
  const sends = d.cal.sends.filter(s => s.date === date);
  const nCh = d.changesByDay[date] || 0;
  const figs = h('div', { class: 'pl-dfig' }, ['Store sales', 'Ad spend', 'Store MER'].map(l => h('div', null, h('small', null, l), h('b', null, date > d.today ? 'Not yet' : 'Reading'))));
  const body = h('div', { class: 'pl-sheet' },
    h('section', null, h('h3', null, date === d.today ? 'Today so far' : date > d.today ? 'Not over yet' : 'The day'), figs),
    h('section', null, h('h3', null, 'On the calendar'), evs.length ? h('ul', null, evs.map(e => h('li', null, h('b', null, e.name), h('small', null, [e.kind_label, span(e.start, e.end), statusWord(e.status)].filter(Boolean).join(' · ')),
      client ? null : (w => (w ? h('small', null, w.text) : null))(workDue(e))))) : h('p', { class: 'pl-fn' }, 'No sale, launch or ad push on this day.')),
    h('section', null, h('h3', null, 'Sends'), sends.length ? h('ul', null, sends.map(s => h('li', null, h('b', null, s.name), h('small', null, (s.channel === 'sms' ? 'Text' : 'Email') + (s.planned ? ', planned' : ''))))) : h('p', { class: 'pl-fn' }, 'No email or text on this day.')),
    h('section', null, h('h3', null, 'Ad changes'), h('p', { class: 'pl-fn' }, nCh ? `${nCh} ${nCh === 1 ? 'change' : 'changes'} ${client ? 'we told you about' : 'in the change log'} on this day. ` : 'No ad changes on this day. '),
      h('a', { href: changesHref(d.brand) }, 'Open Changes', ic('chevron-right'))));
  OPEN_SHEET = sheet({ title: dayName(date) + ', ' + date.slice(0, 4), sub: d.brand.name, body });
  /* a closed day already on screen: its store sales are the cell's own figure (one source, the month read) */
  const onScreen = date < d.today && d.salesByDay.has(date) ? d.salesByDay.get(date) : null;
  if (date <= d.today) dayNumbers(d.brand, date, { onScreen }).then(n => swap(figs, ...[['Store sales', n.sales], ['Ad spend', n.spend], ['Store MER', n.mer]].map(([l, m]) => h('div', null, h('small', null, l), h('b', null, fig(m, cur))))))
    .catch(() => swap(figs, h('p', { class: 'pl-fn' }, 'The day did not load.')));
}

function liveStrip(d, client) {
  const L = liveAndNext(d.cal.items, { tz: d.brand.tz });
  const cards = L.rows.map(e => {
    const w = client ? null : workDue(e);
    return h('button', { type: 'button', class: 'pl-lc', onClick: () => openDay(d, e.start < L.today ? L.today : e.start, client) },
      h('small', null, (e.live ? 'Live now · ' : 'Starts ' + away(L.today, e.start) + ' · ') + (e.kind_label || 'Date')),
      h('b', null, e.name), h('span', { class: 'w' }, span(e.start, e.end)),
      statusDot((STATUS[e.status] || {}).tone || 'quiet', statusWord(e.status)), w ? h('span', { class: 'w' }, w.text) : null);
  });
  return block({ title: 'Live now and next 7 days', range: `${dayName(L.today)} to ${dayName(L.last)}, ${d.brand.name} time`, source: 'Calendar', brand: d.brand.name },
    cards.length ? h('div', { class: 'pl-live' }, cards) : h('p', { class: 'pl-fn' }, 'Nothing is live or starting in the next 7 days.'));
}

/* a phone opens on the List (seven 46px columns cannot hold an event name, audit DESIGN-10); Month stays one tap away
   and a picked view is kept in the address */
const phone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches;
const startView = q => (/(^|&)view=/.test(String(q || '')) ? viewFrom(q) : phone() ? 'list' : 'month');

function monthBlock(d, client, view, layers) {
  const box = h('div');
  const dates = monthDates(d.month);
  const draw = () => {
    const evs = filterLayers(d.cal.items, layers);
    const byDay = eventsByDay(evs, dates);
    const sends = layers.has('sends') ? d.cal.sends : [];
    if (view === 'list') {
      const rows = d.cal.items.filter(e => e.start <= dates[dates.length - 1] && endOf(e) >= dates[0] && layers.has(layerOf(e)))
        .map(e => ({ id: e.key, name: e.name, kind: e.kind_label, dates: span(e.start, e.end), status: statusWord(e.status), ready: client ? null : (workDue(e) || {}).text || '', start: e.start, e }));
      const cols = [{ id: 'name', label: 'Date', format: 'text' }, { id: 'kind', label: 'Kind', format: 'text' }, { id: 'dates', label: 'Dates', format: 'text' }, { id: 'status', label: 'Status', format: 'text' }];
      if (!client) cols.push({ id: 'ready', label: 'Getting ready', format: 'text' });
      return swap(box, rows.length ? dataTable({ id: 'plan.calendar.list', label: 'Dates this month', columns: cols, rows, views: false, chooser: false, onRow: r => openDay(d, r.e.start < dates[0] ? dates[0] : r.e.start, client) }).el
        : h('p', { class: 'pl-fn' }, 'Nothing on these layers this month.'));
    }
    const lead = (new Date(dates[0] + 'T12:00:00Z').getUTCDay() + 6) % 7;
    const cells = [...WD.map(w => h('div', { class: 'hd', role: 'columnheader' }, w)), ...Array.from({ length: lead }, () => h('div', { class: 'pl-cd nil', 'aria-hidden': 'true' }))];
    for (const date of dates) {
      const list = byDay.get(date) || [], sd = sends.filter(s => s.date === date), ch = layers.has('changes') ? d.changesByDay[date] || 0 : 0;
      const sale = date < d.today ? d.salesByDay.get(date) : null;
      const label = `${dayName(date)}: ${[list.map(e => e.name).join(', '), sd.length ? sd.length + ' sends' : '', ch ? ch + ' ad changes' : '', sale != null ? 'store sales ' + money(sale, d.brand.currency) : ''].filter(Boolean).join('; ') || 'nothing on'}`;
      cells.push(h('button', { type: 'button', class: 'pl-cd' + (date === d.today ? ' today' : ''), 'aria-label': label, onClick: () => openDay(d, date, client) },
        h('span', { class: 'n' }, String(+date.slice(8, 10))),
        list.slice(0, 3).map(e => h('span', { class: 'pl-ev ' + layerOf(e), title: e.name + ', ' + statusWord(e.status) }, e.name)),
        list.length > 3 ? h('span', { class: 'pl-ev chg' }, '+' + (list.length - 3) + ' more') : null,
        sd.slice(0, 2).map(s => h('span', { class: 'pl-ev send' + (s.planned ? ' planned' : ''), title: s.name + (s.planned ? ' (planned)' : '') }, (s.channel === 'sms' ? 'Text: ' : 'Email: ') + s.name)),
        sd.length > 2 ? h('span', { class: 'pl-ev chg' }, '+' + (sd.length - 2) + ' sends') : null,
        ch ? h('span', { class: 'pl-ev chg' }, ch + (ch === 1 ? ' ad change' : ' ad changes')) : null,
        sale != null ? h('span', { class: 'ft' }, money(sale, d.brand.currency)) : null));
    }
    swap(box, h('div', { class: 'pl-cal', role: 'grid', 'aria-label': monthName(d.month) + ' calendar' }, cells));
  };
  const chips = h('div', { class: 'pl-chips', role: 'group', 'aria-label': 'Layers' }, LAYERS.map(l => {
    const b = h('button', { type: 'button', class: 'pl-chip', 'aria-pressed': String(layers.has(l.id)), dataset: { layer: l.id } },
      h('i', { class: l.id === 'launches' ? 'launch' : l.id === 'sends' ? 'send' : l.id === 'changes' ? 'chg' : '' }), l.label);
    b.addEventListener('click', () => {
      if (layers.has(l.id)) layers.delete(l.id); else layers.add(l.id);
      b.setAttribute('aria-pressed', String(layers.has(l.id)));
      setParams({ layers: layers.size === LAYERS.length ? null : [...layers].join(',') || 'none' });
      draw();
    });
    return b;
  }));
  const views = segmented([{ id: 'month', label: 'Month' }, { id: 'list', label: 'List' }], view, id => { view = id; setParams({ view: id === 'month' && !phone() ? null : id }); draw(); }, { label: 'View', size: 'sm' });
  draw();
  const salesNote = d.sales ? 'Store sales at the foot of each closed day' : 'No closed days yet this month';
  return block({ title: monthName(d.month), range: `${monthName(d.month)} ${d.month.slice(0, 4)} · ${salesNote}`, source: 'Calendar, change log, store sales', brand: d.brand.name },
    h('div', { class: 'pl-tools' }, chips, h('span', { class: 'sp' }), views), box);
}

function offersBlock(d) {
  const cur = d.brand.currency || 'USD';
  if (!d.offers.length) return block({ title: 'Sales and offers', range: 'The last 6 that ended', brand: d.brand.name }, h('p', { class: 'pl-fn' }, 'No sale or offer has ended yet in the dates read.'));
  const rows = d.offers.map(({ event: e, result: r }) => ({ id: e.key, name: e.name, dates: span(e.start, e.end), sales: r && r.sales ? r.sales.value : null, spend: r && r.spend ? r.spend.value : null, mer: r && r.mer ? r.mer.value : null, e }));
  const t = dataTable({ id: 'plan.calendar.offers', label: 'Sales and offers', columns: [
    { id: 'name', label: 'Sale or offer', format: 'text' }, { id: 'dates', label: 'Dates', format: 'text' },
    { id: 'sales', label: 'Store sales', format: 'money' }, { id: 'spend', label: 'Ad spend', format: 'money' }, { id: 'mer', label: 'Store MER', format: 'ratio' }],
    rows, views: false, chooser: false, currency: cur });
  const src = d.offers.find(o => o.result && o.result.source);
  return block({ title: 'Sales and offers', range: 'The last ' + rows.length + ' that ended · store numbers over each one\'s dates', source: src ? src.result.source.name : 'Store', brand: d.brand.name, flush: true }, t.el);
}

function render(el, ctx, d) {
  style();
  if (!ctx.brand) return put(el, empty({ title: 'Pick a brand', text: 'The calendar shows one brand at a time. Choose one from the switcher at the top.' }));
  const client = isClientView({ session: ctx.session, query: hashQuery(), sample: isSample() }) || clientView();
  ctx.setHead({ title: 'Calendar', ownPeriod: { label: monthName(d.month), reason: 'The calendar goes by month' } });
  if (d.error && !d.cal.items.length) return put(el, errorState({ title: 'The calendar did not answer', text: d.error, onRetry: () => refresh() }));
  const q = hashQuery();
  const head = h('div', { class: 'pl-tools' }, stepper(d.month, d.today), h('span', { class: 'sp' }),
    client ? null : button('Add or move a date', { href: editCalendarHref(d.brand), icon: 'calendar', kind: 'secondary', size: 'sm' }));
  put(el, h('div', { class: 'pl' }, head, liveStrip(d, client), monthBlock(d, client, startView(q), layersFrom(q)), offersBlock(d),
    d.fullError && !client ? h('p', { class: 'pl-fn' }, 'The getting-ready steps and the sends did not load: ' + d.fullError + '. The dates are shown.') : null));
}

export default {
  title: 'Calendar',
  controls: [],
  async load(ctx) {
    if (!ctx.brand) return null;
    const today = localDate(ctx.brand.tz);
    const client = isClientView({ session: ctx.session, query: hashQuery(), sample: isSample() }) || clientView();
    return loadCalendar(ctx.brand, monthFrom(hashQuery(), today, { back: 2, ahead: 4 }), { client });
  },
  cleanup() { stopWatch(); if (OPEN_SHEET) { try { OPEN_SHEET.close(true); } catch {} OPEN_SHEET = null; } },
  render(el, ctx, d) {
    if (d && ctx.brand) watchMonth(d.month, q => monthFrom(q, localDate(ctx.brand.tz), { back: 2, ahead: 4 }), () => refresh());
    try { render(el, ctx, d); } catch (e) { console.error(e); swap(el, errorState({ title: 'Could not draw the calendar', text: (e && e.message) || '' })); }
  },
};
