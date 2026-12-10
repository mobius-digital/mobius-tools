/* Sale day on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn when html[data-look="v7"] is on;
   the old look never reaches this file. The reads (reads.js) and the numbers (model.js) are the old look's, so the two
   looks cannot disagree. Page plan: side-session-notes page-plan-sale-day.md.

   The one question: is today's sale paying off, and should we raise, hold or cut?
   What you do here: read store MER against break-even, hold and goal (the War Room ladder), read the check-in's call
   and its campaign moves, and Approve them in the War Room check-in (the one approval step, with its Change Log and
   undo). The app never raises or cuts a budget on its own, and this page sends nothing.

   Top to bottom (live): the question and its answer with the sale strip (day pips open a finished day), one tile row,
   Raise, hold or cut? beside Are we over break-even?, How today is building hour by hour, Are we on pace? beside What
   changed today, The sale day by day, Where today's sales came from, Top ads today. A client never sees the call card
   or the since check-in row. After the sale the day table comes second. */

import { h, ic } from '../../kit/v7-dom.js';
import { hideTip } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { card, tile, btn, stateChip, stateBox, barChart, table7, withTable, metricPop, stackBar, adTile, adWall } from '../../kit/v7.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { fmtValue } from '../../fmt.js';
import * as M from '../../metrics.js';
import * as SD from './model.js';
import { answer, ladder, hourPoints, moveList, liveMoves, approveHref, callTone } from './v7-model.js';
import { SD7_CSS } from './v7-style.js';
import { APP_NAME } from '../../config.js';

export const ASK = "Is today's sale paying off, and should we raise, hold or cut?";
export const ASK_AFTER = 'Did the sale pay off?';
export const ASK_DAY = 'Did the day hit its goal?';
export function styles() { addStyles('sd7-css', SD7_CSS); }

/* ---------- formats ---------- */
const okN = v => v != null && v !== '' && isFinite(+v);
const usd = v => (okN(v) ? fmtValue(Math.round(+v), 'money') : 'No data');
const val = (m, f) => (m && okN(m.value) ? fmtValue(+m.value, f || m.format) : 'No data');
const SRC = { shopify: 'shopify', triple_whale: 'tw', meta: 'meta', google: 'google', klaviyo: 'klaviyo' };
const srcOf = m => (m && m.source && SRC[m.source.id]) || null;
const pctOf = (v, max) => (max > 0 && okN(v) ? Math.max(0, Math.min(100, (+v / max) * 100)) : 0);
const isPhone = () => { try { return matchMedia('(max-width: 600px)').matches; } catch { return false; } };
const CH_COLOR = { meta: 'var(--meta)', google: 'var(--google)', email: 'var(--email)', amazon: 'var(--amz)', tiktok: 'var(--tts)', direct: 'var(--direct)' };
const grid = (...kids) => h('div', { class: 'sd7-grid' }, ...kids.filter(Boolean));
const w = (n, el) => { if (el) el.classList.add('sd7-w' + n); return el; };
const note = text => (text ? h('p', { class: 'sd7-note' }, text) : null);

/** The page. b: the bundle (reads.js); open(date) shows a sale day; redraw(fresh) reads again. */
export function saleDayV7(root, ctx, b, { open, redraw } = {}) {
  styles();
  const brand = ctx.brand, tz = brand.tz;
  const at = b.asOf || (b.isToday && b.hours && b.hours.asOf) || null;
  const src = [headSource({ id: 'triple_whale', name: 'Sale day reads', asOf: at, shelf: SHELF.live })];
  ctx.setHead({ asOf: headAsOf(src), sources: src });
  if (b.none) {
    root.replaceChildren(page(ask(ASK, null), stateBox({ kind: 'empty', title: 'No sale in the plan', text: "Sale day reads a brand's sale against its plan by the hour. This brand has no sale planned yet. Plan one on Plan > Calendar." })));
    return;
  }
  const st = SD.dayOf(b.sale, b.today);
  const team = !!(b.team ?? (ctx.session && ctx.session.role !== 'client' && !ctx.session.asClient));
  const dayWords = b.isToday ? 'Today' : SD.dayName(b.day);
  const before = st.state === 'before';
  const since = sinceOf(b, team, tz);
  const sb = SD.scoreboard({ day: b.dayM.mer, sale: b.saleM.mer, since, goal: b.goal && b.goal.value, breakEven: b.breakEven && b.breakEven.value, isToday: b.isToday, dayLabel: dayWords, team, before });
  const hold = b.war && b.war.ladder ? b.war.ladder.hold : null;
  const L = ladder({ sb, hold }); sb.since = since;
  /* one name for the window, everywhere on the page: "Since the 8:41am check-in" (model.js names the hour, shared with the old look) */
  if (L.live && sb.since) { L.live.label = `Since the ${sb.since.checkIn} check-in`; L.live.sub = `Since the ${sb.since.checkIn} check-in: ${sb.since.orders == null ? 'orders did not load' : sb.since.orders + (sb.since.orders === 1 ? ' order' : ' orders')}, ${usd(sb.since.spend)} spend`; }
  zoneRows(L, b.breakEven && b.breakEven.value, hold, b.goal && b.goal.value);
  const dp = SD.dayPlanFor(b.war, b.day, b.today);
  const nowMs = b.now ?? Date.now();
  const share = b.isToday ? SD.dayShare(nowMs, tz) : null;
  const sp = before ? null : SD.salesPace({ sales: b.dayM.sales.value, goal: dp.goal, planNow: dp.planNow });
  const pp = before ? null : SD.spendPace({ spend: b.dayM.spend.value, budget: dp.budget, dayShare: share });
  const showCall = team && b.isToday && st.state === 'live';
  const say = answer({ mer: b.dayM.mer.value, goal: b.goal && b.goal.value, be: b.breakEven && b.breakEven.value, hold, pace: sp, call: showCall ? b.call : null, since: showCall && L.live && !L.live.tooFew ? { mer: L.live.value, checkIn: since.checkIn } : null, tz, state: st.state, isToday: b.isToday, dayWords });
  /* spend running ahead of the plan tick is a warning only when the money is not paying: a cut call, or MER under break-even */
  const cutCall = showCall && b.call && !b.call.expired && ['cut', 'trim'].includes(b.call.kind);
  const weak = okN(b.dayM.mer.value) && b.breakEven && okN(b.breakEven.value) && +b.dayM.mer.value < +b.breakEven.value;
  const spendHot = !!(pp && okN(pp.tick) && okN(pp.value) && pp.value > pp.tick * 1.05 && (cutCall || weak));
  const C = { b, ctx, st, team, dayWords, L, sp, pp, dp, share, open, tz, nowMs, spendHot, hold };

  const vt = showCall && b.call ? (b.call.expired ? null : callTone(b.call)) : null;
  const vchip = showCall && b.call ? h('div', { class: 'sd7-vchip' }, stateChip(vt, b.call.expired ? 'Old read: wait for the next check-in' : 'Check-in: ' + (b.call.label || 'Hold'))) : null;
  const q = st.state === 'after' && b.day === b.sale.end ? ASK_AFTER : !b.isToday ? ASK_DAY : ASK;
  const head = ask(q, say, strip(C), vchip);
  tipGuard();
  const tiles = tileRow(C);
  const pair1 = showCall ? grid(w(7, callCard(C)), w(5, ladderCard(C))) : grid(w(6, ladderCard(C)), w(6, paceCard(C)));
  const hours = hoursCard(C);
  const pair2 = showCall ? grid(w(6, paceCard(C)), w(6, changesCard(C, true))) : grid(w(12, changesCard(C)));
  const days = daysCard(C), chans = channelsCard(C), ads = adsCard(C);
  const order = st.state === 'after' ? [head, days, tiles, pair1, hours, chans, pair2, ads] : [head, tiles, pair1, hours, pair2, days, chans, ads];
  root.replaceChildren(page(...order));
}

const page = (...kids) => h('div', { class: 'l7 sd7' }, ...kids.filter(Boolean));
const ask = (q, say, extra, chip) => h('div', { class: 'sd7-ask' }, h('h2', { class: 'sd7-q' }, q), chip || null, say ? h('p', { class: 'sd7-say' }, say) : null, extra || null);

/** Since the last check-in (team, today, a check-in made today and not expired): the old look's rule. */
function sinceOf(b, team, tz) {
  return team && b.isToday && SD.checkInToday(b.call, b.today, tz) && b.war.live && b.war.live.date === b.today
    ? SD.sinceWindow(b.war.live.hours, Date.parse(b.call.asOf), tz) : null;
}

/* ---------- the sale strip ---------- */
function strip({ b, st, ctx, open, tz, nowMs }) {
  const name = SD.saleName(b.war, b.day);
  const pips = SD.pips(b.sale, b.today, b.day).map(p => {
    const label = `Day ${p.n}, ${p.label}${p.state === 'today' ? ', today' : p.state === 'future' ? ', not started' : ''}`;
    const el = h('button', { type: 'button', class: 'sd7-pip ' + p.state + (p.on ? ' on' : ''), 'aria-pressed': String(p.on), 'aria-label': label, title: p.label, disabled: p.state === 'future' ? '' : null }, String(p.n));
    if (p.state !== 'future') el.addEventListener('click', () => open && open(p.date));
    return el;
  });
  const back = !b.isToday && st.state === 'live' ? btn('Back to today', { icon: 'back', onClick: () => open && open(b.today) }) : null;
  return h('div', { class: 'sd7-strip' },
    h('span', { class: 'sd7-sale' }, ic('flame'), h('b', null, name), h('span', null, st.label)),
    pips.length ? h('div', { class: 'sd7-pips', role: 'group', 'aria-label': 'Sale days' }, pips) : null,
    back,
    !b.isToday ? h('span', { class: 'sd7-meta' }, 'Showing ', h('b', null, SD.dayName(b.day))) : null,
    b.isToday && st.state !== 'after' ? h('span', { class: 'sd7-meta', title: 'Brand time' }, ic('clock'), SD.clock(nowMs, tz) + ' brand time') : null,
    h('span', { class: 'sd7-meta' }, 'Credited sales: ' + SD.attrWords(ctx.attribution)));
}

/* ---------- one tile row ---------- */
function tileRow({ b, sp, pp, dp, dayWords, spendHot }) {
  const D = b.dayM, win = dayWords + (b.isToday ? ' so far' : '');
  const pop = (title, m, rows, text) => () => metricPop({ title, value: val(m), win, rows: rows.filter(Boolean), text: text || (m && m.stateNote) || null });
  const paceChip = sp && okN(sp.ahead) ? stateChip(sp.ahead >= 0 ? 'good' : 'bad', (sp.ahead >= 0 ? 'Ahead ' : 'Behind ') + usd(Math.abs(sp.ahead))) : null;
  const sub = node => (node ? h('div', { class: 'sd7-tsub' }, node) : null);
  const spendWord = pp && okN(pp.value) && okN(dp.budget) && dp.budget > 0 ? Math.round((pp.value / dp.budget) * 100) + '% of the day budget' : null;
  const scope = M.scopeOf(D.sales).label;
  return h('div', { class: 'l7-krow sd7-krow' },
    tile({ label: 'Store sales', value: D.sales.value, fmt: v => usd(v), src: srcOf(D.sales), win, sub: sub(paceChip),
      onClick: pop('Store sales', D.sales, [['Scope', scope], sp ? ['Day goal', usd(sp.max)] : null, sp && okN(sp.tick) ? ['Plan by now', usd(sp.tick)] : null], 'Store sales are the store\'s own orders less tax. ' + (sp ? sp.text : '')) }),
    tile({ label: 'Ad spend', value: D.spend.value, fmt: v => usd(v), win, cls: spendHot ? 'sd7-hot' : '',
      sub: sub(spendHot ? h('span', { class: 'l7-state bad sd7-over' }, ic('arrow-up'), h('span', null, usd(pp.value - pp.tick) + ' over plan')) : spendWord ? h('span', { class: 'sd7-quiet' }, spendWord) : null),
      onClick: pop('Ad spend', D.spend, ((D.spend.breakdown && D.spend.breakdown.rows) || []).filter(r => !r.negative).map(r => [r.id === 'extra' ? 'Other costs counted as ad spend' : r.label, usd(r.value)]), 'Spend is each platform\'s own. ' + (pp ? pp.text : '')) }),
    tile({ label: 'Orders', value: D.orders.value, fmt: v => fmtValue(v, 'count'), src: srcOf(D.orders), win, onClick: pop('Orders', D.orders, [['AOV', val(D.aov)]]) }),
    tile({ label: 'AOV', value: D.aov.value, fmt: v => fmtValue(v, 'money_precise'), src: srcOf(D.aov), win, onClick: pop('AOV', D.aov, [['Orders', val(D.orders)], ['Store sales', val(D.sales)]]) }),
    tile({ label: 'CAC', value: D.cac.value, fmt: v => fmtValue(v, 'money_precise'), win, sub: sub(okN(D.newCustomers.value) ? h('span', { class: 'sd7-quiet' }, fmtValue(D.newCustomers.value, 'count') + ' new customers') : null),
      onClick: pop('CAC', D.cac, [['New customers', val(D.newCustomers)], ['Ad spend', val(D.spend)]], 'Cost to get a new customer: all ad spend over new customers.') }),
    tile({ label: 'New customer MER', value: D.ncMer.value, fmt: v => SD.merText(v), src: 'tw', win, onClick: pop('New customer MER', D.ncMer, [['New customers', val(D.newCustomers)]], 'New customer sales over all ad spend.') }));
}

/* ---------- Raise, hold or cut? (team, today) ---------- */
function callCard({ b, ctx, tz }) {
  const c = b.call;
  const el = card({ title: 'Budget call', win: c && c.asOf ? 'Check-in ' + SD.clock(Date.parse(c.asOf), tz) : 'Today', cls: 'sd7-call', sub: 'Whether to raise, hold or cut today’s ad budget, from the latest check-in.' });
  if (!c) {
    el.append(stateBox({ kind: 'empty', title: 'No check-in yet today', text: 'The first check-in runs at 8am Central, then every few hours. The ladder beside this reads live.' }));
    return el;
  }
  const tone = callTone(c);
  const next = c.expiresAt ? SD.clock(Date.parse(c.expiresAt), tz) : null;
  el.append(h('div', { class: 'sd7-verdict' },
    h('span', { class: 'sd7-word' + (tone ? ' ' + tone : '') }, tone ? ic(tone === 'good' ? 'arrow-up' : 'arrow-down') : null, c.expired ? 'Old read' : c.label || 'Hold'),
    h('span', { class: 'sd7-quiet' }, c.expired ? 'Wait for the next check-in' : next ? 'Next check-in ' + next : '')));
  if (c.reason) el.append(h('p', { class: 'sd7-reason' }, c.reason));
  /* each move starts from today's live budget: the check-in's figure, moved on by any budget change logged since */
  const list = moveList(liveMoves(b.moves && b.moves.calls, b.changes && b.changes.rows));
  const moves = list.filter(x => x.action && !x.expired && !x.handsOff);
  if (list.length) {
    el.append(h('h3', { class: 'sd7-h3' }, moves.length ? `${moves.length} ${moves.length === 1 ? 'move waits' : 'moves wait'} on your approval` : 'Campaigns in this check-in'),
      h('ul', { class: 'sd7-moves' }, list.map(x => {
        const t = x.action ? callTone(x) : null;
        return h('li', { class: x.action ? 'mv' : 'hold' },
          h('span', { class: 'sd7-mv-n' }, h('b', { title: x.objectName }, x.objectName), h('small', null, x.reason || ''), x.rebased ? h('small', { class: 'sd7-rebased' }, `From the budget changed at ${x.rebased.at ? SD.clock(Date.parse(x.rebased.at), tz) : 'today'}, not the check-in's $${Math.round(x.rebased.from).toLocaleString('en-US')}/day.`) : null),
          h('span', { class: 'sd7-mv-a' + (t ? ' ' + t : '') }, x.action && t ? ic(t === 'good' ? 'arrow-up' : 'arrow-down') : null, h('span', null, x.action ? x.action.summary || x.label : x.label || 'Hold')));
      })));
  }
  const slug = encodeURIComponent(ctx.brand.slug || '');
  const foot = h('div', { class: 'sd7-foot' });
  if (c.handsOff) foot.append(note('Hands off this brand: the check-in reads it, nobody moves its budgets here.'));
  else if (c.expired) foot.append(note('This check-in is out of date (the next one is due, or a budget changed since). Its moves wait for the next check-in.'));
  else {
    foot.append(h('a', { class: 'l7-btn yes sd7-approve', href: approveHref(ctx.brand.id, b.moves && b.moves.slot), target: '_blank', rel: 'noopener' }, ic('check'), h('span', null, moves.length ? 'Approve in the War Room' : 'Open the check-in')));
  }
  foot.append(h('a', { class: 'l7-btn', href: `#/brand/${slug}/ads/meta` }, h('span', null, 'Open Ads')));
  el.append(foot, note('Approval happens in the War Room check-in: one approval step, each move logged in Changes with undo. Nothing changes until someone approves; ' + APP_NAME + ' never raises or cuts a budget on its own.'));
  return el;
}

/* ---------- Are we over break-even? (the ladder) ---------- */
function ladderCard({ b, L, ctx }) {
  const el = card({ title: 'MER vs break-even', win: 'Store MER', cls: 'sd7-lad', sub: 'Where today’s store MER sits between break-even and the goal.',
    how: { text: 'Store MER is online store sales over all ad spend so far today. Break-even is the MER where sales after product cost, delivery and fees just pay for the ads. Between break-even and the goal is the hold zone.', limits: 'Early in the day MER swings a lot: spend lands through the day and orders come in bursts.' } });
  const P = v => pctOf(v, L.max) + '%';
  const tone = r => (r.status === 'Over goal' ? 'good' : r.status === 'Under break-even' ? 'bad' : null); /* red under break-even, ink in the hold zone */
  const row = (r, sub = true) => h('div', { class: 'sd7-lrow' + (r.thick ? ' thick' : '') },
    h('div', { class: 'sd7-ll' }, h('b', null, r.label)),
    h('div', { class: 'sd7-lt' },
      h('div', { class: 'sd7-track' },
        r.tooFew || r.value == null ? h('span', { class: 'sd7-few' }, r.tooFew ? 'Too few orders yet' : r.stateNote || 'No data')
          : h('i', { class: 'sd7-fill' + (tone(r) ? ' ' + tone(r) : ''), style: `width:${P(r.value)}` }),
        L.marks.map(m => h('i', { class: 'sd7-tk ' + m.id, style: `left:${P(m.value)}`, 'aria-hidden': 'true' })))),
    h('div', { class: 'sd7-lv' }, h('b', { class: 'l7-num' }, r.value == null ? '' : SD.merText(r.value)), r.status ? stateChip(tone(r), r.status) : null),
    sub && r.sub ? h('small', { class: 'sd7-lsub' }, r.sub) : null);
  if (L.marks.length) el.append(h('div', { class: 'sd7-marks', 'aria-hidden': 'true' }, h('span'), h('div', { class: 'sd7-mk-row' }, L.marks.map((m, i) => h('span', { class: 'sd7-mk ' + m.id + (pctOf(m.value, L.max) > 78 ? ' left' : ''), style: `left:${P(m.value)};--row:${L.marks.length - 1 - i}` }, `${m.label} ${SD.merText(m.value)}`))), h('span')));
  const last = L.live || L.rows[L.rows.length - 1];
  const axis = h('div', { class: 'sd7-axis', 'aria-hidden': 'true' }, h('span'), h('div', null, h('span', null, '0x'), h('span', null, SD.merText(L.max))), h('span'));
  const item = r => { const x = row(r, r !== last); x.setAttribute('role', 'listitem'); return x; };
  el.append(h('div', { class: 'sd7-ladder', role: 'list', 'aria-label': 'Store MER against ' + L.marks.map(m => `${m.label.toLowerCase()} ${SD.merText(m.value)}`).join(', ') }, L.rows.map(item)));
  if (L.live) el.append(h('div', { class: 'sd7-ladder sd7-live', role: 'list', 'aria-label': 'Triple Whale live since the check-in, every channel, not store MER' }, item(L.live)));
  el.append(axis);
  if (last && last.sub) el.append(h('small', { class: 'sd7-lsub sd7-lsrc' }, last.sub));
  const slug = encodeURIComponent((ctx.brand && ctx.brand.slug) || '');
  const mk = id => { const m = L.marks.find(x => x.id === id); return m ? SD.merText(m.value) : null; };
  el.append(note(`MER = store sales over all ad spend.${mk('hold') ? ` Hold tick ${mk('hold')}: from here to the ${mk('goal') || 'goal'}, budgets stay put.` : ''}${L.live ? ' The since check-in row is Triple Whale live.' : ''}`));
  if (!L.marks.some(m => m.id === 'goal')) el.append(h('p', { class: 'sd7-note' }, 'No MER goal set for this brand. ', h('a', { href: `#/brand/${slug}/settings/index` }, 'Set a goal')));
  return el;
}

/* ---------- How today is building ---------- */
function hoursCard({ b, dayWords }) {
  const d = b.hours || {};
  const el = card({ title: b.isToday ? 'Sales by hour' : 'Sales by hour, ' + dayWords, win: (d.source && d.source.name) || 'Triple Whale', cls: 'sd7-hours', sub: 'Store sales hour by hour, with MER as it built through the day.' });
  if (!Array.isArray(d.sales)) { el.append(stateBox({ kind: d.state === 'error' ? 'error' : 'empty', title: d.state === 'error' ? 'Hours did not load' : 'No hours for this day', text: d.stateNote || 'Hourly sales are kept only for some past days. The day table below has the whole day.' })); return el; }
  const mer = d.mer ? M.rebaseMer(d.mer, b.dayM.mer.value).mer : null;
  const pts = hourPoints(d, mer);
  if (!pts.length) { el.append(stateBox({ kind: 'empty', title: 'No sales yet', text: 'The first hour with a sale shows here.' })); return el; }
  const best = pts.reduce((a, p) => (p.value > a.value ? p : a), pts[0]);
  el.querySelector('.l7-card-h').after(h('p', { class: 'l7-ans' }, `${b.isToday ? 'Best hour so far' : 'Best hour'}: ${best.tip.t}, ${usd(best.value)} in store sales.`));
  /* x labels on fixed hours (12am, 6am, 12pm, 6pm on a phone; every 3 hours wider), so 12pm always shows */
  const step = isPhone() ? 6 : 3, onX = p => p.hour % step === 0;
  const chart = barChart({ points: pts.map(p => ({ label: onX(p) ? p.label : '', value: p.value, tip: p.tip })), axis: v => (v >= 1000 ? '$' + Math.round(v / 100) / 10 + 'K' : '$' + Math.round(v)), bestLabel: 'Best hour', height: isPhone() ? 180 : 240, labelEvery: 1 });
  const xl = chart.querySelector('.l7-xl');
  if (xl) pts.forEach((p, i) => { if (onX(p) && xl.children[i] && xl.children[i].classList) xl.children[i].classList.add('sd7-x'); });
  const tot = pts.reduce((a, p) => ({ sales: a.sales + p.sales, spend: p.spend == null ? a.spend : (a.spend || 0) + p.spend }), { sales: 0, spend: null });
  el.append(withTable(chart, { cols: [{ key: 'label', label: 'Hour', keep: true }, { key: 'sales', label: 'Store sales', num: true, keep: true, fmt: usd }, { key: 'spend', label: 'Ad spend', num: true, fmt: usd }, { key: 'mer', label: 'Running MER', num: true, keep: true, fmt: v => (v == null ? '' : SD.merText(v)) }], rows: pts,
    total: { label: 'Total', sales: tot.sales, spend: tot.spend, mer: tot.spend > 0 ? tot.sales / tot.spend : null } }));
  el.append(note('One bar per hour of store sales, brand time.'));
  return el;
}

/* ---------- Are we on pace? ---------- */
function paceCard({ b, st, sp, pp, dp, dayWords, spendHot }) {
  const el = card({ title: 'Day goal pace', win: dayWords + (b.isToday ? ' so far' : ''), cls: 'sd7-pace', sub: 'Sales and spend so far against the day’s goal and budget.' });
  if (st.state === 'before') { el.append(stateBox({ kind: 'empty', title: `The sale starts ${SD.monthDay(b.sale.start)}`, text: 'Pace against the day goals starts then.' })); return el; }
  /* a closed day that spent past its budget (the bar would run over 100%) warns too */
  const overBudget = !b.isToday && pp && okN(pp.value) && okN(dp.budget) && dp.budget > 0 && pp.value > dp.budget;
  const bar = (title, p, tickWord, ahead) => h('div', { class: 'sd7-pb' },
    h('div', { class: 'sd7-pb-h' }, h('span', null, title), p ? h('b', { class: 'l7-num' }, usd(p.value)) : null),
    p ? h('div', { class: 'sd7-track big' },
      h('i', { class: 'sd7-fill' + (ahead == null ? '' : ahead ? ' good' : ' bad'), style: `width:${pctOf(p.value, p.max)}%` }),
      okN(p.tick) ? h('i', { class: 'sd7-tk now', style: `left:${pctOf(p.tick, p.max)}%`, title: tickWord }) : null) : null,
    h('p', { class: 'sd7-pb-t' }, p ? p.text : 'No day goal in the sale plan.'));
  el.append(bar('Sales against the day goal', sp, 'Plan by now', sp && okN(sp.ahead) ? sp.ahead >= 0 : null),
    bar('Ad spend against the day budget', pp, 'Share of the day gone', spendHot || overBudget ? false : null));
  if (spendHot) el.append(h('p', { class: 'sd7-pb-t sd7-hot-t' }, `Spend is ${usd(pp.value - pp.tick)} ahead of plan while MER is weak.`));
  el.append(note(b.isToday ? 'The tick is where the plan says we should be by now.' : 'The whole day against its goal and budget.'));
  return el;
}

/* ---------- What changed today ---------- */
function changesCard({ b, ctx, tz, dayWords }, paired = false) {
  const el = card({ title: b.isToday ? "Today's changes" : 'Changes, ' + dayWords, win: paired ? 'The 6 newest' : 'The 8 newest', cls: 'sd7-chg', sub: 'Budget, ad and email changes made on this day, newest first.' });
  const n = paired ? 6 : 8;
  const rows = SD.recentChanges(b.changes && b.changes.rows, n);
  if (b.changes && b.changes.state === 'error') el.append(stateBox({ kind: 'error', title: 'Changes did not load', text: b.changes.stateNote || 'Try again.' }));
  else if (!rows.length) el.append(stateBox({ kind: 'empty', title: 'No changes on this day', text: 'Budget, ad and email changes show here as they happen.' }));
  else el.append(h('ol', { class: 'sd7-chl' }, rows.map(r => h('li', null, h('time', { datetime: r.at }, SD.clock(Date.parse(r.at), tz)), h('span', { class: 'sd7-chs' }, h('span', null, M.wholeMoney(r.summary)), r.actor ? h('small', null, r.actor) : null)))));
  el.append(h('div', { class: 'sd7-foot' }, h('a', { class: 'l7-btn', href: `#/brand/${encodeURIComponent(ctx.brand.slug || '')}/changes/index` }, h('span', null, 'All changes'), ic('chevron-right'))));
  return el;
}

/* ---------- The sale, day by day ---------- */
function daysCard({ b, st, open }) {
  const T = SD.dayTable({ plan: b.war.plan, sales: b.saleM.sales.series, spend: b.saleM.spend.series, today: b.today, sale: b.sale });
  const goalNote = b.goal && okN(b.goal.value) ? `MER goal ${SD.merText(b.goal.value)}` : 'No MER goal set';
  const el = card({ title: st.state === 'after' ? 'Sale by day' : 'Sale days vs goal', win: `${SD.monthDay(b.sale.start)} to ${SD.monthDay(b.sale.end)}`, cls: 'sd7-days', sub: 'Each day of the sale: its sales goal, what it sold and how far over or under.',
    answer: T.total.gapDays ? `Finished days are ${T.total.gap >= 0 ? usd(T.total.gap) + ' over' : usd(-T.total.gap) + ' under'} their goals at ${SD.merText(T.total.mer)} MER so far. ${goalNote}.` : `No finished sale day yet. ${goalNote}.` });
  /* today's gap: the number, then "so far" on its own line, so a narrow cell never runs into MER */
  const gapCell = (v, r) => (v == null || r.future ? '' : r.today ? h('span', { class: 'sd7-quiet sd7-sofar' }, h('span', null, (v >= 0 ? '+' : '−') + usd(Math.abs(v))), h('small', null, 'so far')) : gapChip(v));
  const canOpen = r => !r.future && r.date !== b.day;
  const rows = T.rows.map(r => ({ ...r, name: r.label + (r.today ? ' (today)' : '') }));
  const tbl = table7({ cols: [
    { key: 'name', label: 'Day', keep: true, sort: false, fmt: (v, r) => (r.date === b.day && !r.today ? v + ' (showing)' : v) },
    { key: 'goal', label: 'Goal', num: true, sort: false, keep: true, fmt: usd },
    { key: 'actual', label: 'Actual', num: true, sort: false, keep: true, fmt: (v, r) => (r.future ? '' : usd(v)) },
    { key: 'gap', label: 'Gap', num: true, sort: false, keep: true, fmt: gapCell },
    { key: 'spend', label: 'Spend', num: true, sort: false, fmt: (v, r) => (r.future ? '' : usd(v)) },
    { key: 'mer', label: 'MER', num: true, sort: false, keep: true, fmt: (v, r) => (r.future ? '' : SD.merText(v)) },
  ], rows, onRow: r => { if (canOpen(r) && open) open(r.date); },
  total: { name: 'Total', goal: T.total.goal, actual: T.total.actual, gap: T.total.gap, spend: T.total.spend, mer: T.total.mer, future: false, today: false } });
  /* only a day you can open looks pressable: the day on screen and days not started lose the row affordance */
  const trs = typeof tbl.all === 'function' ? tbl.all(x => x.tagName === 'TR' && x.parent && x.parent.tagName === 'TBODY') /* the node test DOM */ : [...tbl.querySelectorAll('tbody tr')];
  trs.forEach((tr, i) => { if (rows[i] && !canOpen(rows[i])) { tr.classList.remove('go'); tr.removeAttribute('tabindex'); tr.setAttribute('aria-disabled', 'true'); } });
  el.append(tbl);
  const openable = rows.filter(canOpen).length;
  el.append(note((T.total.gapDays ? 'Total gap: finished days only. ' : '') + (openable ? (b.isToday ? 'Tap a past day to open it.' : 'Tap another day to open it.') : '') + (b.saleM.spend.seriesNote ? ' ' + b.saleM.spend.seriesNote + '.' : '')));
  return el;
}

/* the day gap: "Down $1,597" on a wide row, "−$1,597" (a real minus) in the stacked phone row */
function gapChip(v) {
  const el = stateChip(v >= 0 ? 'good' : 'bad', (v >= 0 ? 'Up ' : 'Down ') + usd(Math.abs(v)));
  const last = el.lastChild; if (last && last.nodeType === 3) last.remove();
  el.append(h('span', { class: 'sd7-long' }, (v >= 0 ? 'Up ' : 'Down ') + usd(Math.abs(v))), h('span', { class: 'sd7-short', 'aria-hidden': 'true' }, (v >= 0 ? '+' : '−') + usd(Math.abs(v))));
  return el;
}

/* ---------- Where today's sales came from ---------- */
function channelsCard({ b, ctx, dayWords }) {
  const spend = b.dayM.spend, store = b.dayM.sales, nc = b.dayM.newCustomers;
  const spendRows = spend.breakdown ? spend.breakdown.rows.filter(r => !r.negative).map(r => ({ id: r.id, label: r.id === 'extra' ? 'Other costs counted as ad spend' : r.label, value: r.value })) : [];
  const storeOff = store.state === 'not_connected' || store.state === 'error';
  const NAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };
  const fails = Array.isArray(b.spendFails) && b.spendFails.length ? b.spendFails : (spend.missing || []).map(id => NAME[id] || id);
  const t = M.sourceRows({ spend: spendRows, credit: storeOff ? [] : (b.credit && b.credit.rows) || [], store: storeOff ? null : store.value, newCustomers: storeOff ? null : nc.value, outside: ['amazon'] });
  const el = card({ title: b.isToday ? "Sales by channel today" : 'Sales by channel, ' + dayWords, win: SD.attrWords(ctx.attribution), cls: 'sd7-ch', sub: 'How much of the day’s store sales each channel was credited with, next to its spend.',
    answer: t.rows.length && okN(t.total.sales) ? `${usd(t.total.sales)} in store sales on ${usd(t.total.spend)} of ad spend. The rows add up to the store.` : null });
  if (!t.rows.length) { el.append(stateBox({ kind: 'empty', title: 'No spend and no sales on this day' })); return el; }
  const slug = encodeURIComponent(ctx.brand.slug || '');
  const parts = t.rows.filter(r => !r.outside && okN(r.sales) && r.sales > 0).map(r => ({ label: r.label, value: r.sales, color: CH_COLOR[r.id] || 'var(--direct)' }));
  if (parts.length > 1 && parts.length <= 6) el.append(stackBar({ parts, fmt: usd, label: 'Share of store sales' }));
  el.append(table7({ cols: [
    { key: 'label', label: 'Channel', keep: true },
    { key: 'spend', label: 'Ad spend', num: true, keep: true, fmt: v => (v == null ? '' : usd(v)) },
    { key: 'sales', label: 'Credited sales', num: true, keep: true, fmt: v => (v == null ? '' : usd(v)) },
    { key: 'salesShare', label: 'Share of store', num: true, fmt: v => (v == null ? '' : Math.round(v * 100) + '%') },
    { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: v => (v == null ? '' : SD.merText(v)) },
  ], rows: t.rows.map(r => ({ ...r, name: r.label })), sortKey: null,
  onRow: r => { if (['meta', 'google', 'tiktok', 'amazon'].includes(r.id)) location.hash = `#/brand/${slug}/ads/${r.id}`; },
  total: { label: 'Store', spend: t.total.spend, sales: t.total.sales, salesShare: null, roas: null } }));
  const notes = [];
  if (t.over) notes.push(`Platforms claim ${usd(t.credited)}, the store sold ${usd(t.total.sales)}: ${usd(t.over)} is claimed by more than one platform.`);
  if (fails.length) notes.push(`${fails.join(' and ')} spend did not load.`);
  if (store.state === 'error') notes.push('Store sales did not load, so there is no remainder row.');
  if (!b.credit || b.credit.state === 'error') notes.push('Credited sales did not load' + (b.credit && b.credit.stateNote ? ': ' + b.credit.stateNote : '') + '.');
  if (b.credit && b.credit.pending) notes.push('Today is still being credited.');
  notes.push('ROAS = credited sales over channel spend.');
  el.append(note(notes.join(' ')));
  return el;
}

/* ---------- Top ads today ---------- */
function adsCard({ b, ctx, dayWords }) {
  const A = b.ads || {};
  const all = SD.topAds(A.rows || [], 6);
  const list = all.length >= 6 ? all : all.length >= 4 ? all.slice(0, 4) : all; /* 4 or 6 fill the rows; never 5 */
  const el = card({ title: b.isToday ? 'Top ads today' : 'Top ads on ' + dayWords, win: 'By credited sales', cls: 'sd7-ads', sub: 'The ads with the most credited sales on this day.' });
  if (A.state === 'error') { el.append(stateBox({ kind: 'error', title: 'Ads did not load', text: A.stateNote || 'Try again.' })); return el; }
  if (!list.length) { el.append(stateBox({ kind: 'empty', title: 'No ad has a credited sale yet', text: 'The first ad with a sale shows here.' })); return el; }
  const slug = encodeURIComponent(ctx.brand.slug || '');
  el.append(adWall(list.map((a, i) => adTile({ ad: { name: a.name, thumb: a.thumb, mediaType: a.mediaType }, best: i === 0 && list.length > 1,
    stats: [{ label: 'Credited sales', value: usd(a.revenue) }, { label: 'ROAS', value: okN(a.roas) ? SD.merText(a.roas) : 'No data' }],
    set: a.adsetName ? { name: a.adsetName } : null, onOpen: () => { location.hash = `#/brand/${slug}/ads/meta`; } })), { label: 'Top ads' }));
  const wall = el.querySelector('.l7-adwall'); if (wall && wall.classList) wall.classList.add('sd7-n' + list.length);
  /* the ads are a per-ad read and the Meta row above is a per-channel read: if the shown ads add up past the Meta row,
     say so instead of letting two numbers quietly disagree */
  const metaRow = b.credit && Array.isArray(b.credit.rows) ? b.credit.rows.find(r => r.id === 'meta') : null;
  const shown = list.reduce((t, a) => t + (okN(a.revenue) ? +a.revenue : 0), 0);
  const over = metaRow && okN(metaRow.revenue) && shown > +metaRow.revenue * 1.005;
  el.append(note('Credited: ' + SD.attrWords(ctx.attribution) + '. Spend: Meta.' + (over ? ` These ads add up to ${usd(shown)}, more than the ${usd(metaRow.revenue)} on the Meta row: the per-ad read credits some sales the channel read does not.` : '')));
  return el;
}

/* the ladder rows read in zones: over goal, the hold zone (break-even to goal), under break-even. Only over goal is green
   and only under break-even is red, so the live row, its pill and the call above it never disagree on color. */
function zoneRows(L, be, hold, goal) {
  const okv = v => v != null && isFinite(+v);
  const word = v => (!okv(v) ? null : okv(goal) && v >= goal ? 'Over goal' : okv(be) && v < be ? 'Under break-even' : okv(hold) && v < hold ? 'Under the hold line' : okv(goal) ? 'Hold zone' : null);
  [...L.rows, L.live].forEach(r => { if (r && !r.tooFew && okv(r.value)) r.status = word(+r.value); });
}

/* the hour tooltip never outlives what it points at: hidden on any scroll, a route change and when a panel opens.
   The kit already hides it on scroll and hashchange (kit/v7.js tipEl); the pointer can sit still over a bar while the
   page scrolls under it and pointermove fires again, so this page also hides it on wheel/touch and on a panel opening. */
let TIP_GUARD = false;
function tipGuard() {
  if (TIP_GUARD || typeof addEventListener !== 'function') return;
  TIP_GUARD = true;
  const off = () => hideTip();
  addEventListener('scroll', off, { passive: true, capture: true });
  addEventListener('wheel', off, { passive: true, capture: true });
  addEventListener('touchmove', off, { passive: true, capture: true });
  addEventListener('hashchange', off);
  addEventListener('popstate', off);
  if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
    new MutationObserver(list => { if (list.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('dialog, [role=dialog], .l7-pop, .l7-sheet') || n.querySelector?.('dialog, [role=dialog]'))))) off(); }).observe(document.body, { childList: true });
  }
}
