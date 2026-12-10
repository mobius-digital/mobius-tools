/* Email / SMS on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn when html[data-look="v7"] is on;
   the old look never reaches this file. The reads (overview.js, campaigns.js, flows.js, calendar.js) and the numbers
   (model.js, v7-model.js) are the old look's, so the two looks cannot disagree.

   The page's one question: how much do email and SMS sell, and what should we send next?
   What you do here: open any send (the email itself), open it or a flow in Klaviyo, jump to the flow. Klaviyo has no
   write door in this app, so nothing here changes Klaviyo.

     Overview   the answer first (sales and its change, the question small above it) with two tiles beside it, the
                store by day with the email part inside it, what to send next (the AI card) beside what is scheduled
                and the five core flows, where the sales came from (campaigns or flows, email or SMS: one card) beside
                the best times to send, the best sends beside the flows that earn.
     Calendar   a month grid, Monday first: each send on its day in the store's time zone, its subject and Klaviyo's count.
     Campaigns  sales per send (a column per send, ember on the best, a press opens it), what is coming up beside the
                best times to send, every send as a sortable table.
     Sends      the sheet: the email itself in a sandboxed frame (srcdoc, no scripts) beside its numbers.
     Flows      every flow as a table with its sales as an inline bar, beside the five core flows; a flow opens its
                messages.

   Color (audit 12-06, brand palette): email data is the brand's ember everywhere; the second part
   of a split (flows, SMS, the rest of the store) is neutral gray. No title or line names a color. Read only. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { card, tile, fig, btn, stateChip, stateBox, stackBars, splitRows, rankBars, heatmap, table7, withTable, sheet7, metricPop, statGrid, seg, skeleton7, aiCard, pageAsk, barChart } from '../../kit/v7.js';
import { ok, sendFacts, audienceText, HOW_COUNTED, DIFF_WHY } from './model.js';
import { setParam, query } from './sheet.js';
import { messageFor, klaviyoFor } from './reads.js';
import { flowMessages } from './model.js';
import { storeDays, splitDays, headline, sendSeries, flowBars, topFlows, calendarModel, addMonths, monthOf, shortDay, safeDoc, FRAME_SANDBOX,
  upcomingSplit, nowLocal, audienceNames, listText, BY_ORDER_DAY, BY_SEND } from './v7-model.js';
import { EM7_CSS } from './v7-style.js';
import { attentiveOf } from './v7-model.js';
import { APP_NAME } from '../../config.js';

export const MENU_LABEL = 'Email / SMS';
export const ASK = 'How much do email and SMS sell, and what should we send next?';
export function styles() { addStyles('em7-css', EM7_CSS); }

/* ---------- formats ---------- */
const money = v => (ok(v) ? numText(Math.round(+v), 'money').replace(/\.00$/, '') : 'No data');
const cents = v => (ok(v) ? '$' + (+v).toFixed(2) : 'No data');
const count = v => (ok(v) ? Math.round(+v).toLocaleString('en-US') : 'No data');
const pct = (v, d = 1) => (ok(v) ? (Math.round(+v * 100 * 10 ** d) / 10 ** d).toFixed(d).replace(/\.0$/, '') + '%' : 'No data');
const short = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYNAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dowOf = d => new Date(String(d).slice(0, 10) + 'T12:00:00Z').getUTCDay();
const hourOf = local => { const m = /T(\d{2}):(\d{2})/.exec(String(local || '')); return m ? +m[1] : null; };
const timeText = local => { const m = /T(\d{2}):(\d{2})/.exec(String(local || '')); if (!m) return ''; const hr = +m[1]; return (hr % 12 || 12) + (m[2] === '00' ? '' : ':' + m[2]) + (hr < 12 ? ' AM' : ' PM'); };
const whenText = r => (r.send_local ? DOW[dowOf(r.send_local)] + ', ' + shortDay(r.send_local.slice(0, 10)) + ', ' + timeText(r.send_local) : shortDay(r.sent));
const isPhone = () => { try { return matchMedia('(max-width: 600px)').matches; } catch { return false; } };
const winText = win => (win ? win.dates || '' : '');
const klaviyoCampaign = id => 'https://www.klaviyo.com/campaign/' + encodeURIComponent(id) + '/wizard';
const klaviyoFlow = id => 'https://www.klaviyo.com/flow/' + encodeURIComponent(id) + '/edit';
const extLink = (label, href) => h('a', { class: 'l7-btn em7-ext', href, target: '_blank', rel: 'noopener noreferrer' }, h('span', null, label), ic('external'));
const note = (text, warn) => (text ? h('p', { class: 'em7-note' + (warn ? ' warn' : ''), role: warn ? 'status' : null }, warn ? ic('alert') : null, text) : null);
const goTab = tab => { try { location.hash = String(location.hash).replace(/email\/[a-z]+/, 'email/' + tab).replace(/\?.*$/, ''); } catch {} };
/* Klaviyo not connected. A brand on Attentive (its connection) is told what this page can and cannot read, never asked
   to connect Klaviyo; any other brand gets one plain line that names both tools (Dec 7 2026). */
const notConnected = (m, what, brand = null) => stateBox(!m.noKey
  ? { kind: 'error', title: 'Klaviyo did not answer', text: String(m.error || 'No answer') + '. Nothing here is a zero.' }
  : attentiveOf(brand, null).connected
    ? { kind: 'noaccess', title: 'This brand sends with Attentive', text: APP_NAME + ' reads ' + what + ' from Klaviyo, and does not read Attentive campaigns directly. Overview shows what Triple Whale credits to Attentive.' }
    : { kind: 'noaccess', title: 'No Klaviyo on this brand', text: what.charAt(0).toUpperCase() + what.slice(1) + ' come from Klaviyo. On Attentive instead? Overview shows what Triple Whale credits to it.' });

/* colors: email data is the brand's ember (audit 12-06 took the purple out); the second
   part of a split is neutral gray, never a pale ember (it turns brown in Charcoal). */
export const C = { email: 'var(--ember)', rest: 'var(--em7-rest)', ink: 'var(--em7-ink)' };
/** Data only (the top bar switch, ctx.mode): no AI suggestion card anywhere on these tabs. */
export const showsAi = ctx => !!ctx && ctx.mode != null && ctx.mode !== 'data';
const plural = (k, one, many) => count(k) + ' ' + (+k === 1 ? one : many);

const put = (el, ...kids) => el.append(...kids.filter(Boolean));
/** A flow's state: a check or a cross with the word (an arrow would read as a trend). */
const flowChip = f => (!f ? h('span', { class: 'l7-state bad' }, ic('close'), 'Missing') : f.status === 'live' ? h('span', { class: 'l7-state good' }, ic('check'), 'Live') : f.status === 'manual' || f.status === 'draft' ? h('span', { class: 'l7-state bad' }, ic('close'), f.status === 'manual' ? 'Switched off' : 'Draft') : h('span', { class: 'l7-state' }, 'Not read'));
const page = (...kids) => h('div', { class: 'l7 em7' }, ...kids);
/* a tab opens on its first card: the page's one question shows once, small, on Overview above the answer (DESIGN 5i) */
const grid = (...kids) => h('div', { class: 'em7-grid' }, ...kids);
const w = (n, el) => { if (el) el.classList.add('em7-w' + n); return el; };

/* ---------- shared pieces ---------- */
/** Time-of-day slots for "when our sends sold", in the store's time zone. */
const SLOTS = [{ id: 'm', label: 'Morning', sub: '5 to 11 AM', from: 5, to: 11 }, { id: 'd', label: 'Midday', sub: '11 AM to 2 PM', from: 11, to: 14 },
  { id: 'a', label: 'Afternoon', sub: '2 to 5 PM', from: 14, to: 17 }, { id: 'e', label: 'Evening', sub: '5 to 9 PM', from: 17, to: 21 }, { id: 'n', label: 'Night', sub: '9 PM to 5 AM', from: 21, to: 29 }];
const slotOf = hr => (hr == null ? -1 : SLOTS.findIndex(s => (hr >= s.from && hr < s.to) || (s.id === 'n' && (hr >= 21 || hr < 5))));
/** Average Klaviyo sales per send by weekday (Mon first) and time slot. A slot with no send is null (a dashed ring). */
export function sendSlots(sent) {
  const rows = [1, 2, 3, 4, 5, 6, 0];
  const sum = rows.map(() => SLOTS.map(() => 0)), n = rows.map(() => SLOTS.map(() => 0));
  for (const r of sent || []) {
    if (r.notRead || !ok(r.sales) || !r.send_local) continue;
    const ri = rows.indexOf(dowOf(r.send_local)), ci = slotOf(hourOf(r.send_local));
    if (ri < 0 || ci < 0) continue;
    sum[ri][ci] += +r.sales; n[ri][ci] += 1;
  }
  const cells = sum.map((row, ri) => row.map((v, ci) => (n[ri][ci] ? v / n[ri][ci] : null)));
  const filled = [];
  cells.forEach((row, ri) => row.forEach((v, ci) => { if (v != null) filled.push({ v, ri, ci, n: n[ri][ci] }); }));
  filled.sort((a, b) => b.v - a.v);
  /* a winner needs SLOT_MIN sends in its square (audit 12-06: "from 1 send" was called the best time) */
  return { rows: rows.map(d => DOW[d]), names: rows.map(d => DAYNAME[d]), cells, counts: n, best: filled.find(x => x.n >= SLOT_MIN) || null, filled, sends: n.flat().reduce((a, b) => a + b, 0) };
}
/** Sends a day and time square needs before it can be called the best time to send, or a suggestion built on it. */
export const SLOT_MIN = 5;
/** Under this many filled day and time cells, the grid is mostly empty rings: rank the times that did send instead. */
export const SPREAD_MIN = 10;
const slotName = (s, x) => DAYNAME[[1, 2, 3, 4, 5, 6, 0][x.ri]] + ' ' + SLOTS[x.ci].label.toLowerCase();
const slotShort = (s, x) => s.rows[x.ri] + ' ' + SLOTS[x.ci].label.toLowerCase();
export function whenCard(sent, { win } = {}) {
  const s = sendSlots(sent);
  const c = card({ title: 'Best times to send', win, sub: 'Which day and hour of a send sold the most per send.',
    answer: s.best ? `${slotName(s, s.best)} sends sold the most: ${money(s.best.v)} a send on average, from ${s.best.n} sends.`
      : s.sends ? `Too few sends at any one day and time to pick a best one yet. A time needs ${SLOT_MIN} sends before it can be compared.` : null });
  if (!s.sends) { c.append(stateBox({ kind: 'empty', title: 'No sends with results', text: 'Klaviyo has no send with results in these dates.' })); return c; }
  const sendsWord = k => k + (k === 1 ? ' send' : ' sends');
  if (s.filled.length < SPREAD_MIN) {
    /* thin: the sends went out at few times, so a weekday by time grid would be mostly empty. Rank the times used. */
    c.classList.add('em7-thin', 'em7-rk');
    c.append(withTable(rankBars({ label: 'Average sales per send by day and time it went out', best: !!s.best, rows: s.filled.map(x => ({ label: slotShort(s, x), sub: sendsWord(x.n) + ', ' + SLOTS[x.ci].sub + ' store time',
      value: x.v, valueText: money(x.v) + ' a send', tip: { t: slotName(s, x) + ' (' + SLOTS[x.ci].sub + ')', v: money(x.v) + ' a send', s: sendsWord(x.n) + ", Klaviyo's count" } })) }),
      { cols: [{ key: 'when', label: 'Day and time', keep: true }, { key: 'n', label: 'Sends', num: true, fmt: count }, { key: 'v', label: 'A send', num: true, fmt: money, keep: true }], rows: s.filled.map(x => ({ when: slotName(s, x), n: x.n, v: x.v })) }));
    const cols = [...new Set(s.filled.map(x => x.ci))];
    put(c, note((cols.length === 1 ? 'Every send went out in the ' + SLOTS[cols[0]].label.toLowerCase() + ', so there is nothing to compare it with yet.' : 'The sends went out at only ' + s.filled.length + ' day and time slots, too few for a week grid.') + ' This is when each send went out, not when people bought.'));
    return c;
  }
  c.append(withTable(heatmap({ rows: s.rows, cols: SLOTS.map(x => x.label), cells: s.cells, fmt: money, label: 'Average sales per send by weekday and time of day', key: ['Lower', 'Middle', 'Higher', 'No send'], keyTitle: 'Sales per send:',
    yTitle: 'Day the send went out', xTitle: 'Time it went out, store time',
    colLabel: (x, i) => [h('span', { class: 'em7-hl' }, x), h('span', { class: 'em7-hs', 'aria-hidden': 'true' }, ['Morn', 'Mid', 'Aft', 'Eve', 'Night'][i])],
    tip: (ri, ci, v) => ({ t: s.names[ri] + ', ' + SLOTS[ci].label.toLowerCase() + ' (' + SLOTS[ci].sub + ')', v: v == null ? 'No send at this time' : money(v) + ' a send', s: v == null ? null : sendsWord(s.counts[ri][ci]) + ", Klaviyo's count" }) }), { cols: [{ key: 'day', label: 'Day', keep: true }].concat(SLOTS.map(x => ({ key: x.id, label: x.label, num: true, fmt: v => (v == null ? 'No send' : money(v)) }))), rows: s.rows.map((d, ri) => Object.fromEntries([['day', s.names[ri]]].concat(SLOTS.map((x, ci) => [x.id, s.cells[ri][ci]])))) }));
  put(c, note('This is when each send went out, not when people bought. A pale square had no send.'));
  return c;
}

/* ---------- Overview ---------- */
export function overviewV7(root, ctx, d) {
  styles();
  const camps = d.camps || null, flows = d.flows || null;
  /* one basis on Overview (review 12-06): the split, its chart columns and the sentence are all the order-day split */
  const m = d.model;
  const cmpWord = d.cw ? (d.cw.label ? d.cw.label.charAt(0).toLowerCase() + d.cw.label.slice(1) : 'the compare period') : null;
  const rows = storeDays(m.days, d.store ? d.store.series : null);
  const say = headline(m, rows, { usd: money, cmpWord });
  const dd = { ...d, model: m, brandTz: (ctx.brand && ctx.brand.tz) || 'America/Chicago' };
  /* Klaviyo not connected: one empty state for the page (audit 12-06: six stacked "not connected" cards on Ice & Gold) */
  if (klaviyoOff(d)) {
    const has = ok(m.sales.lead);
    root.replaceChildren(page(has ? topRow(ctx, dd, say, cmpWord) : null, has ? storeCard(ctx, dd, rows) : null, noKlaviyoCard(ctx, d, has)));
    return;
  }
  const sends90 = camps && !camps.error ? camps.all || camps.sent : null;
  const ai = showsAi(ctx) ? nextCard(ctx, dd, camps, flows) : null;
  root.replaceChildren(page(
    topRow(ctx, dd, say, cmpWord),
    storeCard(ctx, dd, rows),
    ai ? grid(w(6, ai), w(6, scheduledCard(dd, camps, flows))) : grid(w(12, scheduledCard(dd, camps, flows))),
    grid(w(5, splitCard(ctx, dd, camps)), w(7, sends90 ? whenCard(sends90, { win: d.camps.all ? 'Last 90 days of sends' : null }) : null)),
    grid(w(6, bestSends(ctx, camps)), w(6, earningFlows(flows, ctx))),
  ));
}
/** No Klaviyo on the brand. On Attentive (its connection, or Triple Whale credits Attentive with orders): what Triple
    Whale credits to Attentive, in words, and that sends are not read from Attentive. Otherwise one plain line that
    names both tools. d.attentive: the /api/hub/sources read ({ data, error }) the page makes only when Klaviyo is off. */
export function noKlaviyoCard(ctx, d, hasSales = true) {
  const src = d.attentive || null, at = attentiveOf(ctx.brand, src && src.data);
  if (!at.on) {
    const c = card({ title: 'Email and SMS', sub: 'Email and text sales show here once an email tool is connected.' });
    c.append(stateBox({ kind: 'noaccess', title: 'No email tool connected', text: 'Connect Klaviyo or Attentive in Brand settings.' + (hasSales ? '' : ' Triple Whale has no email or SMS sales for these dates either.') }));
    return c;
  }
  const c = card({ title: 'Attentive', sub: 'This brand sends with Attentive, so what can be read comes from there.' });
  const lines = [];
  const span = at.readFrom ? ' from ' + shortDay(at.readFrom) + ' on' : ' in these dates';
  const before = at.readFrom ? h('p', { class: 'em7-note' }, 'Days before ' + shortDay(at.readFrom) + ' are not read yet, so they are not counted here.') : null;
  if (src && src.error) lines.push(h('p', { class: 'em7-say' }, 'Triple Whale did not answer for Attentive: ' + String(src.error) + '. Nothing here is a zero.'));
  else if (src && src.data && !at.read) lines.push(h('p', { class: 'em7-say' }, 'Attentive orders for these dates are not read yet. Nothing here is a zero.'));
  else if (ok(at.sales) || ok(at.orders)) {
    const bits = [ok(at.sales) ? money(at.sales) : null, ok(at.orders) ? at.orders + (at.orders === 1 ? ' order' : ' orders') : null].filter(Boolean);
    lines.push(h('p', { class: 'em7-say' }, 'Triple Whale credits Attentive with ' + bits.join(' from ') + span + '.'),
      h('p', { class: 'em7-note' }, 'These are orders whose last click was an Attentive text or email, with no paid ad touch.'), before);
  } else if (src && src.data) lines.push(h('p', { class: 'em7-say' }, 'Triple Whale credits no orders to Attentive' + span + '.'), before);
  lines.push(h('p', { class: 'em7-note' }, APP_NAME + ' does not read Attentive campaigns directly, so sends, flows and the list are not on this page. Open Attentive for those.'));
  c.append(h('div', { class: 'em7-attn', style: 'padding:4px 20px 18px' }, ...lines.filter(Boolean)));
  return c;
}
/** Every Klaviyo read on the page says "not connected". */
export const klaviyoOff = d => !!(d && d.model && d.model.klaviyo && d.model.klaviyo.noKey && (!d.camps || d.camps.noKey) && (!d.flows || d.flows.noKey));

/** The answer first: the page's question small, then email and SMS sales and its change, with two tiles beside it. */
function topRow(ctx, d, say, cmpWord) {
  const m = d.model, s = m.sales, W = winText(ctx.win);
  const chg = ok(s.lead) && ok(s.prev) && s.prev > 0 ? (s.lead - s.prev) / s.prev : null;
  const chip = chg == null ? null : Math.abs(chg) < 0.005 ? stateChip(null, 'Flat') : stateChip(chg > 0 ? 'good' : 'bad', (chg > 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(chg * 100)) + '%');
  const salesPop = () => metricPop({ title: 'Email and SMS sales', value: money(s.lead), win: W, rows: [
    ['Read through Triple Whale', money(s.lead)], ['Read from Klaviyo', ok(s.second) ? money(s.second) : 'Not read'],
    ['Timing difference', s.diff != null ? money(s.diff) : DIFF_WHY[s.why] || 'Not shown'], ok(s.prev) ? ['Before' + (d.cw && d.cw.dates ? ', ' + d.cw.dates : ''), money(s.prev)] : null].filter(Boolean),
    text: 'Both are Klaviyo’s own credit for email and SMS orders, read two ways. They are never added together. The big number is the Triple Whale read.' });
  /* the sentence carries on from the number: its first sentence (the sales, the share, the change) is already the
     big number, the chip and the share tile, so only what follows it is said */
  const rest = ok(s.lead) ? say.split(/\.\s+/).slice(1).join('. ').trim() : say; /* a decimal point is never followed by a space */
  const sh = m.share;
  const sharePop = () => metricPop({ title: 'Share of store sales', value: pct(sh.value), win: W, rows: [['Email and SMS', money(s.lead)], ['Store sales', ok(sh.revenue) ? money(sh.revenue) : 'Not read'], ok(sh.prev) ? ['Before', pct(sh.prev)] : null].filter(Boolean), text: HOW_COUNTED.share });
  const L = m.list;
  const listPop = () => metricPop({ title: 'Email list', value: L.net != null ? (L.net >= 0 ? '+' : '') + count(L.net) : 'Not read', win: W, rows: [['Joined', count(L.joined)], ['Left', count(L.left)], ['Biggest list today', count(L.size)]], text: 'Email subscribers across the whole Klaviyo account, joined minus left in these dates.' });
  const answer = h('div', { class: 'em7-ans' },
    pageAsk({ q: ASK }),
    ok(s.lead) ? h('button', { type: 'button', class: 'em7-big', onclick: salesPop, 'aria-label': 'Email and SMS sales ' + money(s.lead) + (chip ? ', ' + chip.textContent : '') + '. Open the detail' },
      h('span', { class: 'em7-big-l' }, 'Email and SMS sales'),
      h('span', { class: 'em7-big-n' }, fig(s.lead, money), chip, chip ? h('span', { class: 'em7-cmp' }, 'vs ' + (cmpWord || 'the period before')) : null)) : null,
    rest ? h('p', { class: 'em7-say' }, rest) : null);
  return h('div', { class: 'em7-top' }, answer,
    h('div', { class: 'l7-krow em7-krow' },
      tile({ label: 'Share of store sales', value: ok(sh.value) ? sh.value : null, fmt: v => pct(v), sub: h('div', { class: 'l7-wn' }, ok(sh.revenue) ? 'Of ' + money(sh.revenue) + ' in store sales' : 'Store sales did not load'), onClick: sharePop }),
      tile({ label: 'Email list growth', text: L.net != null ? (L.net >= 0 ? '+' : '') + count(L.net) : 'Not read', src: 'klaviyo', sub: L.net != null ? h('div', { class: 'l7-wn' }, count(L.joined) + ' joined, ' + count(L.left) + ' left') : null, onClick: listPop })));
}

/** Days into weeks when the range is long (DESIGN 5b: the bucket follows the range). */
function bucket(rows, days) {
  if (rows.length <= 45) return { grain: 'day', rows };
  const out = [];
  for (let i = 0; i < rows.length; i += 7) {
    const part = rows.slice(i, i + 7);
    const add = k => { const v = part.map(r => r[k]).filter(ok); return v.length ? v.reduce((a, b) => a + +b, 0) : null; };
    out.push({ date: part[0].date, to: part[part.length - 1].date, email: add('email'), store: add('store'), days: part.length });
  }
  out.forEach(r => { r.share = r.email != null && r.store > 0 ? r.email / r.store : null; });
  return { grain: 'week', rows: out };
}

function storeCard(ctx, d, rows) {
  const m = d.model, W = winText(ctx.win);
  const any = rows.some(r => (r.email || 0) > 0);
  const B = bucket(rows), grain = B.grain;
  const title = 'Store sales by ' + grain + ', with the email and SMS part';
  if (m.tw.error) { const c = card({ title, sub: 'How much of store sales came from email and SMS, ' + grain + ' by ' + grain + '.' }); c.append(stateBox({ kind: 'error', title: 'Triple Whale did not answer', text: m.tw.error })); return c; }
  if (!any) { const c = card({ title, sub: 'How much of store sales came from email and SMS, ' + grain + ' by ' + grain + '.' }); c.append(stateBox({ kind: 'empty', title: 'No email or SMS sales', text: 'No email or SMS sales came through for these dates.' })); return c; }
  const best = B.rows.filter(r => ok(r.email)).sort((a, b) => b.email - a.email)[0];
  const label = r => (grain === 'day' ? shortDay(r.date) : 'Week of ' + shortDay(r.date));
  const answer = (ok(m.share.value) ? pct(m.share.value) + ' of store sales came from email and SMS. ' : '') + (best ? 'Biggest ' + grain + ': ' + label(best) + ', ' + money(best.email) + (ok(best.share) ? ', ' + pct(best.share, 0) + ' of the store' : '') + '.' : '');
  const points = B.rows.map(r => {
    const e = ok(r.email) ? Math.max(0, +r.email) : 0, st = ok(r.store) ? +r.store : null;
    const inside = st != null ? Math.min(e, st) : e;
    return { label: grain === 'day' ? shortDay(r.date).replace(/^\w+ /, '') : shortDay(r.date), sub: grain === 'day' && (r === B.rows[0] || r.date.slice(8) === '01') ? MON[+r.date.slice(5, 7) - 1] : null,
      parts: { email: inside, rest: st != null ? Math.max(0, st - inside) : 0 },
      tip: { t: grain === 'day' ? DOW[dowOf(r.date)] + ', ' + shortDay(r.date) : 'Week of ' + shortDay(r.date) + (r.days < 7 ? ', ' + r.days + ' days' : ''), v: 'Email and SMS ' + money(r.email),
        s: st != null ? 'Store ' + money(st) + (ok(r.share) ? ', ' + pct(r.share) + ' from email and SMS' : '') : 'Store sales did not load' } };
  });
  const series = [{ id: 'email', label: "Email and SMS, Klaviyo's credit", color: C.email }, { id: 'rest', label: 'Rest of store sales', color: C.rest }];
  const split = grain === 'day' ? splitDays(m) : null, sMap = new Map((split || []).map(r => [r.date, r]));
  const table = { cols: [{ key: 'date', label: grain === 'day' ? 'Day' : 'Week of', fmt: v => shortDay(v), keep: true }, { key: 'store', label: 'Store sales', num: true, fmt: money }, { key: 'email', label: 'Email and SMS', num: true, fmt: money, keep: true },
      { key: 'share', label: 'Share', num: true, fmt: v => pct(v) }].concat(split ? [{ key: 'campaigns', label: 'Campaigns', num: true, fmt: money }, { key: 'flows', label: 'Flows', num: true, fmt: money }] : []),
    rows: B.rows.map(r => ({ ...r, campaigns: sMap.has(r.date) ? sMap.get(r.date).campaigns : null, flows: sMap.has(r.date) ? sMap.get(r.date).flows : null })) };
  const c = card({ title, sub: 'How much of store sales came from email and SMS, ' + grain + ' by ' + grain + '.', answer, cls: 'em7-main',
    how: { text: 'Each bar is store sales for the ' + grain + '. The email and SMS part is Klaviyo’s credit for sales after an email or text, read through Triple Whale, on the day of the order, and never more than the store sold that ' + grain + '. Share is that part over store sales.', limits: 'Klaviyo credits a sale within its own window after an email or text, so the same order can also be claimed by an ad channel.' } });
  c.append(withTable(stackBars({ series, points, axis: short, height: isPhone() ? 200 : 260, label: title }), table));
  if (d.store && d.store.state === 'error') put(c, note('Store sales by day did not load: ' + (d.store.stateNote || 'the store read failed') + '. The email part still shows.', true));
  return c;
}

/** Campaigns or flows, email or SMS: two splits of the same sales in one card (DESIGN 5i, splitRows). */
function splitCard(ctx, d, camps) {
  const m = d.model, sp = m.split;
  const [em, sms] = m.channels.length ? m.channels : [null, null];
  const chOk = !m.klaviyo.error && em && (ok(em.sales) || ok(sms.sales));
  const chTot = chOk ? (em.sales || 0) + (sms.sales || 0) : 0;
  const words = [];
  if (sp) words.push(sp.flows >= sp.campaigns ? 'Flows made ' + pct(sp.flows / (sp.campaigns + sp.flows), 0) + ', without anyone sending.' : 'Campaigns made ' + pct(sp.campaigns / (sp.campaigns + sp.flows), 0) + ', so sales lean on the sends.');
  if (chOk) words.push(sms.sales > 0 ? 'Texts made ' + pct(sms.sales / chTot, 0) + ', ' + money(sms.sales) + '.' : 'No text sales in these dates.');
  const c = card({ title: 'Campaigns vs flows', sub: 'Sales from one-off campaigns against sales from automatic flows.', answer: words.join(' ') || null });
  if (!sp && !chOk) {
    c.append(m.klaviyo.error ? notConnected(m.klaviyo, 'where the sales came from') : stateBox({ kind: 'empty', title: 'Not split', text: 'Neither Triple Whale nor Klaviyo split these dates into campaigns and flows, or email and SMS.' }));
    return c;
  }
  const sends = camps && !camps.error ? camps.sent.length : null;
  const rate = r => (ok(r.sent) && r.sent > 0 && ok(r.clicked) ? pct(r.clicked / r.sent) + ' clicked' : null);
  const line = r => [ok(r.orders) ? plural(r.orders, 'order', 'orders') : null, rate(r)].filter(Boolean).join(', ');
  const rows = [
    sp ? { title: 'Campaigns or flows', fmt: money, parts: [
      { label: 'Campaigns', value: sp.campaigns, color: C.ink, more: 'by the day of the order' },
      { label: 'Flows', value: sp.flows, color: C.rest, more: 'running on their own' }] } : null,
    chOk && chTot > 0 ? { title: 'Email or SMS', fmt: money, parts: [
      { label: 'Email', value: em.sales || 0, color: C.email, more: line(em) }, { label: 'SMS', value: sms.sales || 0, color: C.rest, more: line(sms) }] } : null].filter(Boolean);
  const sp7 = splitRows(rows);
  /* each legend line carries the dollars and the detail ("Campaigns 50%, $9,662, 3 sends") and is the thing to press */
  sp7.querySelectorAll('.l7-splitw').forEach((wrap, ri) => {
    const r = rows[ri], key = wrap.querySelector('.l7-key'), sum = r.parts.reduce((a, x) => a + (+x.value || 0), 0) || 1;
    if (!key) return;
    key.classList.add('em7-skey');
    key.replaceChildren(...r.parts.map(x => {
      const share = Math.round(((+x.value || 0) / sum) * 100) + '%';
      const words = [share, money(x.value), x.more].filter(Boolean).join(', ');
      return h('button', { type: 'button', class: 'em7-sk', onclick: () => metricPop({ title: x.label, value: money(x.value), rows: [['Share', share]].concat(x.more ? [['Detail', x.more]] : []), text: r.title + '.' }), 'aria-label': x.label + ' ' + words + '. Open the detail' },
        h('i', { style: 'background:' + x.color }), h('span', null, h('b', null, x.label), ' ' + words));
    }));
  });
  c.append(sp7);
  if (!chOk && m.klaviyo.error) put(c, note('Email against SMS is not shown: ' + (m.klaviyo.noKey ? 'Klaviyo is not connected.' : 'Klaviyo did not answer.'), true));
  put(c, note((sp ? BY_ORDER_DAY + (sp.by === 'klaviyo' ? ' ' + sp.note + '.' : '') + ' ' : '') + (chOk ? 'Email against SMS: Klaviyo counts these, by the day of the order in its time zone.' : '')));
  return c;
}

function bestSends(ctx, camps) {
  const c = card({ title: 'Top campaigns', cls: 'em7-rk', sub: 'The campaigns that sold the most in these dates.' });
  if (!camps) return null;
  if (camps.error) { c.append(notConnected(camps, 'sends', ctx.brand)); return c; }
  const read = camps.sent.filter(r => !r.notRead && ok(r.sales)).sort((a, b) => b.sales - a.sales);
  if (!read.length) { c.append(stateBox({ kind: 'empty', title: camps.sent.length ? 'No results yet' : 'No sends', text: camps.sent.length ? 'Klaviyo has not returned results for these sends.' : 'No campaign went out in these dates. Pick a longer range.' })); return c; }
  const top = read.slice(0, 5), all = read.reduce((a, r) => a + r.sales, 0);
  /* no per-send total on Overview (review 12-06): the page's one campaign figure is the order-day split */
  c.append(h('p', { class: 'l7-ans' }, (top[0].subject || top[0].name) + ' sold the most, ' + money(top[0].sales) + ', counted to the send.'));
  c.append(withTable(rankBars({ label: 'Best sends by sales', onPick: r => openSendV7(r.row, ctx.brand), rows: top.map(r => {
    return { row: r, label: r.subject || r.name, sub: whenText(r) + (ok(r.recipients) ? ', sent to ' + count(r.recipients) : ''),
      value: r.sales, valueText: money(r.sales), chip: r.channel === 'sms' ? h('span', { class: 'em7-tag' }, 'Text') : null,
      tip: { t: r.subject || r.name, v: money(r.sales) + ", Klaviyo's count", s: (ok(r.orders) ? count(r.orders) + ' orders. ' : '') + 'Press to see the email.' } };
  }) }), { cols: [{ key: 'name', label: 'Send' }, { key: 'sent', label: 'Sent', fmt: (v, r) => whenText(r) }, { key: 'recipients', label: 'Sent to', num: true, fmt: count }, { key: 'sales', label: 'Sales', num: true, fmt: money, keep: true }], rows: top.map(r => ({ ...r, name: r.subject || r.name })) }));
  c.append(h('div', { class: 'em7-foot' }, btn('Every send', { onClick: () => goTab('campaigns'), icon: 'chevron-right' })));
  return c;
}

/** The pill for a flows card: none when the read covers the date bar's dates (the chip bar says them), else Klaviyo's
    last 90 days (the read for the dates failed and the page fell back). */
export const flowsWin = flows => (flows && flows.range ? null : "Klaviyo's last 90 days");
/** "switched off since Nov 3" / "a draft since Oct 2": a flow that is not live, with Klaviyo's last change date. */
/* Klaviyo gives no date a flow was switched off, only when it was last edited (review 12-06), so it says that */
export const offWords = r => (r.status === 'manual' ? 'switched off' : r.status === 'draft' ? 'a draft' : 'not live') + (r.updated ? ' (last edited ' + shortDay(r.updated) + ')' : '');
function earningFlows(flows, ctx) {
  const c = card({ title: 'Top flows', win: flowsWin(flows), cls: 'em7-rk', sub: 'The live flows that sold the most.' });
  if (!flows) return null;
  if (flows.error) { c.append(notConnected(flows, 'flows', ctx && ctx.brand)); return c; }
  const tf = topFlows(flows.rows);
  if (!tf.bars.length) { c.append(stateBox({ kind: 'empty', title: 'No flow sales', text: flows.failed ? 'Klaviyo did not return flow results.' : 'No flow made a sale in these dates.' })); return c; }
  /* live flows only in the ranking; one that is off now but sold in these dates is said apart, with since when */
  const top = tf.live;
  if (top.length) {
    c.append(h('p', { class: 'l7-ans' }, top[0].name + ' made ' + pct(top[0].share, 0) + ' of ' + money(tf.total) + ' from flows.'));
    c.append(withTable(rankBars({ label: 'Live flows by sales', onPick: r => openFlowV7(r.row), rows: top.map(r => ({ row: r, label: r.name,
      sub: 'Live' + (ok(r.per_message) ? ', ' + cents(r.per_message) + ' per person sent' : ''), value: r.sales, valueText: money(r.sales),
      tip: { t: r.name, v: money(r.sales), s: pct(r.share, 0) + ' of flow sales. Press to see its messages.' } })) }), { cols: [{ key: 'name', label: 'Flow' }, { key: 'sales', label: 'Sales', num: true, fmt: money, keep: true }, { key: 'share', label: 'Share', num: true, fmt: v => pct(v, 0) }, { key: 'per_message', label: 'Per person sent', num: true, fmt: cents }], rows: top }));
  } else c.append(stateBox({ kind: 'empty', title: 'No live flow made a sale', text: 'Every flow that sold in these dates is off now.' }));
  if (tf.off.length) {
    const o = tf.off.slice(0, 3);
    put(c, note('Off now but sold in these dates: ' + o.map(r => r.name + ', ' + offWords(r) + ', ' + money(r.sales)).join('; ') + (tf.off.length > 3 ? '; and ' + (tf.off.length - 3) + ' more' : '') + '.'));
  }
  if (tf.gone) put(c, note(plural(tf.gone.count, 'flow Klaviyo no longer lists', 'flows Klaviyo no longer lists') + ' made ' + money(tf.gone.sales) + '. It is in the flow total, not in the list.'));
  c.append(h('div', { class: 'em7-foot' }, btn('Every flow', { onClick: () => goTab('flows'), icon: 'chevron-right' })));
  return c;
}

const upWhen = u => (u.send_local ? DOW[dowOf(u.send_local)] + ', ' + shortDay(u.send_local.slice(0, 10)) + ', ' + timeText(u.send_local) : 'No time set');
const upRows = list => h('ul', { class: 'em7-list' }, list.map(u => h('li', null,
  h('span', { class: 'em7-when' }, upWhen(u)),
  h('span', { class: 'em7-what' }, h('b', null, u.subject || u.name), h('small', null, h('span', null, u.channel === 'sms' ? 'Text' : 'Email'), h('span', { class: 'l7-state em7-pill' }, String(u.status || 'Draft')))),
  h('a', { class: 'em7-open', href: klaviyoCampaign(u.id), target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Open ' + (u.subject || u.name) + ' in Klaviyo' }, ic('external')))));
/** The five core flows as a two-column list: the name, its state on the right, Open in Klaviyo on every row. */
const coreList = core => h('ul', { class: 'em7-core' }, core.map(x => h('li', null,
  h('span', { class: 'em7-cn' }, x.label),
  flowChip(x.flow),
  h('a', { class: 'em7-open', href: x.flow ? klaviyoFlow(x.flow.id) : 'https://www.klaviyo.com/flows', target: '_blank', rel: 'noopener noreferrer', 'aria-label': (x.flow ? 'Open ' + x.flow.name : 'Build ' + x.label) + ' in Klaviyo' }, ic('external')))));

/** What to send next, as the AI card: each suggestion with its reason in numbers. Klaviyo is read only here, so a
    suggestion has Why and no Yes; the change is made in Klaviyo. A suggested day that differs from what is already
    scheduled says so. */
function nextCard(ctx, d, camps, flows) {
  const moves = [];
  const reads = [];
  if (camps && !camps.error) {
    reads.push('Klaviyo sends from the last 90 days');
    const all = camps.all || camps.sent;
    const last = all.filter(r => r.sent).sort((a, b) => String(b.send_local || b.sent).localeCompare(String(a.send_local || a.sent)))[0];
    const ago = last && d.today ? Math.round((Date.parse(d.today + 'T12:00:00Z') - Date.parse(last.sent + 'T12:00:00Z')) / 864e5) : null;
    const up = comingOf(camps, d.brandTz, d.now || Date.now()).future;
    const s = sendSlots(all), slot = s.best;
    if (slot && slot.n >= SLOT_MIN) {
      const name = slotName(s, slot);
      const dayOf = u => [1, 2, 3, 4, 5, 6, 0].indexOf(dowOf(u.send_local)), slotOfU = u => slotOf(hourOf(u.send_local));
      const clash = up.length && !up.some(u => dayOf(u) === slot.ri && slotOfU(u) === slot.ci);
      /* one time per day: an email and its text five minutes apart read as one send time */
      const byDay = new Map();
      for (const u of up) { const k = u.send_local.slice(0, 10); if (!byDay.has(k)) byDay.set(k, DAYNAME[dowOf(u.send_local)] + ' at ' + timeText(u.send_local)); }
      const same = [...byDay.values()].slice(0, 2);
      moves.push({ id: 'slot', kind: 'Timing', title: 'Send next on a ' + name,
        reason: name.charAt(0).toUpperCase() + name.slice(1) + ' sends sold ' + money(slot.v) + ' each on average, from ' + slot.n + ' sends.' +
          (clash ? ' The next ' + (up.length === 1 ? 'scheduled send goes' : 'scheduled sends go') + ' out ' + same.join(' and ') + ', so move one or add a ' + DAYNAME[[1, 2, 3, 4, 5, 6, 0][slot.ri]] + ' send.' : up.length ? ' The next scheduled send is already then.' : ''),
        canAct: false, open: up.length ? ['Open in Klaviyo', klaviyoCampaign(up[0].id)] : ['Open in Klaviyo', 'https://www.klaviyo.com/campaigns'],
        onWhy: () => metricPop({ title: 'Why a ' + name, value: money(slot.v) + ' a send', win: 'Last 90 days of sends', rows: s.filled.slice(0, 5).map(x => [slotName(s, x) + ', ' + x.n + (x.n === 1 ? ' send' : ' sends'), money(x.v)]),
          text: 'Average Klaviyo sales per send by the day and time each send went out, in the store’s time zone. It is when the send went out, not when people bought.' + (clash ? ' Scheduled: ' + same.join(', ') + '.' : ''), actions: [extLink('Open in Klaviyo', up.length ? klaviyoCampaign(up[0].id) : 'https://www.klaviyo.com/campaigns')] }) });
    }
    if (ago != null && ago >= 7) moves.push({ id: 'gap', kind: 'Campaign', title: 'Send a campaign this week', reason: 'It has been ' + ago + ' days without a campaign. The last one, ' + (last.subject || last.name) + ', sold ' + (last.notRead ? 'an amount Klaviyo did not return' : money(last.sales)) + '.', canAct: false, open: ['Open in Klaviyo', 'https://www.klaviyo.com/campaigns'],
      onWhy: () => metricPop({ title: 'Days since the last campaign', value: String(ago), text: 'Counted from the day the last campaign went out, in the store’s time zone.', actions: [extLink('Open in Klaviyo', 'https://www.klaviyo.com/campaigns')] }) });
  }
  if (flows && !flows.error) {
    reads.push('the five core flows');
    /* a flow that exists but is off is one switch away, so it comes before one that has to be built */
    const gap = flows.core.filter(x => !x.flow || x.flow.status !== 'live').sort((a, b) => !!b.flow - !!a.flow)[0];
    if (gap) moves.push({ id: 'flow', kind: 'Flow', title: (gap.flow ? 'Switch on ' : 'Build a ') + gap.label + (gap.flow ? '' : ' flow'),
      reason: gap.flow ? gap.flow.name + ' is ' + (gap.flow.status === 'manual' ? 'switched off' : 'a draft') + '. A live flow sells every day without a send.' : 'There is no ' + gap.label.toLowerCase() + ' flow. A live flow sells every day without a send.', canAct: false, open: [gap.flow ? 'Open in Klaviyo' : 'Build in Klaviyo', gap.flow ? klaviyoFlow(gap.flow.id) : 'https://www.klaviyo.com/flows'],
      onWhy: () => metricPop({ title: gap.label, value: gap.flow ? (gap.flow.status === 'manual' ? 'Off' : 'Draft') : 'Missing', text: 'One of the five flows every store needs. Switch it on or build it in Klaviyo. Nothing here changes Klaviyo.', actions: [extLink('Open in Klaviyo', gap.flow ? klaviyoFlow(gap.flow.id) : 'https://www.klaviyo.com/flows')] }) });
  }
  const head = moves.length ? h('div', null, h('p', { class: 'em7-aihead' }, 'What to send next')) : null;
  const el = aiCard({ moves: moves.slice(0, 3), head, read: reads.length ? 'Read ' + reads.join(' and ') + '. Changes are made in Klaviyo.' : null,
    none: camps && camps.error ? 'Klaviyo did not answer, so there is nothing to suggest yet.' : 'Nothing to suggest right now: the core flows are live and the sends are regular.' });
  el.classList.add('em7-next');
  /* every move is Why only (Klaviyo is read only here), so the progress pips would never fill: take them out */
  el.querySelectorAll('.l7-pips').forEach(x => x.remove());
  const shown = moves.slice(0, 3);
  el.querySelectorAll('.l7-move').forEach((row, i) => { const o = shown[i] && shown[i].open; const acts = row.querySelector('.l7-acts'); if (o && acts) acts.append(extLink(o[0], o[1])); });
  return el;
}

/** The sends still to go out, by the store's clock: { future, stuck, stale, undated } (v7-model upcomingSplit). */
export const comingOf = (camps, tz, now = Date.now()) => upcomingSplit(camps && !camps.error ? camps.upcoming || [] : [], nowLocal(tz || 'America/Chicago', now));
/** A send Klaviyo still calls Sending after its time: a problem, said in words. */
const stuckNote = list => (list.length ? note(list.map(u => '"' + (u.subject || u.name) + '" was set for ' + upWhen(u) + ' and Klaviyo still says Sending.').join(' ') + ' Check it in Klaviyo.', true) : null);
/** What is scheduled in Klaviyo (future send times only), and the five core flows. */
function scheduledCard(d, camps, flows) {
  if (!camps && !flows) return null;
  const U = comingOf(camps, d.brandTz, d.now || Date.now());
  const up = U.future;
  const c = card({ title: 'Coming up', answer: camps && !camps.error ? (up.length ? up.length + (up.length === 1 ? ' send is' : ' sends are') + ' scheduled.' : 'Nothing is scheduled.') : null });
  if (camps && camps.error) c.append(notConnected(camps, 'scheduled sends'));
  else if (camps) { c.append(up.length ? upRows(up.slice(0, 4)) : h('p', { class: 'em7-quiet' }, 'The calendar shows what went out and when.')); put(c, stuckNote(U.stuck)); }
  if (flows && !flows.error) {
    const live = flows.core.filter(x => x.flow && x.flow.status === 'live').length;
    c.append(h('h3', { class: 'em7-h3' }, 'Core flows: ' + live + ' of ' + flows.core.length + ' live'), coreList(flows.core));
  } else if (flows && flows.error) c.append(notConnected(flows, 'flows'));
  c.append(h('div', { class: 'em7-foot' }, btn('Send calendar', { onClick: () => goTab('calendar'), icon: 'calendar' })));
  return c;
}

/* ---------- Campaigns ---------- */
/** Sales as a number with a short bar after it, the best one in ember (the same on Campaigns and Flows). */
const inlineBar = (v, top, best) => (ok(v) && v > 0 && top > 0 ? h('span', { class: 'em7-ib' + (best ? ' best' : '') }, h('span', { class: 'em7-ib-v' }, money(v)), h('span', { class: 'em7-ib-t', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.max(2, Math.round((v / top) * 100)) + '%' }))) : money(v));
/* Campaigns (audit 12-06, walkthrough "wants to SEE the emails"): sales per send as a chart first, the newest sends as
   pictures of the email itself, then every send as a table with the lists it went to; what is coming up below. The
   total is Klaviyo's count per send, the same number the Overview's Campaigns line shows. */
export function campaignsV7(root, ctx, d) {
  styles();
  const m = d.model;
  if (m.error) { root.replaceChildren(page((() => { const c = card({ title: 'Every campaign', sub: 'Every campaign sent in these dates, newest first.' }); c.append(notConnected(m, 'sends', ctx.brand)); return c; })())); return; }
  const names = audienceNames(d.aud);
  const series = sendSeries(m.sent).map(r => ({ ...r, lists: listText(r.audiences, names) }));
  const open = r => openSendV7(r, ctx.brand);
  const read = series.filter(r => ok(r.value));
  const best = read.slice().sort((a, b) => b.value - a.value)[0];
  const tot = ok(m.totals.second) ? m.totals.second : null;
  const chart = series.length ? salesChart(series, open, best, ctx) : null;
  const pics = series.length ? sendPictures(series.slice().reverse().slice(0, 8), open, ctx.brand) : null;
  const every = card({ title: 'Every campaign', cls: 'em7-main', sub: 'Every campaign sent in these dates, newest first, with who opened, clicked and bought.',
    answer: series.length ? count(series.length) + (series.length === 1 ? ' send' : ' sends') + (tot != null ? ' made ' + money(tot) + ", Klaviyo's count." : '.') : null });
  every.append(series.length ? sendTable(series.slice().reverse(), open, best) : stateBox({ kind: 'empty', title: 'No sends', text: 'No campaign went out in these dates. Pick a longer range to see earlier sends.' }));
  put(every, note(m.reason, true));
  if (series.length) put(every, note(BY_SEND));
  if (!m.covered && m.coverFrom) put(every, note(m.coverWhy === 'cap' ? 'Klaviyo lists the newest 60 sends: sends before ' + shortDay(m.coverFrom) + ' are not shown.' : 'Klaviyo keeps 90 days of send results: results before ' + shortDay(m.coverFrom) + ' are incomplete.'));
  const U = upcomingSplit(m.upcoming, nowLocal((ctx.brand && ctx.brand.tz) || 'America/Chicago'));
  root.replaceChildren(page(chart, pics, every, U.future.length || U.stuck.length ? comingCard(U) : null));
}
/** Sales per send, oldest first, one column each (the best in ember); a press opens the email. */
function salesChart(series, open, best, ctx) {
  const c = card({ title: 'Sales per send', answer: best ? (best.subject || best.name) + ' sold the most: ' + money(best.value) + ' on ' + shortDay(best.sent) + '.' : 'Klaviyo has not returned results for these sends yet.' });
  const points = series.map(r => ({ label: shortDay(r.sent), value: ok(r.value) ? r.value : 0, row: r,
    tip: { t: r.subject || r.name, v: r.notRead ? 'Not read' : money(r.value), s: whenText(r) + (r.lists ? ', to ' + r.lists : '') + '. Press to see the email.' } }));
  c.append(withTable(barChart({ points, axis: short, best: false, bestAt: best ? series.indexOf(best) : null, bestLabel: 'Best send', height: isPhone() ? 180 : 220, onPick: (i, p) => open(p.row) }),
    { cols: [{ key: 'name', label: 'Send' }, { key: 'sent', label: 'Sent', fmt: (v, r) => whenText(r) }, { key: 'value', label: 'Sales', num: true, fmt: (v, r) => (r.notRead ? 'Not read' : money(v)), keep: true }], rows: series.map(r => ({ ...r, name: r.subject || r.name })) }));
  return c;
}
/** The newest sends as small pictures of the email itself (read one or two at a time, each kept 30 days by the worker).
    A text shows its words. A press opens the send. */
function sendPictures(rows, open, brand) {
  const c = card({ title: 'The newest sends', answer: 'What went out, as people saw it. Press one to open it.' });
  const box = h('div', { class: 'em7-pics' });
  const slots = rows.map(r => {
    const stage = h('div', { class: 'em7-pic-s' }, skeleton7('line'));
    const el = h('button', { type: 'button', class: 'em7-pic', onclick: () => open(r), 'aria-label': (r.subject || r.name) + ', ' + (r.notRead ? 'results not read' : money(r.sales)) + '. Open the email' },
      stage, h('span', { class: 'em7-pic-t' }, h('b', null, r.subject || r.name), h('small', null, whenText(r) + (r.lists ? ', ' + r.lists : '')), h('span', { class: 'em7-pic-v' }, r.notRead ? 'Not read' : money(r.sales))));
    return { r, stage, el };
  });
  box.append(...slots.map(x => x.el));
  c.append(box);
  if (brand) {
    let i = 0;
    const next = () => {
      const x = slots[i++];
      if (!x) return;
      messageFor(brand, x.r.message_id || x.r.id).then(res => {
        const msg = res && res.data;
        if (!msg || res.error) x.stage.replaceChildren(h('span', { class: 'em7-quiet' }, 'No picture from Klaviyo'));
        else if (msg.html && x.r.channel !== 'sms') x.stage.replaceChildren(h('iframe', { class: 'em7-pic-f', title: 'The email: ' + (x.r.subject || x.r.name), sandbox: FRAME_SANDBOX, referrerpolicy: 'no-referrer', tabindex: '-1', 'aria-hidden': 'true', srcdoc: safeDoc(msg.html) }));
        else x.stage.replaceChildren(h('span', { class: 'em7-pic-sms' }, msg.text || 'No text'));
      }).catch(() => x.stage.replaceChildren(h('span', { class: 'em7-quiet' }, 'No picture from Klaviyo'))).finally(next);
    };
    next(); next();
  }
  return c;
}
function comingCard(U) {
  const c = card({ title: 'Coming up', answer: U.future.length ? U.future.length + (U.future.length === 1 ? ' send is' : ' sends are') + ' scheduled in Klaviyo.' : 'Nothing is scheduled.' });
  if (U.future.length) c.append(upRows(U.future.slice(0, 8)));
  put(c, stuckNote(U.stuck));
  return c;
}
const textTag = () => h('span', { class: 'em7-tag' }, 'Text');
function sendTable(rows, open, best = null) {
  const top = best && ok(best.value) ? best.value : 0;
  return table7({ onRow: r => open(r), sortKey: 'sent', sortDir: 'desc', cols: [
    { key: 'name', label: 'Send', keep: true, title: r => r.subject || r.name, fmt: (v, r) => (r.channel === 'sms' ? h('span', { class: 'em7-fname' }, h('span', null, r.subject || r.name), textTag()) : r.subject || r.name) },
    { key: 'sent', label: 'Sent', fmt: (v, r) => whenText(r), drop: true },
    { key: 'lists', label: 'Sent to lists', fmt: v => v || 'Not named', drop: true },
    { key: 'recipients', label: 'Sent to', num: true, fmt: count },
    { key: 'open_rate', label: 'Opened', num: true, fmt: (v, r) => (r.channel === 'sms' ? h('span', { title: 'Texts have no opens', 'aria-label': 'Texts have no opens' }, '-') : pct(v)), shade: 'high', shadeBy: r => (r.channel === 'sms' ? null : r.open_rate) }, /* emails only: texts have no opens, and a text's click rate is not on the same scale */
    { key: 'click_rate', label: 'Clicked', num: true, fmt: v => pct(v, 2), shade: 'high', shadeBy: r => (r.channel === 'sms' ? null : r.click_rate) },
    { key: 'orders', label: 'Orders', num: true, fmt: count },
    { key: 'sales', label: 'Sales', num: true, fmt: (v, r) => (r.notRead ? 'Not read' : inlineBar(v, top, best && r.id === best.id)), keep: true }], rows });
}

/* ---------- Flows ---------- */
/* Flows (audit 12-06): the date bar's dates, a chart first (what each flow sold), then the live flows as a table, the
   flows that are off folded under it, and the core flows that are not live above it, one line each. */
export function flowsV7(root, ctx, d) {
  styles();
  const m = d.model;
  const FW = flowsWin(m);
  if (m.error) { const c = card({ title: 'Every flow', win: FW, sub: 'Every flow, live or off, and what it sold.' }); c.append(notConnected(m, 'flows', ctx.brand)); root.replaceChildren(page(c)); return; }
  const fb = flowBars(m.rows), named = m.rows.filter(r => !r.unnamed);
  const liveRows = named.filter(r => r.status === 'live'), offRows = named.filter(r => r.status !== 'live');
  const top = fb.bars.length ? fb.bars[0].sales : 0;
  const bar = (v, r) => inlineBar(v, top, fb.bars.length && r.id === fb.bars[0].id);
  /* the chart first: each flow that sold, biggest first; off flows carry their state */
  const chart = card({ title: 'Sales by flow', win: FW, cls: 'em7-main', answer: fb.bars.length ? money(fb.total) + ' from ' + plural(fb.bars.length + (fb.gone ? fb.gone.count : 0), 'flow', 'flows') + '. ' + fb.bars[0].name + ' made ' + pct(fb.bars[0].share, 0) + ' of it.' : null });
  if (fb.bars.length) chart.append(rankBars({ label: 'Flows by sales', onPick: r => openFlowV7(r.row, ctx.brand), rows: fb.bars.slice(0, 8).map(r => ({ row: r, label: r.name,
    sub: (r.status === 'live' ? 'Live' : offWords(r).replace(/^./, c => c.toUpperCase())) + (ok(r.per_message) ? ', ' + cents(r.per_message) + ' per person sent' : ''),
    value: r.sales, valueText: money(r.sales), chip: r.status !== 'live' ? flowChip(r) : null,
    tip: { t: r.name, v: money(r.sales), s: pct(r.share, 0) + ' of flow sales. Press to see its messages.' } })) }));
  else chart.append(stateBox({ kind: 'empty', title: 'No flow sales', text: m.failed ? 'Klaviyo did not return flow results.' : 'No flow made a sale in these dates.' }));
  if (fb.gone) put(chart, note(plural(fb.gone.count, 'flow Klaviyo no longer lists', 'flows Klaviyo no longer lists') + ' made ' + money(fb.gone.sales) + '. It is in the total, not in the list.'));
  if (m.fallback) put(chart, note(m.fallback + '.', true));
  put(chart, note(m.reason, true));
  /* the five flows every store needs are a mark in the table, not a second list */
  const coreIds = new Map(m.core.filter(x => x.flow).map(x => [x.flow.id, x.label]));
  const nameCol = (v, r) => (coreIds.has(r.id) ? h('span', { class: 'em7-fname' }, h('span', null, v), h('span', { class: 'em7-tag core', title: 'One of the five flows every store needs: ' + coreIds.get(r.id) }, 'Core')) : v);
  const cols = [
    { key: 'name', label: 'Flow', keep: true, fmt: nameCol, title: r => r.name }, { key: 'status', label: 'Status', fmt: (v, r) => flowChip(r), keep: true },
    { key: 'sales', label: 'Sales', num: true, fmt: bar, keep: true }, { key: 'recipients', label: 'Sent to', num: true, fmt: count }, { key: 'click_rate', label: 'Clicked', num: true, fmt: v => pct(v, 2) },
    { key: 'orders', label: 'Orders', num: true, fmt: count }, { key: 'per_message', label: 'Per person sent', num: true, fmt: cents }];
  const live = card({ title: 'Live flows', win: FW, answer: liveRows.length ? plural(liveRows.length, 'flow is', 'flows are') + ' live.' + (offRows.length ? ' ' + plural(offRows.length, 'more is', 'more are') + ' off or a draft, folded below.' : '') : 'No flow is live.' });
  /* what is missing from the five sits above the table as one line each: a flow that is off or not built, with its
     Klaviyo link */
  const gaps = m.core.filter(x => !x.flow || x.flow.status !== 'live').sort((a, b) => !!b.flow - !!a.flow);
  if (gaps.length) live.append(h('ul', { class: 'em7-gaps', 'aria-label': 'Core flows that are not live' }, gaps.map(x => h('li', null,
    h('span', { class: 'em7-gt' }, h('b', null, x.flow ? x.label + ' is ' + offWords(x.flow) : 'No ' + x.label.toLowerCase() + ' flow'),
      h('small', null, x.flow ? x.flow.name + '. A live flow sells every day without a send.' : 'One of the five flows every store needs.')),
    extLink(x.flow ? 'Open in Klaviyo' : 'Build in Klaviyo', x.flow ? klaviyoFlow(x.flow.id) : 'https://www.klaviyo.com/flows')))));
  if (!named.length) live.append(stateBox({ kind: 'empty', title: 'No flows', text: 'Klaviyo has no flows for this brand.' }));
  else if (liveRows.length) live.append(h('div', { class: 'em7-ftbl' }, table7({ onRow: r => openFlowV7(r, ctx.brand), sortKey: 'sales', sortDir: 'desc', rows: liveRows, cols })));
  if (offRows.length) live.append(h('details', { class: 'em7-fold' }, h('summary', null, 'Off and draft flows (' + offRows.length + ')'),
    h('div', { class: 'em7-ftbl' }, table7({ onRow: r => openFlowV7(r, ctx.brand), sortKey: 'sales', sortDir: 'desc', rows: offRows, cols }))));
  if (!gaps.length) put(live, note('All ' + m.core.length + ' core flows are live.'));
  root.replaceChildren(page(chart, live));
}
let BRAND = null;
/** A flow's sheet: its numbers, then its messages (read on open), and Open in Klaviyo. */
export function openFlowV7(r, brand = BRAND) {
  styles();
  const msgs = h('div', { class: 'em7-msgs' }, skeleton7('rows', { n: 3 }));
  const body = h('div', { class: 'em7-flow' },
    statGrid([{ label: 'Sales', value: money(r.sales), src: 'klaviyo' }, { label: 'Status', value: flowChip(r) },
      { label: 'Sent to', value: count(r.recipients) }, { label: 'Sales per person sent', value: cents(r.per_message) }, { label: 'Opened', value: pct(r.open_rate) }, { label: 'Clicked', value: pct(r.click_rate, 2) }]),
    h('h3', { class: 'em7-h3' }, 'Its messages'), msgs, h('div', { class: 'em7-foot' }, extLink('Open in Klaviyo', klaviyoFlow(r.id))));
  sheet7({ title: r.name, body, wide: true });
  if (!brand) { msgs.replaceChildren(h('p', { class: 'em7-quiet' }, 'Open the Flows tab to see its messages.')); return; }
  klaviyoFor(brand, 'flow', { id: r.id }).then(res => {
    const list = res.error ? null : flowMessages(res.data);
    if (!list) { msgs.replaceChildren(note('Klaviyo did not return the messages: ' + res.error + '.', true)); return; }
    if (!list.length) { msgs.replaceChildren(h('p', { class: 'em7-quiet' }, 'This flow has no messages with results.')); return; }
    msgs.replaceChildren(table7({ density: 'compact', rows: list, cols: [{ key: 'name', label: 'Message', fmt: (v, x) => x.subject || x.name }, { key: 'recipients', label: 'Sent to', num: true, fmt: count },
      { key: 'click_rate', label: 'Clicked', num: true, fmt: v => pct(v, 2) }, { key: 'sales', label: 'Sales', num: true, fmt: money, keep: true }] }));
  });
}

/* ---------- Calendar ---------- */
export function calendarV7(root, ctx, d, { month, onMonth, klaviyoLink }) {
  styles();
  const tz = (ctx.brand && ctx.brand.tz) || 'America/Chicago';
  const cal = calendarModel({ camps: d.camps, tz, month, today: d.today, now: nowLocal(tz) });
  if (cal.error) { const c = card({ title: 'Send calendar', sub: 'What went out and what is coming, day by day.' }); c.append(notConnected(cal, 'scheduled and past sends', ctx.brand)); root.replaceChildren(page(c)); return; }
  const prev = addMonths(month, -1), next = addMonths(month, 1);
  const open = r => openSendV7(r, ctx.brand);
  const head = h('div', { class: 'em7-mnav' },
    btn(null, { kind: 'ico', icon: 'chevron-left', aria: 'Previous month', disabled: prev < cal.first, onClick: () => onMonth(prev) }),
    h('h2', { class: 'em7-mon' }, cal.label),
    btn(null, { kind: 'ico', icon: 'chevron-right', aria: 'Next month', disabled: next > cal.last, onClick: () => onMonth(next) }),
    monthOf(d.today) !== month ? btn('This month', { onClick: () => onMonth(monthOf(d.today)) }) : null);
  const answer = cal.count ? count(cal.count) + (cal.count === 1 ? ' send' : ' sends') + ' went out' + (cal.total != null ? ' and made ' + money(cal.total) + ", Klaviyo's count" : '') + '.' + (cal.upcomingCount ? ' ' + cal.upcomingCount + ' more scheduled.' : '') : 'Nothing went out in ' + cal.label + '.';
  const cell = c => {
    const empty = !c.sends.length && !c.upcoming.length;
    return h('div', { class: 'em7-day' + (c.inMonth ? '' : ' out') + (c.today ? ' today' : '') + (empty ? ' empty' : ''), role: 'gridcell', 'aria-label': DOW[dowOf(c.date)] + ', ' + shortDay(c.date) + (empty ? ', nothing sent' : '') },
      h('div', { class: 'em7-dn' }, h('span', { class: 'wd' }, DOW[dowOf(c.date)] + ', ' + shortDay(c.date)), h('span', { class: 'dd' }, String(c.day)), c.today ? h('span', { class: 'em7-today' }, 'Today') : null),
      c.sends.map(r => h('button', { type: 'button', class: 'em7-chip ' + r.channel, onclick: () => open(r), 'aria-label': (r.channel === 'sms' ? 'Text: ' : 'Email: ') + (r.subject || r.name) + ', ' + (r.notRead ? 'results not read' : money(r.sales)) },
        h('span', { class: 'em7-ct' }, h('span', { class: 'em7-cic', style: 'color:' + (r.channel === 'sms' ? 'var(--ink-2)' : C.email) }, ic(r.channel === 'sms' ? 'send' : 'mail')), h('span', null, timeText(r.send_local))),
        h('span', { class: 'em7-cs' }, r.subject || r.name),
        h('b', { class: 'em7-cv' }, r.notRead ? 'Not read' : money(r.sales || 0)))),
      c.upcoming.map(u => h('a', { class: 'em7-chip up' + (u.stuck ? ' stuck' : ''), href: klaviyoLink(u.id), target: '_blank', rel: 'noopener noreferrer', title: u.stuck ? 'Klaviyo still says Sending after its send time. Open in Klaviyo' : 'Open in Klaviyo' },
        h('span', { class: 'em7-ct' }, ic(u.stuck ? 'alert' : 'clock'), h('span', null, (u.stuck ? 'Still sending, set for ' : String(u.status || 'Scheduled') + ' ') + timeText(u.send_local))),
        h('span', { class: 'em7-cs' }, u.subject || u.name))));
  };
  const c = card({ title: head, answer, cls: 'em7-calbox' });
  c.append(h('div', { class: 'l7-key em7-ckey' }, h('span', null, h('i', { style: 'background:' + C.email }), 'Email'), h('span', null, h('i', { style: 'background:' + C.rest }), 'Text'), h('span', null, h('i', { class: 'em7-dash' }), 'Scheduled')),
    h('div', { class: 'em7-cal', role: 'grid', 'aria-label': 'Sends in ' + cal.label },
      h('div', { class: 'em7-dow', role: 'row' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => h('span', { role: 'columnheader' }, x))),
      /* a week with nothing sent or scheduled shrinks to a thin row */
      cal.weeks.map(wk => h('div', { class: 'em7-wk' + (wk.every(c => !c.sends.length && !c.upcoming.length && !c.today) ? ' quiet' : ''), role: 'row' }, wk.map(cell)))));
  /* drafts with no send time have no day: they are listed under the grid */
  if (cal.undated && cal.undated.length) c.append(h('h3', { class: 'em7-h3' }, 'Drafts with no send date'), upRows(cal.undated));
  if (!cal.covered && cal.coverFrom) put(c, note(cal.coverWhy === 'cap' ? 'Klaviyo lists the newest 60 sends: sends before ' + shortDay(cal.coverFrom) + ' are not shown.' : 'Klaviyo keeps 90 days of send results: results before ' + shortDay(cal.coverFrom) + ' are incomplete.'));
  put(c, note(cal.reason, true));
  put(c, stuckNote(cal.stuck || []));
  root.replaceChildren(page(c));
}

/* ---------- the send: the email itself ---------- */
let OPEN = null;
export function closeSend() { if (OPEN) { const s = OPEN; OPEN = null; try { s.close(); } catch {} } }
/** The email in a sandboxed frame: srcdoc with no scripts and no access to this app. */
export function emailFrame(html, title) {
  return h('iframe', { class: 'em7-frame', title: title || 'The email as sent', sandbox: FRAME_SANDBOX, referrerpolicy: 'no-referrer', srcdoc: safeDoc(html) });
}
export function openSendV7(r, brand) {
  styles();
  if (brand) BRAND = brand;
  setParam('send', r.id);
  const sms = r.channel === 'sms', f = sendFacts(r), nr = r.notRead;
  const facts = statGrid([
    { label: 'Sales', value: nr ? 'Not read' : money(r.sales), src: 'klaviyo' },
    { label: 'Orders', value: nr ? 'Not read' : count(r.orders) },
    { label: 'Sent to', value: ok(r.recipients) ? count(r.recipients) : 'No data', sub: audienceText(r.audiences) },
    { label: 'Sales per person sent', value: ok(f.perMessage) ? cents(f.perMessage) : 'No data' },
    sms ? null : { label: 'Opened', value: nr ? 'Not read' : pct(r.open_rate), sub: ok(f.opened) ? count(f.opened) + ' people' : null },
    { label: 'Clicked', value: nr ? 'Not read' : pct(r.click_rate, 2), sub: ok(f.clicked) ? count(f.clicked) + ' people' : null }]);
  const env = h('div', { class: 'em7-env' }, h('span', { class: 'em7-sent' }, ic('clock'), whenText(r)),
    r.subject && r.subject !== r.name ? h('b', { class: 'em7-subj' }, r.subject) : null, r.preview ? h('p', { class: 'em7-prev' }, r.preview) : null);
  const stage = h('div', { class: 'em7-stage' }, skeleton7('line'));
  const widths = sms ? null : seg({ items: ['Desktop', 'Phone'], value: 'Desktop', label: 'Width', onChange: v => stage.classList.toggle('phone', v === 'Phone') });
  const body = h('div', { class: 'em7-send' },
    h('div', { class: 'em7-look' }, env, widths ? h('div', { class: 'em7-bar' }, widths) : null, stage),
    h('aside', { class: 'em7-side' }, facts, nr ? note('Klaviyo did not return results for this send. They are not zero.', true) : null, h('div', { class: 'em7-foot' }, extLink('Open in Klaviyo', klaviyoCampaign(r.id)))));
  const sh = sheet7({ title: r.name, body, wide: true, onClose: () => { if (query().get('send') === r.id) setParam('send', null); if (OPEN === sh) OPEN = null; } });
  OPEN = sh;
  if (!brand) { stage.replaceChildren(h('p', { class: 'em7-quiet' }, 'The email shows here.')); return sh; }
  messageFor(brand, r.message_id || r.id).then(res => {
    if (OPEN !== sh) return;
    const msg = res.data;
    if (res.error || !msg) { stage.replaceChildren(note('Klaviyo did not return this email: ' + (res.error || 'no answer') + '.', true)); return; }
    if (sms || msg.channel === 'sms' || (!msg.html && msg.text && !msg.subject)) {
      stage.classList.add('sms');
      stage.replaceChildren(h('div', { class: 'em7-sms' }, h('div', { class: 'em7-bubble' }, msg.text || 'Klaviyo returned no text for this message.'),
        msg.media_url ? h('img', { src: msg.media_url, alt: 'The picture sent with the text', class: 'em7-sms-img', referrerpolicy: 'no-referrer' }) : null));
      return;
    }
    if (msg.from_label || msg.from_email) env.prepend(h('span', { class: 'em7-from' }, 'From ', h('b', null, msg.from_label || ''), msg.from_email ? ' <' + msg.from_email + '>' : ''));
    if (!msg.html) { stage.replaceChildren(h('p', { class: 'em7-quiet' }, msg.html_error || 'Klaviyo returned no design for this email.')); return; }
    stage.replaceChildren(emailFrame(msg.html, 'The email: ' + (r.subject || r.name)));
  });
  return sh;
}
