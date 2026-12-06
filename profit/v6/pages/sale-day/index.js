/* Sale day. "Are we making money today, and are we on pace for the sale?" One brand, one sale day, read only.
   Seven blocks: the header (sale, day pips, clock, Updated, attribution in words), the scoreboard (MER rows on one
   scale, sales and spend pace, five cells), today by the hour, channels that add up to the store, the day table, what
   changed today, and the top ads by sales. After the sale the day table leads ("This sale ended Nov 30. Final
   numbers."). A finished day's pip opens that day (?day=YYYY-MM-DD). Nothing here writes.
   No load(): the page reads inside render with a ticket (as pages/creative/production.js does), so a newer answer
   for an older render is dropped. Reads: ./reads.js. Pure parts: ./model.js. Sample world: ./sample.js
   (?sample=1, and &sale=after in the address for the recap). */

import { h, swap, ic, addStyles, skeleton, errorState, empty, staleStamp, block, adCard, hourlyChart } from '../../kit.js';
import { isV7 } from '../../look.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { hbar } from '../../kit/bar.js';
import { salesByChannel } from '../../kit/channels.js';
import { isSample } from '../../data.js';
import { fmtValue } from '../../fmt.js';
import * as M from '../../metrics.js';
import { bundle, isTeam } from './reads.js';
import * as SD from './model.js';
import { CSS } from './styles.js';
import { saleDayV7 } from './v7.js';

let TICKET = 0, ALIVE = false, OFF = null, LAST = null, FRESH = false;
const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setDay(d) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (d) p.set('day', d); else p.delete('day');
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches;
const val = (m, f) => (m && m.value != null ? fmtValue(m.value, f || m.format) : null);
const usd = v => (v == null ? 'No data' : fmtValue(Math.round(v), 'money'));
const pctOf = (v, max) => (max > 0 && v != null ? Math.max(0, Math.min(100, (v / max) * 100)) : 0);

export default {
  title: 'Sale day',
  controls: ['attribution'],
  render(el, ctx) {
    addStyles('sd-css', CSS);
    LAST = { el, ctx };
    const my = ++TICKET;
    ALIVE = true;
    if (!OFF) {
      /* a typed link that changes ?day= only (the router sends lx:query): draw that day */
      const on = () => { if (ALIVE && LAST) this.render(LAST.el, LAST.ctx); };
      window.addEventListener('lx:query', on);
      OFF = () => window.removeEventListener('lx:query', on);
    }
    const root = h('div', { class: 'sd' }, skeleton('tile', 3), skeleton('row', 4));
    swap(el, root);
    if (!ctx.brand) { swap(root, empty({ title: 'Pick a brand', text: "Sale day shows one brand's sale. Pick a brand at the top.", icon: 'flame' })); return; }
    const q = query();
    const variant = isSample() && q.get('sale') === 'after' ? 'after' : 'live';
    const fresh = FRESH;
    FRESH = false;
    /* redraw(true): the Refresh button, a new read of everything */
    const redraw = f => { FRESH = !!f; this.render(el, ctx); };
    bundle(ctx, { day: q.get('day'), variant, fresh, moves: isV7() }).then(b => { if (my === TICKET && ALIVE) draw(root, ctx, b, { redraw }); },
      e => { if (my === TICKET && ALIVE) swap(root, errorState({ title: 'Could not load Sale day', text: (e && e.message) || 'Check the connection and try again.', onRetry: () => this.render(el, ctx) })); });
  },
  cleanup() {
    ALIVE = false;
    TICKET++;
    if (OFF) { OFF(); OFF = null; }
  },
};

function draw(root, ctx, b, { redraw }) {
  if (isV7()) { saleDayV7(root, ctx, b, { open: d => { setDay(d === b.today ? null : d); redraw(); }, redraw }); return; }
  const brand = ctx.brand, tz = brand.tz;
  if (b.none) {
    swap(root, empty({ title: 'No sale in the plan', text: "Sale day shows a brand's sale against its plan by the hour. This brand has no sale planned yet.", icon: 'flame' }));
    return;
  }
  const st = SD.dayOf(b.sale, b.today);
  const team = isTeam(ctx.session);
  const open = d => { setDay(d === b.today ? null : d); redraw(); };
  const dayWords = b.isToday ? 'Today' : SD.dayName(b.day);
  const blocks = {
    header: () => header(b, st, { tz, open, ctx, redraw }),
    scoreboard: () => scoreboardBlock(b, st, { team, tz, dayWords }),
    hours: () => hoursBlock(b, { dayWords }),
    channels: () => channelsBlock(b, ctx, { dayWords }),
    days: () => daysBlock(b, st, { open }),
    changes: () => changesBlock(b, { tz, brand, dayWords }),
    ads: () => adsBlock(b, ctx, { dayWords }),
  };
  swap(root, ...SD.blockOrder(st.state).map(k => blocks[k]()));
}

/* ---------- 1. header ---------- */
function header(b, st, { tz, open, ctx, redraw }) {
  const name = SD.saleName(b.war, b.day);
  const pips = SD.pips(b.sale, b.today, b.day).map(p => {
    const btn = h('button', { type: 'button', class: 'sd-pip ' + p.state + (p.on ? ' on' : ''), disabled: p.state === 'future' ? '' : null, 'aria-pressed': String(p.on),
      'aria-label': `Day ${p.n}, ${p.label}${p.state === 'today' ? ', today' : p.state === 'future' ? ', not started' : ''}`, title: p.label }, h('span', null, String(p.n)));
    if (p.state !== 'future') btn.addEventListener('click', () => open(p.date));
    return btn;
  });
  const attr = SD.attrWords(ctx.attribution);
  const lead = st.label;
  const at = b.asOf || (b.isToday && b.hours && b.hours.asOf) || null;
  const stamp = staleStamp({ asOf: at, onRefresh: () => { redraw(true); } });
  /* the new look: no stamp here (staleStamp draws nothing); the read time goes to the top bar's one Refresh */
  if (isV7()) { const src = [headSource({ id: 'triple_whale', name: 'Sale day reads', asOf: at, shelf: SHELF.live })]; ctx.setHead({ asOf: headAsOf(src), sources: src }); }
  const back = !b.isToday && st.state === 'live' ? h('button', { type: 'button', class: 'btn secondary sm', onclick: () => open(b.today) }, 'Back to today') : null;
  return h('section', { class: 'sd-head', 'aria-label': 'Sale' },
    h('div', { class: 'sd-head-l' },
      h('div', { class: 'sd-name' }, h('b', null, name), h('span', { class: 'sd-lead' + (st.state === 'after' ? ' end' : '') }, lead)),
      h('div', { class: 'sd-pips', role: 'group', 'aria-label': 'Sale days' }, pips, back),
      !b.isToday ? h('p', { class: 'sd-showing' }, 'Showing ', h('b', null, SD.dayName(b.day)), st.state === 'after' && b.day === b.sale.end ? ', the last day' : '') : null),
    h('div', { class: 'sd-head-r' },
      st.state !== 'after' ? h('span', { class: 'sd-clock', title: 'Brand time' }, ic('clock'), ' ', SD.clock(Date.now(), tz), ' brand time') : null,
      stamp,
      h('span', { class: 'sd-attr' }, 'Credited sales: ' + attr)));
}

/* ---------- 2. scoreboard ---------- */
function scoreboardBlock(b, st, { team, tz, dayWords }) {
  /* the check-in row: the team, today, a check-in made today and not expired, and live hours for the brand's today */
  const since = team && b.isToday && SD.checkInToday(b.call, b.today, tz) && b.war.live && b.war.live.date === b.today
    ? SD.sinceWindow(b.war.live.hours, Date.parse(b.call.asOf), tz) : null;
  const before = st.state === 'before';
  const sb = SD.scoreboard({ day: b.dayM.mer, sale: b.saleM.mer, since, goal: b.goal && b.goal.value, breakEven: b.breakEven && b.breakEven.value, isToday: b.isToday, dayLabel: dayWords, team, before });
  const scope = M.scopeOf(b.dayM.mer);
  /* pace: the worker's live day only on the brand's own today in the sale (dayPlanFor), else the plan row; none before the sale */
  const dp = SD.dayPlanFor(b.war, b.day, b.today);
  const share = b.isToday ? SD.dayShare(Date.now(), tz) : null;
  const sp = SD.salesPace({ sales: b.dayM.sales.value, goal: dp.goal, planNow: dp.planNow });
  const pp = SD.spendPace({ spend: b.dayM.spend.value, budget: dp.budget, dayShare: share });
  const paceRow = (title, p, tickName) => h('div', { class: 'sd-pace' },
    h('div', { class: 'sd-pace-h' }, h('span', null, title)),
    p ? hbar({ value: p.value, max: p.max, tick: p.tick, tickLabel: tickName, height: 12, label: title }) : null,
    h('p', { class: 'sd-pace-t' }, p ? p.text : 'No day goal in the sale plan.'));
  const cells = [['Orders', b.dayM.orders], ['AOV', b.dayM.aov], ['New customers', b.dayM.newCustomers], ['CAC', b.dayM.cac], ['New customer MER', b.dayM.ncMer]].map(([l, m]) =>
    h('div', { class: 'sd-cell' }, h('span', null, l), h('b', { class: 'num' }, val(m) || 'No data'), m && m.value == null && m.stateNote ? h('small', null, m.stateNote) : m && m.includes ? h('small', null, m.includes) : null));
  return block({ title: 'Scoreboard', range: `${dayWords}${b.isToday ? ' so far' : ''} · MER = store sales over ad spend · ${scope.label}`, source: 'Store: ' + ((b.dayM.sales.source && b.dayM.sales.source.name) || 'Shopify') + ' · Spend: each platform', share: false },
    merScale(sb),
    before ? h('p', { class: 'sd-note' }, `The sale starts ${SD.monthDay(b.sale.start)}: pace against the day goals starts then.`)
      : h('div', { class: 'sd-paces' }, paceRow('Sales against the day goal', sp, 'Plan by now'), paceRow('Ad spend against the day budget', pp, 'Share of the day gone')),
    h('div', { class: 'sd-cells' }, cells));
}

/** One MER row: label, bar on the shared scale with the goal and break-even ticks, value and status word. */
function merRow(r, P, marks) {
  const tone = r.status === 'Over goal' ? 'good' : r.status === 'Under break-even' ? 'bad' : r.status ? 'mid' : '';
  return [
    h('div', { class: 'sd-mer-l', role: 'rowheader' }, h('b', null, r.label), r.sub ? h('small', null, r.sub) : null),
    h('div', { class: 'sd-mer-t' + (r.thick ? ' thick' : ''), role: 'cell' },
      r.tooFew ? h('span', { class: 'sd-few' }, 'Too few orders yet')
        : r.value == null ? h('span', { class: 'sd-few' }, r.stateNote || 'No data')
          : h('i', { class: 'sd-fill ' + tone, style: { width: P(r.value) } }),
      marks.map(([v, , c]) => h('i', { class: 'sd-tk ' + c, style: { left: P(v) }, 'aria-hidden': 'true' }))),
    h('div', { class: 'sd-mer-v', role: 'cell' }, h('b', { class: 'num' }, r.value == null ? '' : SD.merText(r.value)), r.status ? h('span', { class: 'sd-st ' + tone }, r.status) : null)];
}

/** The store MER rows on one scale: goal and break-even drawn once through every row, named once at the top. The
    Triple Whale live row since the check-in sits below a rule in its own table, on the same scale. */
function merScale(sb) {
  const P = v => pctOf(v, sb.max) + '%';
  const marks = [[sb.breakEven, 'Break-even', 'be'], [sb.goal, 'Goal', 'go']].filter(m => m[0] != null);
  const near = marks.length === 2 && Math.abs(pctOf(marks[0][0], sb.max) - pctOf(marks[1][0], sb.max)) < 18;
  const grid = h('div', { class: 'sd-mer', role: 'table', 'aria-label': 'Store MER on one scale' });
  grid.append(h('span', { class: 'sd-mer-c0', 'aria-hidden': 'true' }),
    h('div', { class: 'sd-mer-marks', 'aria-hidden': 'true' }, marks.map(([v, l, c]) => h('span', { class: 'sd-mk ' + c + (near ? (c === 'be' ? ' left' : ' right') : pctOf(v, sb.max) > 80 ? ' left' : ''), style: { left: P(v) } }, `${l} ${SD.merText(v)}`))),
    h('span', { 'aria-hidden': 'true' }));
  sb.rows.forEach(r => grid.append(...merRow(r, P, marks)));
  grid.append(h('span', { 'aria-hidden': 'true' }), h('div', { class: 'sd-mer-axis', 'aria-hidden': 'true' }, h('span', null, '0x'), h('span', null, SD.merText(sb.max))), h('span', { 'aria-hidden': 'true' }));
  const live = sb.live ? h('div', { class: 'sd-mer sd-live', role: 'table', 'aria-label': 'Triple Whale live since the check-in, every channel, not store MER' }, ...merRow(sb.live, P, marks)) : null;
  const note = sb.goal == null ? h('p', { class: 'sd-note' }, 'No MER goal set for this brand. ', h('a', { href: `#/brand/${encodeURIComponent((LAST && LAST.ctx.brand.slug) || '')}/settings/index` }, 'Set a goal')) : null;
  return h('div', { class: 'sd-merwrap' }, grid, live, note);
}

/* ---------- 3. by the hour ---------- */
function hoursBlock(b, { dayWords }) {
  const d = b.hours || {};
  const title = b.isToday ? 'Today by the hour' : 'By the hour, ' + dayWords;
  let body;
  if (!Array.isArray(d.sales)) body = h('p', { class: 'sd-empty' }, d.stateNote || 'Hourly sales are not stored for this day.');
  else {
    const mer = d.mer ? M.rebaseMer(d.mer, b.dayM.mer.value).mer : null;
    const phone = isPhone();
    const c = hourlyChart({ hours: d.sales, mer, goal: b.goal && b.goal.value, breakEven: b.breakEven && b.breakEven.value, now: b.isToday ? d.now : null, format: 'money',
      title: 'Store sales by hour, ' + dayWords, dayLabel: dayWords, showLast: false, ...(phone ? { width: 420, plotH: 180, padL: 40, padR: 38 } : { width: 920 }) });
    body = c.el;
  }
  return block({ title, range: `Bars: store sales by hour · Line: running store MER · ${(d.source && d.source.name) || 'Triple Whale'}`, source: d.scopeLabel || '', share: false }, body);
}

/* ---------- 4. channels ---------- */
function channelsBlock(b, ctx, { dayWords }) {
  const spend = b.dayM.spend, store = b.dayM.sales, nc = b.dayM.newCustomers;
  const spendRows = spend.breakdown ? spend.breakdown.rows.filter(r => !r.negative).map(r => ({ id: r.id, label: r.label, value: r.value })) : [];
  const storeOff = store.state === 'not_connected' || store.state === 'error';
  const NAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };
  /* names from Home's spendFailures read (liveBundle); spend.missing is kept as a fallback */
  const spendFails = Array.isArray(b.spendFails) && b.spendFails.length ? b.spendFails : (spend.missing || []).map(id => NAME[id] || id);
  const creditFailed = !b.credit || b.credit.state === 'error';
  const t = M.sourceRows({ spend: spendRows, credit: storeOff ? [] : (b.credit && b.credit.rows) || [], store: storeOff ? null : store.value, newCustomers: storeOff ? null : nc.value, outside: ['amazon'] });
  const slug = encodeURIComponent(ctx.brand.slug);
  const links = Object.fromEntries(['meta', 'google', 'tiktok', 'amazon'].map(id => [id, `#/brand/${slug}/ads/${id}`]));
  const notes = [h('span', null, 'Credited sales: ' + SD.attrWords(ctx.attribution))];
  if (t.over) notes.push(h('span', { class: 'sd-warn' }, `Platforms claim ${usd(t.credited)}, the store sold ${usd(t.total.sales)}: ${usd(t.over)} is claimed by more than one platform`));
  if (spendFails.length) notes.push(h('span', { class: 'sd-warn' }, `${spendFails.join(' and ')} spend did not load`));
  if (store.state === 'error') notes.push(h('span', { class: 'sd-warn' }, 'Store sales could not load, so there is no remainder row'));
  if (creditFailed) notes.push(h('span', { class: 'sd-warn' }, 'Credited sales could not load' + (b.credit && b.credit.stateNote ? ': ' + b.credit.stateNote : '')));
  if (b.credit && b.credit.pending) notes.push(h('span', null, 'Today is still being credited'));
  if (!storeOff) notes.push(h('span', null, 'Store sales: ' + M.scopeOf(store).label));
  const body = t.rows.length ? salesByChannel({ t, model: ctx.attribution, spendFails, links, label: 'Channels', partial: !!b.isToday }) : h('p', { class: 'sd-empty' }, 'No spend and no sales on this day.');
  return block({ title: 'Channels', range: `${dayWords}${b.isToday ? ' so far' : ''} · rows add up to the store`, source: 'Spend: each platform · Total: store sales', flush: true, share: false },
    h('div', { class: 'sd-ch' }, body, h('div', { class: 'sd-notes' }, notes)));
}

/* ---------- 5. the day table ---------- */
function daysBlock(b, st, { open }) {
  const T = SD.dayTable({ plan: b.war.plan, sales: b.saleM.sales.series, spend: b.saleM.spend.series, today: b.today, sale: b.sale });
  const gap = v => (v == null ? '' : (v >= 0 ? '+' : '-') + usd(Math.abs(v)));
  const tr = r => h('tr', { class: (r.future ? 'future' : '') + (r.today ? ' today' : '') + (r.date === b.day ? ' on' : '') },
    h('th', { scope: 'row' }, r.future ? h('span', null, r.label) : h('button', { type: 'button', class: 'sd-dl', onclick: () => open(r.date), 'aria-label': 'Show ' + r.label }, r.label),
      r.today ? h('small', null, ' so far') : null),
    h('td', { class: 'n' }, usd(r.goal)),
    h('td', { class: 'n' }, r.future ? '' : usd(r.actual)),
    h('td', { class: 'n ' + (r.gap == null || r.today ? '' : r.gap >= 0 ? 'up' : 'down'), title: r.today ? 'Today so far against the whole day goal' : null }, gap(r.gap)),
    h('td', { class: 'n' }, r.future ? '' : usd(r.spend)),
    h('td', { class: 'n' }, r.future ? '' : SD.merText(r.mer)));
  const table = h('table', { class: 'sd-days' },
    h('thead', null, h('tr', null, ['Day', 'Goal', 'Actual', 'Gap', 'Spend', 'MER'].map((c, i) => h('th', { scope: 'col', class: i ? 'n' : '' }, c)))),
    h('tbody', null, T.rows.map(tr)),
    h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'n' }, usd(T.total.goal)), h('td', { class: 'n' }, usd(T.total.actual)),
      h('td', { class: 'n ' + (T.total.gap == null ? '' : T.total.gap >= 0 ? 'up' : 'down'), title: 'Finished days only' }, gap(T.total.gap)), h('td', { class: 'n' }, usd(T.total.spend)), h('td', { class: 'n' }, SD.merText(T.total.mer)))));
  const goalNote = b.goal && b.goal.value != null ? `MER goal ${SD.merText(b.goal.value)}` : 'No MER goal set';
  const beNote = b.breakEven && b.breakEven.value != null ? `, break-even ${SD.merText(b.breakEven.value)}` : '';
  return block({ title: st.state === 'after' ? 'The sale, day by day' : 'Day goals', range: `${SD.monthDay(b.sale.start)} to ${SD.monthDay(b.sale.end)} · Goal: the sale plan · ${goalNote}${beNote}`, source: 'Store sales and ad spend by day', flush: true, share: false },
    h('div', { class: 'sd-tw' }, table,
      h('p', { class: 'sd-note' }, T.total.gapDays ? `Total gap: the ${T.total.gapDays} finished ${T.total.gapDays === 1 ? 'day' : 'days'} only${T.rows.some(r => r.today) ? ', not today so far' : ''}.` : 'Total gap: no finished day yet.'),
      b.saleM.spend.seriesNote ? h('p', { class: 'sd-note' }, b.saleM.spend.seriesNote + '.') : null));
}

/* ---------- 6. what changed ---------- */
function changesBlock(b, { tz, brand, dayWords }) {
  const rows = SD.recentChanges(b.changes && b.changes.rows, 8);
  const link = h('a', { class: 'sd-link', href: `#/brand/${encodeURIComponent(brand.slug)}/changes/index` }, 'All changes', ic('chevron-right'));
  const body = b.changes && b.changes.state === 'error' ? h('p', { class: 'sd-empty' }, 'Changes could not load: ' + (b.changes.stateNote || 'try again'))
    : rows.length ? h('ol', { class: 'sd-chg' }, rows.map(r => h('li', null, h('time', { datetime: r.at }, SD.clock(Date.parse(r.at), tz)), h('span', { class: 'sd-chg-s' }, M.wholeMoney(r.summary)), h('small', null, r.actor || ''))))
      : h('p', { class: 'sd-empty' }, 'No changes on this day.');
  return block({ title: b.isToday ? 'What changed today' : 'What changed, ' + dayWords, range: 'The 8 newest, read only', actions: [link], share: false }, body);
}

/* ---------- 7. top ads ---------- */
function adsBlock(b, ctx, { dayWords }) {
  const A = b.ads || {};
  const list = SD.topAds(A.rows || [], 5);
  const body = A.state === 'error' ? h('p', { class: 'sd-empty' }, 'Ads could not load: ' + (A.stateNote || 'try again'))
    : list.length ? h('div', { class: 'sd-ads' }, list.map(a => adCard(a, { size: 'md', metrics: ['revenue', 'roas'], mode: 'data' })))
      : h('p', { class: 'sd-empty' }, 'No ad has a credited sale on this day yet.');
  return block({ title: b.isToday ? 'Top ads today' : 'Top ads, ' + dayWords, range: `By credited sales · ${SD.attrWords(ctx.attribution)}`, source: 'Spend: Meta', share: false }, body);
}
