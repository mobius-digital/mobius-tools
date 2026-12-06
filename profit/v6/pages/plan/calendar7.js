/* Plan > Calendar on the v7 design system (DESIGN.md 5i): the content calendar. Drawn by calendar.js render() when
   the new look is on. Cole's Dec 1 walk: "should be a real content calendar (emails, launches, content, ads)".
   The one question: what goes out, and when? The one job: put a date on it, or move it, right on the month.

   Top to bottom:
     month     the work itself, opened first: one month, every day a cell, five layers that switch on and off (Sales and
               offers, Launches, Emails and texts, Social posts, Ads going live). Planned things are outlined, done ones
               filled. The team adds a date from a day's +, drags a typed date to another day (its end moves with it),
               opens one to edit it or take it off; every write has Undo. On a phone the month is a day-by-day list.
     next      Coming up: what goes out in the next 14 days, today first.
     past      How the last sales did: store sales and Store MER over each one's dates.
   A client and See as client get titles, kinds, dates and status only (model.js whitelist) and no edits.
   Reads: reads.js loadCalendar (the calendar answer, Klaviyo sends, planned sends, Social posts, Production's
   go-live dates, store sales by closed day). Writes: write.js cal.save, cal.move, cal.cancel, cal.restore. */

import { h, ic } from '../../kit/v7-dom.js';
import { APP_NAME } from '../../config.js';
import { card, chip, seg, btn, field, sheet7, toast7, table7, stateBox, stateChip } from '../../kit/v7.js';
import { write } from '../../write.js';
import { refresh } from '../../router.js';
import { okN, money, ratio, short } from '../store/v7parts.js';
import { monthName, monthDates, shiftMonth, dayName, span, CONTENT_LAYERS, contentLayersFrom, contentItems, itemsOn, comingUp, eventBody, movedBy, KIND_LABEL, statusWord, workDue, endOf } from './model.js';
import { dayNumbers } from './reads.js';
import { setParams } from './style.js';
import { addPlan7Css, planAsk } from './style7.js';

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dow = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];
/* a missing offer is a warning (an alert mark and the word), not a goal arrow; every other status is a quiet chip */
const statusChip = it => (it.tone === 'bad' ? h('span', { class: 'l7-state bad' }, ic('alert'), it.status) : stateChip(null, it.status));
const cvar = layer => `--c: var(--ly-${layer})`;
const errText = e => (e && e.message) || 'the server did not answer';

/* ---------- the month stepper ---------- */
function stepper(month, today) {
  const cur = today.slice(0, 7), lo = shiftMonth(cur, -2), hi = shiftMonth(cur, 4);
  const go = m => { setParams({ m: m === cur ? null : m }); refresh(); };
  return h('span', { class: 'pl7-step', role: 'group', 'aria-label': 'Month' },
    btn('', { icon: 'chevron-left', aria: 'Month before', disabled: month <= lo, onClick: () => go(shiftMonth(month, -1)) }),
    h('b', null, monthName(month) + ' ' + month.slice(0, 4)),
    btn('', { icon: 'chevron-right', aria: 'Month after', disabled: month >= hi, onClick: () => go(shiftMonth(month, 1)) }),
    month !== cur ? btn('Today', { kind: 'quiet', onClick: () => go(cur) }) : null);
}

/* ---------- one item, as a pill on the month or a row in a list ---------- */
function pill(it, { onOpen, drag }) {
  const b = h('button', { type: 'button', class: 'pl7-it' + (it.planned ? ' planned' : ''), style: cvar(it.layer), title: it.title + ' · ' + it.status,
    'aria-label': [it.title, it.sub, it.status].filter(Boolean).join(', '), draggable: drag ? 'true' : null }, h('span', null, it.title));
  b.addEventListener('click', e => { e.stopPropagation(); onOpen(it); });
  if (drag) {
    b.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', it.key); e.dataTransfer.effectAllowed = 'move'; b.classList.add('dragging'); });
    b.addEventListener('dragend', () => b.classList.remove('dragging'));
  }
  return b;
}

/** renderCalendarV7(el, d, { client }) */
export function renderCalendarV7(el, d, { client = false, query = '' } = {}) {
  addPlan7Css();
  const page = h('div', { class: 'l7 pl7' });
  const layers = contentLayersFrom(query);
  let items = contentItems(d.cal, { social: d.social, cards: d.cards, client });
  const dates = monthDates(d.month);

  /* ---------- writes (the team): optimistic on the page, Undo in the toast ---------- */
  const evOf = key => d.cal.items.find(e => e.key === key);
  const redrawAll = () => { items = contentItems(d.cal, { social: d.social, cards: d.cards, client }); drawMonth(); drawNext(); };
  async function moveTo(key, day) {
    const e = evOf(key);
    if (!e || e.start === day) return;
    const before = { start: e.start, end: e.end }, M = movedBy(e, day);
    Object.assign(e, { start: M.start, end: M.end }); redrawAll();
    try {
      await write('cal.move', { id: e.id, start: M.start });
      toast7({ text: `${e.name} moved to ${dayName(M.start)}.`, undo: async () => {
        try { await write('cal.move', { id: e.id, start: before.start }); Object.assign(e, before); redrawAll(); } catch (er) { toast7({ text: 'Undo did not go through: ' + errText(er) }); }
      } });
    } catch (er) { Object.assign(e, before); redrawAll(); toast7({ text: 'Not moved: ' + errText(er) }); }
  }
  function editSheet(e, startDay) {
    const isNew = !e;
    const f = { name: e ? e.name : '', kind: e ? e.kind : 'sale', start: e ? e.start : startDay, end: e ? e.end || '' : '', status: e ? e.status : 'pen', offer: e ? e.offer || '' : '' };
    const name = field({ label: 'Name', value: f.name, required: true, placeholder: 'Winter sale', onInput: v => { f.name = v; } });
    const kind = field({ label: 'What it is', type: 'select', value: f.kind, options: Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label })), onInput: v => { f.kind = v; } });
    const start = field({ label: 'Goes live', type: 'date', value: f.start, today: d.today, first: shiftMonth(d.today.slice(0, 7), -2) + '-01', onInput: v => { f.start = v; } });
    const end = field({ label: 'Ends', type: 'date', value: f.end, hint: 'Leave empty for one day', today: d.today, first: shiftMonth(d.today.slice(0, 7), -2) + '-01', onInput: v => { f.end = v; } });
    const status = field({ label: 'Status', type: 'select', value: f.status, options: [{ value: 'pen', label: 'Penciled in' }, { value: 'conf', label: 'Confirmed' }], onInput: v => { f.status = v; } });
    const offer = field({ label: 'What customers get', value: f.offer, placeholder: '25% off putters', onInput: v => { f.offer = v; } });
    const note = h('p', { class: 'pl7-note', role: 'status' });
    const save = btn(isNew ? 'Add to the calendar' : 'Save', { kind: 'primary', onClick: async () => {
      if (!name.check()) return;
      if (f.end && f.end < f.start) { note.textContent = 'It cannot end before it goes live.'; return; }
      save.disabled = true;
      const body = eventBody(d.brand.id, f, e);
      try {
        const r = await write('cal.save', body);
        const id = (r && r.id) || (e && e.id) || 'new' + Date.now();
        if (isNew) d.cal.items.push({ id, src: 'cal', act: d.brand.id, name: body.name, kind: body.kind, kind_label: KIND_LABEL[body.kind], start: body.start, end: body.end, status: body.status, offer: body.offer, editable: true, steps: [], key: 'n' + id });
        else Object.assign(e, { name: body.name, kind: body.kind, kind_label: KIND_LABEL[body.kind], start: body.start, end: body.end, status: body.status, offer: body.offer });
        S.close(); redrawAll();
        const added = isNew ? d.cal.items[d.cal.items.length - 1] : null;
        toast7({ text: isNew ? `${body.name} is on ${dayName(body.start)}.` : `${body.name} saved.`, undo: added && r && r.id ? async () => {
          try { await write('cal.cancel', { id: added.id }); d.cal.items = d.cal.items.filter(x => x !== added); redrawAll(); } catch (er) { toast7({ text: 'Undo did not go through: ' + errText(er) }); }
        } : null });
      } catch (er) { save.disabled = false; note.textContent = 'Not saved: ' + errText(er) + '.'; }
    } });
    const off = !isNew ? btn('Take it off the calendar', { kind: 'quiet', onClick: async () => {
      off.disabled = true;
      try {
        await write('cal.cancel', { id: e.id });
        d.cal.items = d.cal.items.filter(x => x !== e); S.close(); redrawAll();
        toast7({ text: `${e.name} is off the calendar.`, undo: async () => {
          try { await write('cal.restore', { id: e.id }); d.cal.items.push(e); redrawAll(); } catch (er) { toast7({ text: 'Undo did not go through: ' + errText(er) }); }
        } });
      } catch (er) { off.disabled = false; note.textContent = 'Not taken off: ' + errText(er) + '.'; }
    } }) : null;
    const body = h('div', { class: 'pl7-sh' }, name.el, kind.el, h('div', { class: 'pl7-two' }, start.el, end.el), status.el, offer.el,
      h('div', { class: 'pl7-act' }, save, off), note);
    const S = sheet7({ title: isNew ? 'Add a date' : 'Edit ' + e.name, body });
    setTimeout(() => name.input.focus(), 60);
  }

  /* ---------- the details of one item, or of one day ---------- */
  function openItem(it) {
    if (it.editable) return editSheet(it.ref);
    const rows = [['What', it.sub], ['When', span(it.date, it.end)], ['Status', it.status]];
    const e = it.ref;
    if (!client && e && e.offer) rows.push(['What customers get', e.offer]);
    const w = !client && e && e.steps ? workDue(e) : null;
    if (w) rows.push(['Getting ready', w.text]);
    if (!client && it.layer === 'social' && e && e.caption) rows.push(['Caption', e.caption]);
    const where = it.layer === 'sales' && e && e.src === 'season' ? 'Edited on the Black Friday plan.' : it.layer === 'launches' && e && e.src === 'drop' ? 'Comes from Products > Drops.'
      : it.layer === 'sends' ? 'From Klaviyo.' : it.layer === 'social' ? 'From ' + APP_NAME + ' Social.' : it.layer === 'ads' ? 'From the Production board.' : null;
    sheet7({ title: it.title, body: h('div', { class: 'pl7-sh' }, h('ul', { class: 'pl7-fixed' }, rows.map(([k, v]) => h('li', null, h('span', null, k), h('span', null, v || '')))),
      where && !client ? h('p', { class: 'pl7-note' }, where) : null) });
  }
  function openDay(day) {
    const list = itemsOn(items.filter(i => layers.has(i.layer)), day);
    const figs = h('div', { class: 'pl7-figs' }, ['Store sales', 'Ad spend', 'Store MER'].map(l => h('div', null, h('small', null, l), h('b', null, day > d.today ? 'Not yet' : 'Reading'))));
    const body = h('div', { class: 'pl7-sh' },
      day <= d.today ? h('section', null, h('h3', null, day === d.today ? 'Today so far' : 'The day'), figs) : null,
      h('section', null, h('h3', null, 'Going out'), list.length ? h('ul', { class: 'pl7-up' }, list.map(it => h('li', null, h('button', { type: 'button', style: cvar(it.layer), onclick: () => openItem(it) },
        h('span', { class: 'd' }, CONTENT_LAYERS.find(l => l.id === it.layer).label.split(' ')[0]), h('span', { class: 't' }, h('b', null, it.title), h('small', null, it.sub)), statusChip(it)))))
        : h('p', { class: 'pl7-note' }, 'Nothing on this day.')),
      client ? null : h('div', { class: 'pl7-act' }, btn('Add a date on ' + dayName(day), { kind: 'primary', icon: 'plus', onClick: () => editSheet(null, day) })));
    sheet7({ title: dow(day) + ', ' + dayName(day), body });
    if (day <= d.today) {
      const onScreen = day < d.today && d.salesByDay.has(day) ? d.salesByDay.get(day) : null;
      dayNumbers(d.brand, day, { onScreen }).then(n => figs.replaceChildren(...[['Store sales', n.sales, money], ['Ad spend', n.spend, money], ['Store MER', n.mer, ratio]].map(([l, m, f]) => h('div', null, h('small', null, l), h('b', null, m && okN(m.value) ? f(m.value) : 'No data')))))
        .catch(() => figs.replaceChildren(h('p', { class: 'pl7-note' }, 'The day did not load.')));
    }
  }

  /* ---------- the month ---------- */
  const monthBox = h('div');
  const counts = () => Object.fromEntries(CONTENT_LAYERS.map(l => [l.id, items.filter(i => i.layer === l.id && i.date <= dates[dates.length - 1] && (i.end || i.date) >= dates[0]).length]));
  const chipsBox = h('div', { class: 'pl7-chips', role: 'group', 'aria-label': 'Show on the calendar' });
  const drawChips = () => { const n = counts(); chipsBox.replaceChildren(...CONTENT_LAYERS.map(l => {
    const c = chip(l.label, { on: layers.has(l.id), count: n[l.id], onClick: () => {
      if (layers.has(l.id)) layers.delete(l.id); else layers.add(l.id);
      setParams({ show: layers.size === CONTENT_LAYERS.length ? null : [...layers].join(',') || 'none' });
      drawMonth(); drawNext();
    } });
    c.prepend(h('i', { class: 'dot', style: 'background: var(--ly-' + l.id + ')', 'aria-hidden': 'true' }));
    return c;
  })); };
  function drawMonth() {
    drawChips();
    const shown = items.filter(i => layers.has(i.layer));
    const lead = (new Date(dates[0] + 'T12:00:00Z').getUTCDay() + 6) % 7;
    const cells = [...WD.map(w => h('div', { class: 'hd', role: 'columnheader' }, w)), ...Array.from({ length: lead }, () => h('div', { class: 'pl7-day nil', 'aria-hidden': 'true' }))];
    for (const day of dates) {
      const list = itemsOn(shown, day);
      const sale = day < d.today ? d.salesByDay.get(day) : null;
      const cell = h('div', { class: 'pl7-day' + (day === d.today ? ' today' : '') + (day < d.today ? ' past' : ''), role: 'gridcell', 'aria-label': dayName(day) + ': ' + (list.length ? list.length + ' going out' : 'nothing on') },
        h('div', { class: 'pl7-dh' }, h('button', { type: 'button', class: 'pl7-more', 'aria-label': 'Open ' + dayName(day), onclick: () => openDay(day) }, h('span', { class: 'pl7-n' }, String(+day.slice(8, 10))), day === d.today ? h('span', { class: 'pl7-tdy' }, 'Today') : null),
          client ? null : h('button', { type: 'button', class: 'pl7-add', 'aria-label': 'Add a date on ' + dayName(day), onclick: () => editSheet(null, day) }, ic('plus'))),
        list.slice(0, 3).map(it => pill(it, { onOpen: openItem, drag: it.editable && it.date === day })),
        list.length > 3 ? h('button', { type: 'button', class: 'pl7-more', onclick: () => openDay(day) }, '+' + (list.length - 3) + ' more') : null,
        okN(sale) ? h('span', { class: 'pl7-sale' }, short(sale) + ' sold') : null);
      if (!client) {
        cell.addEventListener('dragover', e => { e.preventDefault(); cell.classList.add('drop'); });
        cell.addEventListener('dragleave', () => cell.classList.remove('drop'));
        cell.addEventListener('drop', e => { e.preventDefault(); cell.classList.remove('drop'); const key = e.dataTransfer.getData('text/plain'); if (key) moveTo(key, day); });
      }
      cells.push(cell);
    }
    /* the grid ends on a whole week: blank cells after the last day, the same sunk style as the ones before the 1st */
    const tail = (7 - ((lead + dates.length) % 7)) % 7;
    for (let i = 0; i < tail; i++) cells.push(h('div', { class: 'pl7-day nil', 'aria-hidden': 'true' }));
    /* the phone: the month as a list of days that have something on */
    const days = dates.filter(day => itemsOn(shown, day).some(it => it.date === day));
    const phone = h('ul', { class: 'pl7-up pl7-phone', 'aria-label': monthName(d.month) + ', day by day' }, days.length ? days.flatMap(day => itemsOn(shown, day).filter(it => it.date === day).map(it =>
      h('li', null, h('button', { type: 'button', style: cvar(it.layer), onclick: () => openItem(it) }, h('span', { class: 'd' }, dayName(day), h('small', null, dow(day))), h('span', { class: 't' }, h('b', null, it.title), h('small', null, it.sub + (it.end && it.end !== it.date ? ', to ' + dayName(it.end).replace(/ /g, ' ') : ''))), statusChip(it))))) : [h('li', null, h('p', { class: 'pl7-note' }, 'Nothing on these layers this month.'))]);
    monthBox.replaceChildren(h('div', { class: 'pl7-mo', role: 'grid', 'aria-label': monthName(d.month) + ' calendar' }, cells), phone);
  }
  const n = counts();
  const total = Object.values(n).reduce((a, b) => a + b, 0);
  const monthCard = card({ title: monthName(d.month) + ' ' + d.month.slice(0, 4), cls: 'pl7-w12',
    answer: total ? `${n.sales + n.launches} ${n.sales + n.launches === 1 ? 'sale or launch' : 'sales and launches'}, ${n.sends} ${n.sends === 1 ? 'email or text' : 'emails and texts'}, ${n.social} social ${n.social === 1 ? 'post' : 'posts'} and ${n.ads} ${n.ads === 1 ? 'ad' : 'ads'} going live.` : 'Nothing is dated this month yet.' });
  monthCard.append(h('div', { class: 'pl7-tools' }, stepper(d.month, d.today), h('span', { class: 'sp' }), client ? null : btn('Add a date', { kind: 'primary', icon: 'plus', onClick: () => editSheet(null, d.month === d.today.slice(0, 7) ? d.today : d.month + '-01') })),
    h('div', { class: 'pl7-tools' }, chipsBox), monthBox);
  if (!client) monthCard.append(h('p', { class: 'pl7-note' }, 'Drag a date you added to move it. Sends, social posts and ads come from Klaviyo, ' + APP_NAME + ' Social and the Production board.'));

  /* ---------- coming up ---------- */
  const nextCard = card({ title: 'Coming up', win: 'Today to ' + dayName(new Date(Date.parse(d.today + 'T12:00:00Z') + 14 * 864e5).toISOString().slice(0, 10)), cls: 'pl7-w12 pl7-next' });
  const nextBox = h('div');
  function drawNext() {
    const list = comingUp(items.filter(i => layers.has(i.layer)), d.today, 14);
    nextBox.replaceChildren(list.length ? h('ul', { class: 'pl7-up' }, list.slice(0, 10).map(it => h('li', null, h('button', { type: 'button', style: cvar(it.layer), onclick: () => openItem(it) },
      h('span', { class: 'd' }, it.date === d.today ? 'Today' : dayName(it.date), h('small', null, dow(it.date))), h('span', { class: 't' }, h('b', null, it.title), h('small', null, it.sub)), statusChip(it)))))
      : stateBox({ kind: 'empty', title: 'Nothing goes out in the next 14 days', text: client ? '' : 'Add a date on the month above.' }));
  }
  nextCard.append(nextBox);

  /* ---------- how past sales did ---------- */
  const pastCard = card({ title: 'How the last sales did', win: 'Store numbers over each one\'s dates', cls: 'pl7-w5' });
  if (!d.offers.length) pastCard.append(stateBox({ kind: 'empty', title: 'No sale has ended yet in the dates read' }));
  else {
    const rows = d.offers.map(({ event: e, result: r }) => ({ name: e.name, dates: span(e.start, e.end), sales: r && r.sales ? r.sales.value : null, mer: r && r.mer ? r.mer.value : null }));
    const best = rows.filter(r => okN(r.mer)).sort((a, b) => b.mer - a.mer)[0];
    if (best) pastCard.append(h('p', { class: 'l7-ans' }, `${best.name} ran the best Store MER at ${ratio(best.mer)}.`));
    pastCard.append(table7({ cols: [{ key: 'name', label: 'Sale', sort: false, fmt: (v, r) => h('span', null, v, h('small', { style: 'display:block;color:var(--muted);font-size:12px' }, r.dates)) }, { key: 'sales', label: 'Store sales', num: true, fmt: v => (okN(v) ? money(v) : 'No data'), keep: true }, { key: 'mer', label: 'MER', num: true, fmt: v => (okN(v) ? ratio(v) : 'No data'), keep: true }], rows, density: 'compact' }));
  }

  drawMonth(); drawNext();
  page.append(planAsk('What goes out, and when?', client ? 'Sales, launches, emails, social posts and ads on one month.' : 'Sales, launches, emails, social posts and ads on one month. Add or move a date right here.'));
  const grid = h('div', { class: 'pl7-grid' }, monthCard, nextCard, pastCard);
  page.append(grid);
  if (d.fullError && !client) page.append(h('p', { class: 'pl7-note' }, 'The getting-ready steps and the sends did not load (' + d.fullError + '). The dates are shown.'));
  if (d.cardsError && !client) page.append(h('p', { class: 'pl7-note' }, 'Ads going live did not load: ' + d.cardsError + '.'));
  el.append(page);
}
