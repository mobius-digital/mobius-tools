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

   Color: purple (--email) is email data everywhere; the second part of a split (flows, SMS, the rest of the store) is
   neutral gray. Ember only for the best bar, the AI card and today's day. Read only. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { card, tile, fig, btn, stateChip, stateBox, barChart, stackBars, splitRows, rankBars, heatmap, table7, withTable, sheet7, metricPop, statGrid, seg, skeleton7, aiCard, pageAsk } from '../../kit/v7.js';
import { ok, sendFacts, audienceText, HOW_COUNTED, DIFF_WHY } from './model.js';
import { setParam, query } from './sheet.js';
import { messageFor, klaviyoFor } from './reads.js';
import { flowMessages } from './model.js';
import { storeDays, splitDays, headline, sendSeries, flowBars, calendarModel, addMonths, monthOf, shortDay, safeDoc, FRAME_SANDBOX } from './v7-model.js';
import { EM7_CSS } from './v7-style.js';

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
const notConnected = (m, what) => stateBox(m.noKey
  ? { kind: 'noaccess', title: 'Klaviyo is not connected', text: 'Add the brand’s Klaviyo key in Brand settings to see ' + what + '.' }
  : { kind: 'error', title: 'Klaviyo did not answer', text: String(m.error || 'No answer') + '. Nothing here is a zero.' });

/* colors: purple is email data wherever it shows (DESIGN 5c: channel = data series); the second part of a split is
   neutral gray, never a pale ember (it turns brown in Charcoal). Ember is the best bar and the AI card only. */
export const C = { email: 'var(--email)', rest: 'var(--em7-rest)', ink: 'var(--em7-ink)' };

const put = (el, ...kids) => el.append(...kids.filter(Boolean));
/** A flow's state: a check or a cross with the word (an arrow would read as a trend). */
const flowChip = f => (!f ? h('span', { class: 'l7-state bad' }, ic('close'), 'Missing') : f.status === 'live' ? h('span', { class: 'l7-state good' }, ic('check'), 'Live') : h('span', { class: 'l7-state bad' }, ic('close'), f.status === 'manual' ? 'Off' : 'Draft'));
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
  return { rows: rows.map(d => DOW[d]), names: rows.map(d => DAYNAME[d]), cells, counts: n, best: filled[0] || null, filled, sends: n.flat().reduce((a, b) => a + b, 0) };
}
/** Under this many filled day and time cells, the grid is mostly empty rings: rank the times that did send instead. */
export const SPREAD_MIN = 10;
const slotName = (s, x) => DAYNAME[[1, 2, 3, 4, 5, 6, 0][x.ri]] + ' ' + SLOTS[x.ci].label.toLowerCase();
const slotShort = (s, x) => s.rows[x.ri] + ' ' + SLOTS[x.ci].label.toLowerCase();
function whenCard(sent, { win } = {}) {
  const s = sendSlots(sent);
  const c = card({ title: 'Best times to send', win,
    answer: s.best ? `${slotName(s, s.best)} sends sold the most: ${money(s.best.v)} a send on average, from ${s.best.n} ${s.best.n === 1 ? 'send' : 'sends'}.` : null });
  if (!s.sends) { c.append(stateBox({ kind: 'empty', title: 'No sends with results', text: 'Klaviyo has no send with results in these dates.' })); return c; }
  const sendsWord = k => k + (k === 1 ? ' send' : ' sends');
  if (s.filled.length < SPREAD_MIN) {
    /* thin: the sends went out at few times, so a weekday by time grid would be mostly empty. Rank the times used. */
    c.classList.add('em7-thin', 'em7-rk');
    c.append(withTable(rankBars({ label: 'Average sales per send by day and time it went out', rows: s.filled.map(x => ({ label: slotShort(s, x), sub: sendsWord(x.n) + ', ' + SLOTS[x.ci].sub + ' store time',
      value: x.v, valueText: money(x.v) + ' a send', tip: { t: slotName(s, x) + ' (' + SLOTS[x.ci].sub + ')', v: money(x.v) + ' a send', s: sendsWord(x.n) + ", Klaviyo's count" } })) }),
      { cols: [{ key: 'when', label: 'Day and time', keep: true }, { key: 'n', label: 'Sends', num: true, fmt: count }, { key: 'v', label: 'A send', num: true, fmt: money, keep: true }], rows: s.filled.map(x => ({ when: slotName(s, x), n: x.n, v: x.v })) }));
    const cols = [...new Set(s.filled.map(x => x.ci))];
    put(c, note((cols.length === 1 ? 'Every send went out in the ' + SLOTS[cols[0]].label.toLowerCase() + ', so there is nothing to compare it with yet. Try a ' + (cols[0] === 0 ? 'midday' : 'morning') + ' send.' : 'The sends went out at only ' + s.filled.length + ' day and time slots, too few for a week grid.') + ' This is when each send went out, not when people bought.'));
    return c;
  }
  c.append(withTable(heatmap({ rows: s.rows, cols: SLOTS.map(x => x.label), cells: s.cells, fmt: money, label: 'Average sales per send by weekday and time of day', key: ['Lower', 'Higher', 'Highest', 'No send'], keyTitle: 'Sales per send:',
    yTitle: 'Day the send went out', xTitle: 'Time it went out, store time',
    colLabel: (x, i) => [h('span', { class: 'em7-hl' }, x), h('span', { class: 'em7-hs', 'aria-hidden': 'true' }, ['Morn', 'Mid', 'Aft', 'Eve', 'Night'][i])],
    tip: (ri, ci, v) => ({ t: s.names[ri] + ', ' + SLOTS[ci].label.toLowerCase() + ' (' + SLOTS[ci].sub + ')', v: v == null ? 'No send at this time' : money(v) + ' a send', s: v == null ? null : sendsWord(s.counts[ri][ci]) + ", Klaviyo's count" }) }), { cols: [{ key: 'day', label: 'Day', keep: true }].concat(SLOTS.map(x => ({ key: x.id, label: x.label, num: true, fmt: v => (v == null ? 'No send' : money(v)) }))), rows: s.rows.map((d, ri) => Object.fromEntries([['day', s.names[ri]]].concat(SLOTS.map((x, ci) => [x.id, s.cells[ri][ci]])))) }));
  put(c, note('This is when each send went out, not when people bought. A dashed ring had no send.'));
  return c;
}

/* ---------- Overview ---------- */
export function overviewV7(root, ctx, d) {
  styles();
  const m = d.model;
  const cmpWord = d.cw ? (d.cw.label ? d.cw.label.charAt(0).toLowerCase() + d.cw.label.slice(1) : 'the compare period') : null;
  const rows = storeDays(m.days, d.store ? d.store.series : null);
  const say = headline(m, rows, { usd: money, cmpWord });
  const camps = d.camps || null, flows = d.flows || null;
  const sends90 = camps && !camps.error ? camps.all || camps.sent : null;
  root.replaceChildren(page(
    topRow(ctx, d, say, cmpWord),
    storeCard(ctx, d, rows),
    grid(w(6, nextCard(ctx, d, camps, flows)), w(6, scheduledCard(d, camps, flows))),
    grid(w(5, splitCard(ctx, d, camps)), w(7, sends90 ? whenCard(sends90, { win: d.camps.all ? 'Last 90 days of sends' : null }) : null)),
    grid(w(6, bestSends(ctx, camps)), w(6, earningFlows(flows))),
  ));
}

/** The answer first: the page's question small, then email and SMS sales and its change, with two tiles beside it. */
function topRow(ctx, d, say, cmpWord) {
  const m = d.model, s = m.sales, W = winText(ctx.win);
  const chg = ok(s.lead) && ok(s.prev) && s.prev > 0 ? (s.lead - s.prev) / s.prev : null;
  const chip = chg == null ? null : Math.abs(chg) < 0.005 ? stateChip(null, 'Flat') : stateChip(chg > 0 ? 'good' : 'bad', (chg > 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(chg * 100)) + '%');
  const salesPop = () => metricPop({ title: 'Email and SMS sales', value: money(s.lead), win: W, rows: [
    ['Read through Triple Whale', money(s.lead)], ['Read from Klaviyo', ok(s.second) ? money(s.second) : 'Not read'],
    ['Timing difference', s.diff != null ? money(s.diff) : DIFF_WHY[s.why] || 'Not shown'], ok(s.prev) ? ['Before' + (d.cw && d.cw.dates ? ', ' + d.cw.dates : ''), money(s.prev)] : null].filter(Boolean),
    text: 'Both are Klaviyo’s own placed order credit for email and SMS, read two ways. They are never added. The big number is the Triple Whale read.' });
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
      tile({ label: 'Share of store sales', value: ok(sh.value) ? sh.value : null, fmt: v => pct(v), sub: h('div', { class: 'l7-wn' }, ok(sh.revenue) ? 'Of ' + money(sh.revenue) + ' in store sales' : 'Store sales not read'), onClick: sharePop }),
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
  const title = 'Email and SMS inside store sales, by ' + grain;
  if (m.tw.error) { const c = card({ title }); c.append(stateBox({ kind: 'error', title: 'Triple Whale did not answer', text: m.tw.error })); return c; }
  if (!any) { const c = card({ title }); c.append(stateBox({ kind: 'empty', title: 'No email or SMS sales', text: 'No email or SMS sales came through for these dates.' })); return c; }
  const best = B.rows.filter(r => ok(r.email)).sort((a, b) => b.email - a.email)[0];
  const label = r => (grain === 'day' ? shortDay(r.date) : 'Week of ' + shortDay(r.date));
  const answer = (ok(m.share.value) ? pct(m.share.value) + ' of store sales came from email and SMS. ' : '') + (best ? 'Biggest ' + grain + ': ' + label(best) + ', ' + money(best.email) + (ok(best.share) ? ', ' + pct(best.share, 0) + ' of the store' : '') + '.' : '');
  const points = B.rows.map(r => {
    const e = ok(r.email) ? Math.max(0, +r.email) : 0, st = ok(r.store) ? +r.store : null;
    const inside = st != null ? Math.min(e, st) : e;
    return { label: grain === 'day' ? shortDay(r.date).replace(/^\w+ /, '') : shortDay(r.date), sub: grain === 'day' && (r === B.rows[0] || r.date.slice(8) === '01') ? MON[+r.date.slice(5, 7) - 1] : null,
      parts: { email: inside, rest: st != null ? Math.max(0, st - inside) : 0 },
      tip: { t: grain === 'day' ? DOW[dowOf(r.date)] + ', ' + shortDay(r.date) : 'Week of ' + shortDay(r.date) + (r.days < 7 ? ', ' + r.days + ' days' : ''), v: 'Email and SMS ' + money(r.email),
        s: st != null ? 'Store ' + money(st) + (ok(r.share) ? ', ' + pct(r.share) + ' from email and SMS' : '') : 'Store sales not read' } };
  });
  const series = [{ id: 'email', label: "Email and SMS, Klaviyo's credit", color: C.email }, { id: 'rest', label: 'Rest of store sales', color: C.rest }];
  const split = grain === 'day' ? splitDays(m) : null, sMap = new Map((split || []).map(r => [r.date, r]));
  const table = { cols: [{ key: 'date', label: grain === 'day' ? 'Day' : 'Week of', fmt: v => shortDay(v), keep: true }, { key: 'store', label: 'Store sales', num: true, fmt: money }, { key: 'email', label: 'Email and SMS', num: true, fmt: money, keep: true },
      { key: 'share', label: 'Share', num: true, fmt: v => pct(v) }].concat(split ? [{ key: 'campaigns', label: 'Campaigns', num: true, fmt: money }, { key: 'flows', label: 'Flows', num: true, fmt: money }] : []),
    rows: B.rows.map(r => ({ ...r, campaigns: sMap.has(r.date) ? sMap.get(r.date).campaigns : null, flows: sMap.has(r.date) ? sMap.get(r.date).flows : null })) };
  const c = card({ title, answer, cls: 'em7-main' });
  c.append(withTable(stackBars({ series, points, axis: short, height: isPhone() ? 200 : 260, label: 'Email and SMS inside store sales by ' + grain }), table));
  if (d.store && d.store.state === 'error') put(c, note('Store sales by day were not read: ' + (d.store.stateNote || 'the store read failed') + '. The email part still shows.', true));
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
  const c = card({ title: 'Campaigns or flows, email or SMS', answer: words.join(' ') || null });
  if (!sp && !chOk) {
    c.append(m.klaviyo.error ? notConnected(m.klaviyo, 'where the sales came from') : stateBox({ kind: 'empty', title: 'Not split', text: 'Neither Triple Whale nor Klaviyo split these dates into campaigns and flows, or email and SMS.' }));
    return c;
  }
  c.append(splitRows([
    sp ? { title: 'Campaigns or flows', fmt: money, parts: [{ label: 'Campaigns', value: sp.campaigns, color: C.ink }, { label: 'Flows', value: sp.flows, color: C.rest }] } : null,
    chOk && chTot > 0 ? { title: 'Email or SMS', fmt: money, parts: [{ label: 'Email', value: em.sales || 0, color: C.email }, { label: 'SMS', value: sms.sales || 0, color: C.rest }] } : null]));
  const sends = camps && !camps.error ? camps.sent.length : null;
  const rate = r => (ok(r.sent) && r.sent > 0 && ok(r.clicked) ? pct(r.clicked / r.sent) + ' clicked' : null);
  const line = r => [ok(r.orders) ? count(r.orders) + ' orders' : null, rate(r)].filter(Boolean).join(', ');
  c.append(statGrid([
    sp ? { label: 'Campaigns', value: money(sp.campaigns), sub: sends != null ? count(sends) + (sends === 1 ? ' send' : ' sends') + (sends ? ', ' + money(sp.campaigns / sends) + ' a send' : '') : null } : null,
    sp ? { label: 'Flows', value: money(sp.flows), sub: 'Running on their own' } : null,
    chOk ? { label: 'Email', value: money(em.sales), sub: line(em) } : null,
    chOk ? { label: 'SMS', value: money(sms.sales), sub: line(sms) } : null].filter(Boolean)));
  if (!chOk && m.klaviyo.error) put(c, note('Email against SMS is not shown: ' + (m.klaviyo.noKey ? 'Klaviyo is not connected.' : 'Klaviyo did not answer.'), true));
  put(c, note((sp && sp.by === 'klaviyo' ? sp.note + '. ' : '') + (chOk ? "Email and SMS is Klaviyo's own read, by the day of the order in Klaviyo's time zone." : '')));
  return c;
}

function bestSends(ctx, camps) {
  const c = card({ title: 'The campaigns that sold the most', cls: 'em7-rk' });
  if (!camps) return null;
  if (camps.error) { c.append(notConnected(camps, 'sends')); return c; }
  const read = camps.sent.filter(r => !r.notRead && ok(r.sales)).sort((a, b) => b.sales - a.sales);
  if (!read.length) { c.append(stateBox({ kind: 'empty', title: camps.sent.length ? 'No results yet' : 'No sends', text: camps.sent.length ? 'Klaviyo has not returned results for these sends.' : 'No campaign went out in these dates. Pick a longer range.' })); return c; }
  const top = read.slice(0, 5), all = read.reduce((a, r) => a + r.sales, 0);
  c.append(h('p', { class: 'l7-ans' }, (top[0].subject || top[0].name) + ' sold the most, ' + money(top[0].sales) + (read.length > 1 ? ', ' + pct(top[0].sales / all, 0) + ' of what ' + read.length + ' sends made.' : '.')));
  c.append(withTable(rankBars({ label: 'Best sends by sales', onPick: r => openSendV7(r.row, ctx.brand), rows: top.map(r => {
    const f = sendFacts(r);
    return { row: r, label: r.subject || r.name, sub: whenText(r) + (ok(r.recipients) ? ', sent to ' + count(r.recipients) : '') + (ok(f.perMessage) ? ', ' + cents(f.perMessage) + ' per person sent' : ''),
      value: r.sales, valueText: money(r.sales), chip: r.channel === 'sms' ? h('span', { class: 'em7-tag' }, 'Text') : null,
      tip: { t: r.subject || r.name, v: money(r.sales) + ", Klaviyo's count", s: (ok(r.orders) ? count(r.orders) + ' orders. ' : '') + 'Press to see the email.' } };
  }) }), { cols: [{ key: 'name', label: 'Send' }, { key: 'sent', label: 'Sent', fmt: (v, r) => whenText(r) }, { key: 'recipients', label: 'Sent to', num: true, fmt: count }, { key: 'sales', label: 'Sales', num: true, fmt: money, keep: true }], rows: top.map(r => ({ ...r, name: r.subject || r.name })) }));
  c.append(h('div', { class: 'em7-foot' }, btn('Every send', { onClick: () => goTab('campaigns'), icon: 'chevron-right' })));
  return c;
}

function earningFlows(flows) {
  const c = card({ title: 'The flows that sell the most', win: "Klaviyo's last 90 days", cls: 'em7-rk' });
  if (!flows) return null;
  if (flows.error) { c.append(notConnected(flows, 'flows')); return c; }
  const fb = flowBars(flows.rows);
  if (!fb.bars.length) { c.append(stateBox({ kind: 'empty', title: 'No flow sales', text: flows.failed ? 'Klaviyo did not return flow results.' : 'No flow made a sale in the last 90 days.' })); return c; }
  c.append(h('p', { class: 'l7-ans' }, fb.bars[0].name + ' made ' + pct(fb.bars[0].share, 0) + ' of ' + money(fb.total) + ' from flows.'));
  c.append(withTable(rankBars({ label: 'Flows by sales', onPick: r => openFlowV7(r.row), rows: fb.bars.slice(0, 5).map(r => ({ row: r, label: r.name,
    sub: (r.status === 'live' ? 'Live' : r.status === 'manual' ? 'Switched off' : r.status === 'draft' ? 'Draft' : 'Not read') + (ok(r.per_message) ? ', ' + cents(r.per_message) + ' per person sent' : ''),
    value: r.sales, valueText: money(r.sales), chip: r.status !== 'live' ? flowChip(r) : null,
    tip: { t: r.name, v: money(r.sales), s: pct(r.share, 0) + ' of flow sales. Press to see its messages.' } })) }), { cols: [{ key: 'name', label: 'Flow' }, { key: 'sales', label: 'Sales', num: true, fmt: money, keep: true }, { key: 'share', label: 'Share', num: true, fmt: v => pct(v, 0) }, { key: 'per_message', label: 'Per person sent', num: true, fmt: cents }], rows: fb.bars.slice(0, 5) }));
  c.append(h('div', { class: 'em7-foot' }, btn('Every flow', { onClick: () => goTab('flows'), icon: 'chevron-right' })));
  return c;
}

const upWhen = u => (u.send_local ? DOW[dowOf(u.send_local)] + ', ' + shortDay(u.send_local.slice(0, 10)) + ', ' + timeText(u.send_local) : 'No time set');
const upRows = list => h('ul', { class: 'em7-list' }, list.map(u => h('li', null,
  h('span', { class: 'em7-when' }, upWhen(u)),
  h('span', { class: 'em7-what' }, h('b', null, u.subject || u.name), h('small', null, (u.channel === 'sms' ? 'Text, ' : 'Email, ') + String(u.status || 'Draft').toLowerCase())),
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
    const up = (camps.upcoming || []).filter(u => u.send_local);
    const s = sendSlots(all), slot = s.best;
    if (slot && slot.n >= 2) {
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
        canAct: false,
        onWhy: () => metricPop({ title: 'Why a ' + name, value: money(slot.v) + ' a send', win: 'Last 90 days of sends', rows: s.filled.slice(0, 5).map(x => [slotName(s, x) + ', ' + x.n + (x.n === 1 ? ' send' : ' sends'), money(x.v)]),
          text: 'Average Klaviyo sales per send by the day and time each send went out, in the store’s time zone. It is when the send went out, not when people bought.' + (clash ? ' Scheduled: ' + same.join(', ') + '.' : '') }) });
    }
    if (ago != null && ago >= 7) moves.push({ id: 'gap', kind: 'Campaign', title: 'Send a campaign this week', reason: 'It has been ' + ago + ' days without a campaign. The last one, ' + (last.subject || last.name) + ', sold ' + (last.notRead ? 'an amount Klaviyo did not return' : money(last.sales)) + '.', canAct: false,
      onWhy: () => metricPop({ title: 'Days since the last campaign', value: String(ago), text: 'Counted from the day the last campaign went out, in the store’s time zone.' }) });
  }
  if (flows && !flows.error) {
    reads.push('the five core flows');
    /* a flow that exists but is off is one switch away, so it comes before one that has to be built */
    const gap = flows.core.filter(x => !x.flow || x.flow.status !== 'live').sort((a, b) => !!b.flow - !!a.flow)[0];
    if (gap) moves.push({ id: 'flow', kind: 'Flow', title: (gap.flow ? 'Switch on ' : 'Build a ') + gap.label + (gap.flow ? '' : ' flow'),
      reason: gap.flow ? gap.flow.name + ' is ' + (gap.flow.status === 'manual' ? 'switched off' : 'a draft') + '. A live flow sells every day without a send.' : 'There is no ' + gap.label.toLowerCase() + ' flow. A live flow sells every day without a send.', canAct: false,
      onWhy: () => metricPop({ title: gap.label, value: gap.flow ? (gap.flow.status === 'manual' ? 'Off' : 'Draft') : 'Missing', text: 'One of the five flows every store needs. Switch it on or build it in Klaviyo; nothing here changes Klaviyo.', actions: [extLink('Open in Klaviyo', gap.flow ? klaviyoFlow(gap.flow.id) : 'https://www.klaviyo.com/flows')] }) });
  }
  const head = moves.length ? h('div', null, h('p', { class: 'em7-aihead' }, 'What to send next')) : null;
  const el = aiCard({ moves: moves.slice(0, 3), head, read: reads.length ? 'Read ' + reads.join(' and ') + '. Changes are made in Klaviyo.' : null,
    none: camps && camps.error ? 'Klaviyo did not answer, so there is nothing to suggest yet.' : 'Nothing to suggest right now: the core flows are live and the sends are regular.' });
  el.classList.add('em7-next');
  /* every move is Why only (Klaviyo is read only here), so the progress pips would never fill: take them out */
  el.querySelectorAll('.l7-pips').forEach(x => x.remove());
  return el;
}

/** What is scheduled in Klaviyo, and the five core flows. */
function scheduledCard(d, camps, flows) {
  if (!camps && !flows) return null;
  const up = camps && !camps.error ? camps.upcoming || [] : [];
  const c = card({ title: 'Scheduled, and the core flows', answer: camps && !camps.error ? (up.length ? up.length + (up.length === 1 ? ' send is' : ' sends are') + ' scheduled or in draft.' : 'Nothing is scheduled.') : null });
  if (camps && camps.error) c.append(notConnected(camps, 'scheduled sends'));
  else if (camps) c.append(up.length ? upRows(up.slice(0, 4)) : h('p', { class: 'em7-quiet' }, 'The calendar shows what went out and when.'));
  if (flows && !flows.error) {
    const live = flows.core.filter(x => x.flow && x.flow.status === 'live').length;
    c.append(h('h3', { class: 'em7-h3' }, 'Core flows: ' + live + ' of ' + flows.core.length + ' live'), coreList(flows.core));
  } else if (flows && flows.error) c.append(notConnected(flows, 'flows'));
  c.append(h('div', { class: 'em7-foot' }, btn('Send calendar', { onClick: () => goTab('calendar'), icon: 'calendar' })));
  return c;
}

/* ---------- Campaigns ---------- */
export const FEW_SENDS = 8;
export function campaignsV7(root, ctx, d) {
  styles();
  const m = d.model;
  if (m.error) { root.replaceChildren(page((() => { const c = card({ title: 'What each campaign sold' }); c.append(notConnected(m, 'sends')); return c; })())); return; }
  const series = sendSeries(m.sent);
  const open = r => openSendV7(r, ctx.brand);
  const read = series.filter(r => ok(r.value));
  const best = read.slice().sort((a, b) => b.value - a.value)[0];
  const tot = ok(m.totals.second) ? m.totals.second : null;
  /* under this many sends the chart is a ranked list in half a row (names, not dates) */
  const few = read.length > 0 && series.length < FEW_SENDS;
  const chart = card({ title: 'What each campaign sold', cls: 'em7-main',
    answer: series.length ? count(series.length) + (series.length === 1 ? ' send' : ' sends') + (tot != null ? ' made ' + money(tot) + ", Klaviyo's count." : '.') + (best ? ' Best: ' + (best.subject || best.name) + ', ' + money(best.value) + ' on ' + shortDay(best.sent) + '.' : '') : null });
  if (!series.length) chart.append(stateBox({ kind: 'empty', title: 'No sends', text: 'No campaign went out in these dates. Pick a longer range to see earlier sends.' }));
  else if (few) {
    /* a handful of sends: a column per send leaves names out, so rank them by name instead (half a row) */
    chart.classList.add('em7-rk');
    chart.append(withTable(rankBars({ label: 'Sends by sales', onPick: r => open(r.row), rows: read.slice().sort((a, b) => b.value - a.value).map(r => ({ row: r, label: r.subject || r.name,
      sub: whenText(r) + (ok(r.recipients) ? ', sent to ' + count(r.recipients) : ''), value: r.value, valueText: money(r.value), chip: r.channel === 'sms' ? h('span', { class: 'em7-tag' }, 'Text') : null,
      tip: { t: r.subject || r.name, v: money(r.value) + ", Klaviyo's count", s: (ok(r.orders) ? count(r.orders) + ' orders. ' : '') + 'Press to see it.' } })) }), sendTable(series, open, 'compact')));
    const unread = series.filter(r => !ok(r.value)).length;
    if (unread) put(chart, note(unread + (unread === 1 ? ' send has' : ' sends have') + ' no results from Klaviyo yet.'));
  } else {
    /* each bar carries its send's name; the date sits under it */
    const nameOf = r => { const t = String(r.subject || r.name || ''); return t.length > 16 ? t.slice(0, 15).trimEnd() + '…' : t; };
    const points = series.map(r => ({ label: nameOf(r), sub: shortDay(r.sent), value: ok(r.value) ? r.value : 0,
      tip: { t: r.subject || r.name, v: r.notRead ? 'Results not read' : money(r.value), s: whenText(r) + (r.channel === 'sms' ? ', text' : '') + (ok(r.recipients) ? ', sent to ' + count(r.recipients) : '') + '. Press to see it.' } }));
    chart.append(withTable(barChart({ points, axis: short, bestLabel: 'Best send', onPick: i => open(series[i]), height: isPhone() ? 200 : 240,
      legend: [h('span', null, h('i', { class: 'sw' }), 'A send'), h('span', null, h('i', { class: 'sb' }), 'Best send')] }), sendTable(series, open, 'compact')));
  }
  put(chart, note(m.reason, true));
  if (!m.covered && m.coverFrom) put(chart, note(m.coverWhy === 'cap' ? 'Klaviyo lists the newest 60 sends: sends before ' + shortDay(m.coverFrom) + ' are not shown.' : 'Klaviyo keeps 90 days of send results: results before ' + shortDay(m.coverFrom) + ' are incomplete.'));
  const all = d.all || m.sent;
  const up = m.upcoming.length ? comingCard(m) : null;
  const when = whenCard(all, { win: d.all ? 'Last 90 days of sends' : null });
  const every = card({ title: 'Every campaign' });
  every.append(series.length ? sendTable(series.slice().reverse(), open) : stateBox({ kind: 'empty', title: 'No sends', text: 'Nothing went out in these dates.' }));
  root.replaceChildren(page(...(few
    ? [grid(w(6, chart), w(6, up || when)), up ? when : null, every]
    : [chart, grid(w(up ? 5 : 12, up), w(up ? 7 : 12, when)), every]).filter(Boolean)));
}
function comingCard(m) {
  const c = card({ title: 'Coming up', answer: m.upcoming.length + (m.upcoming.length === 1 ? ' send is' : ' sends are') + ' scheduled or in draft in Klaviyo.' });
  c.append(upRows(m.upcoming.slice(0, 8)));
  return c;
}
function sendTable(rows, open, density = 'comfy') {
  return table7({ density, onRow: r => open(r), sortKey: density === 'compact' ? null : 'sent', sortDir: 'desc', cols: [
    { key: 'name', label: 'Send', fmt: (v, r) => r.subject || r.name },
    { key: 'sent', label: 'Sent', fmt: (v, r) => whenText(r), drop: density !== 'compact' },
    { key: 'recipients', label: 'Sent to', num: true, fmt: count },
    { key: 'open_rate', label: 'Opened', num: true, fmt: (v, r) => (r.channel === 'sms' ? 'Text' : pct(v)) },
    { key: 'click_rate', label: 'Clicked', num: true, fmt: v => pct(v, 2) },
    { key: 'orders', label: 'Orders', num: true, fmt: count },
    { key: 'sales', label: 'Sales', num: true, fmt: (v, r) => (r.notRead ? 'Not read' : money(v)), keep: true }] , rows });
}

/* ---------- Flows ---------- */
export function flowsV7(root, ctx, d) {
  styles();
  const m = d.model;
  if (m.error) { const c = card({ title: 'Every flow', win: "Klaviyo's last 90 days" }); c.append(notConnected(m, 'flows')); root.replaceChildren(page(c)); return; }
  const fb = flowBars(m.rows), live = m.rows.filter(r => r.status === 'live').length;
  /* one place per flow: the table carries each flow's sales as an inline bar (the top seller in ember), the core list
     beside it says which of the five every store needs are live */
  const top = fb.bars.length ? fb.bars[0].sales : 0;
  const bar = (v, r) => (ok(v) && v > 0 && top > 0 ? h('span', { class: 'em7-ib' + (r.id === fb.bars[0].id ? ' best' : '') }, h('span', { class: 'em7-ib-v' }, money(v)), h('span', { class: 'em7-ib-t', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.max(2, Math.round((v / top) * 100)) + '%' }))) : money(v));
  const every = card({ title: 'What each flow sold', win: "Klaviyo's last 90 days", cls: 'em7-main', answer: fb.bars.length ? money(fb.total) + ' from ' + fb.bars.length + (fb.bars.length === 1 ? ' flow' : ' flows') + '. ' + fb.bars[0].name + ' made ' + pct(fb.bars[0].share, 0) + ' of it.' + (fb.idle ? ' ' + fb.idle + (fb.idle === 1 ? ' flow' : ' flows') + ' made no sales.' : '') : null });
  /* the five flows every store needs are a mark in the table, not a second list */
  const coreIds = new Map(m.core.filter(x => x.flow).map(x => [x.flow.id, x.label]));
  const nameCol = (v, r) => (coreIds.has(r.id) ? h('span', { class: 'em7-fname' }, h('span', null, v), h('span', { class: 'em7-tag core', title: 'One of the five flows every store needs: ' + coreIds.get(r.id) }, 'Core')) : v);
  const statusWord = v => (v === 'live' ? 'Live' : v === 'manual' ? 'Switched off' : v === 'draft' ? 'Draft' : 'Not read');
  if (!m.rows.length) every.append(stateBox({ kind: 'empty', title: 'No flows', text: 'Klaviyo has no flows for this brand.' }));
  else every.append(h('div', { class: 'em7-ftbl' }, table7({ onRow: r => openFlowV7(r, ctx.brand), sortKey: 'sales', sortDir: 'desc', rows: m.rows, cols: [
    { key: 'name', label: 'Flow', keep: true, fmt: nameCol, title: r => r.name }, { key: 'status', label: 'Status', fmt: statusWord, keep: true },
    { key: 'sales', label: 'Sales', num: true, fmt: bar, keep: true }, { key: 'recipients', label: 'Sent to', num: true, fmt: count }, { key: 'click_rate', label: 'Clicked', num: true, fmt: v => pct(v, 2) },
    { key: 'orders', label: 'Orders', num: true, fmt: count }, { key: 'per_message', label: 'Per person sent', num: true, fmt: cents }] })));
  put(every, note(m.reason, true));
  /* beside it, only what is missing from the five: a flow that is off or not built, with Open in Klaviyo */
  const gaps = m.core.filter(x => !x.flow || x.flow.status !== 'live').sort((a, b) => !!b.flow - !!a.flow);
  if (!gaps.length) { put(every, note('All ' + m.core.length + ' core flows are live. ' + live + ' of ' + m.rows.length + ' flows are live in all.')); root.replaceChildren(page(every)); return; }
  const gap = card({ title: gaps.length === 1 ? (gaps[0].flow ? gaps[0].label + ' is off' : 'No ' + gaps[0].label.toLowerCase() + ' flow') : gaps.length + ' core flows are not live',
    answer: (m.core.length - gaps.length) + ' of the ' + m.core.length + ' flows every store needs are live. A live flow sells every day without a send.' });
  gap.append(h('ul', { class: 'em7-gaps' }, gaps.map(x => h('li', null,
    h('span', { class: 'em7-cn' }, h('b', null, x.label), h('small', null, x.flow ? x.flow.name + ', ' + (x.flow.status === 'manual' ? 'switched off' : 'a draft') : 'Not built yet')),
    extLink(x.flow ? 'Open in Klaviyo' : 'Build in Klaviyo', x.flow ? klaviyoFlow(x.flow.id) : 'https://www.klaviyo.com/flows')))));
  root.replaceChildren(page(grid(w(8, every), w(4, gap))));
}
let BRAND = null;
/** A flow's sheet: its numbers, then its messages (read on open), and Open in Klaviyo. */
export function openFlowV7(r, brand = BRAND) {
  styles();
  const msgs = h('div', { class: 'em7-msgs' }, skeleton7('rows', { n: 3 }));
  const body = h('div', { class: 'em7-flow' },
    statGrid([{ label: 'Sales', value: money(r.sales), src: 'klaviyo' }, { label: 'Status', value: r.status === 'live' ? 'Live' : r.status === 'manual' ? 'Switched off' : 'Draft' },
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
  const cal = calendarModel({ camps: d.camps, tz, month, today: d.today });
  if (cal.error) { const c = card({ title: 'Send calendar' }); c.append(notConnected(cal, 'the send calendar')); root.replaceChildren(page(c)); return; }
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
      c.upcoming.map(u => h('a', { class: 'em7-chip up', href: klaviyoLink(u.id), target: '_blank', rel: 'noopener noreferrer', title: 'Open in Klaviyo' },
        h('span', { class: 'em7-ct' }, ic('clock'), h('span', null, String(u.status || 'Scheduled') + ' ' + timeText(u.send_local))),
        h('span', { class: 'em7-cs' }, u.subject || u.name))));
  };
  const c = card({ title: head, answer, cls: 'em7-calbox' });
  c.append(h('div', { class: 'l7-key em7-ckey' }, h('span', null, h('i', { style: 'background:' + C.email }), 'Email'), h('span', null, h('i', { style: 'background:' + C.rest }), 'Text'), h('span', null, h('i', { class: 'em7-dash' }), 'Scheduled')),
    h('div', { class: 'em7-cal', role: 'grid', 'aria-label': 'Sends in ' + cal.label },
      h('div', { class: 'em7-dow', role: 'row' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => h('span', { role: 'columnheader' }, x))),
      cal.weeks.map(wk => h('div', { class: 'em7-wk', role: 'row' }, wk.map(cell)))));
  if (!cal.covered && cal.coverFrom) put(c, note(cal.coverWhy === 'cap' ? 'Klaviyo lists the newest 60 sends: sends before ' + shortDay(cal.coverFrom) + ' are not shown.' : 'Klaviyo keeps 90 days of send results: results before ' + shortDay(cal.coverFrom) + ' are incomplete.'));
  put(c, note(cal.reason, true));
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
