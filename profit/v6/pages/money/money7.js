/* Agency > Money on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7, ?v7=1).
   index.js hands off here only in the new look; the old look never loads this file. Same reads (reads.js) and the
   same pure model (model.js) as the old page. Read only: setting costs and moving a billing day stay in the current
   app (links). Plan: page-plan-money.md (2026-12-06).

   The page's question: is each client making us money this month?
   Top to bottom (one page, no tabs):
     1. The question and its answer ("5 of 7 clients make money this month; Grunk costs us $1,240 more than it pays.")
     2. One tile row, three tiles: Margin (the one ember highlight), Money in, Next 30 days billed. Each opens how it
        is worked out and goes to its section.
     3. Margin per client, worst first: a bar per client (money in, the kept share in ember, the cost share sunk; a
        loss runs the cost past money in) with a Table switch (money in, team cost, AI cost,
        kept, kept %, and the totals row checked with addsUp). A row opens the client sheet: this month, the AI
        split, the hours, and the months before.
     4. Money coming in: every linked retainer by its next invoice (amount, billing day, status, card), MRR. Past due
        and no card say so in words. A brand with no subscription linked is named once under the list.
   The month picker sits in the top bar from 1100px up, in the page head under that. Address: ?month=YYYY-MM&client=<brand id> (the sheet).
   A number that was not read is a state, never $0: team cost "Not set", the Ledger down "Could not read the Ledger".
   Money in is the Ledger's client income only: a transfer such as the Mobius loan to Lucky is never money in.
   A teammate, a client and See as client get the owner's-page state and nothing is read. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, tile, sheet7, metricPop, stateBox, skeleton7, pageAsk, select7, statGrid, well, table7, withTable, btn, showTip, hideTip } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { money } from '../../fmt.js';
import { localDate } from '../../window.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { canSeeMoney, MONTH_RE, monthOptions, monthName, strip, trust, marginTable, billingRows, upcoming, statusOf } from './model.js';
import { moneyRead, economicsFor, billingBrands, thisMonth, oldestAsOf, localToday } from './reads.js';
import { MONEY7_CSS } from './money7-css.js';
import { isSample } from '../../data.js';

export const OLD_HREF = '../?open=economics&act=all';
const usd = v => (v == null ? '' : money(v));
export const pctText = v => (v == null ? '' : (Math.round(v * 10) / 10).toLocaleString('en-US') + '%');
const day = d => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch { return d; } };
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const oldLink = (text, href = OLD_HREF) => h('a', { class: 'l7-btn quiet', href, target: '_blank', rel: 'noopener' }, ic('external'), h('span', null, text));
/* where the writes live today (the current app): people’s costs on Tools > Agency economics, a billing day on the
   brand's Settings > The brand > Retainer billing */
const costsLink = () => oldLink('Set people’s costs in Tools > Agency economics');
const billLink = id => oldLink(id ? 'Move the billing day in Settings > The brand' : 'Move a billing day in a brand’s Settings > The brand', '../?open=settings' + (id ? '&act=' + encodeURIComponent(id) : ''));
/* a word with its icon, never color alone (stateChip draws an arrow, which reads as a trend here) */
export const word = (tone, icon, text) => h('span', { class: 'l7-state l7-mn-w' + (tone ? ' ' + tone : '') }, ic(icon), text);
/* replaceChildren with the empty slots left out (a bare null would print the word) */
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter(k => k != null && k !== false));
const nil = label => h('span', { class: 'l7-mn-nil', 'aria-label': label }, '-');
const AI_KINDS = [['strategist', 'Strategist'], ['ideas', 'Ideas'], ['studio', 'Studio'], ['tagging', 'Tagging'], ['client_ask', 'Client questions']];
/* a transfer is never a payer to match: the loan to Lucky and its repayments leave the gap chips */
const LOAN = /\bloan\b|transfer/i;

/* ---------- pure (tests/money-v7.mjs) ---------- */
/** Clients, worst first: the rows that can be judged (margin known), losses first, then the rest by kept $. */
export function worstFirst(rows) {
  return (rows || []).slice().sort((a, b) => (a.margin == null) - (b.margin == null) || ((b.margin ?? 0) < 0) - ((a.margin ?? 0) < 0) || (a.margin_pct ?? a.margin ?? 0) - (b.margin_pct ?? b.margin ?? 0) || (a.margin ?? 0) - (b.margin ?? 0) || String(a.name).localeCompare(String(b.name)));
}
/** The guard on every margin (plan, Guards 2): a client's margin shows only when its inputs are real, read from what
    the economics answer carries, never guessed. retainer: the Ledger has money in from it this month; team time: team
    cost is set, the client has an Asana project and the row carries a team cost; tools: the row carries an AI cost.
    A client missing one gets needs: ['retainer' | 'team time' | 'tools'], no margin, and is left out of the totals.
    "AI not tied to a client" is agency cost and stays in the total. The Ledger down is its own state (no margins). */
export function judgeRows(econ) {
  const e = econ || {}, m = marginTable(e), s = strip(e);
  const raw = new Map((e.rows || []).map(r => [r.brand, r]));
  const rows = m.rows.map(r => {
    if (r.unassigned) return { ...r, needs: [] };
    const x = raw.get(r.id) || {}, needs = [];
    if (!s.ledger && !(r.revenue > 0)) needs.push('retainer');
    if (!s.people || r.asana === false || x.team_cost == null || x.team_cost === '') needs.push('team time');
    if (x.ai_cost == null || x.ai_cost === '') needs.push('tools');
    return needs.length ? { ...r, needs, margin: null, margin_pct: null } : { ...r, needs };
  });
  const ok = rows.filter(r => !r.needs.length && (r.unassigned || r.margin != null));
  const r2 = n => Math.round(n * 100) / 100;
  const sum = k => r2(ok.reduce((t, r) => t + (r[k] || 0), 0));
  const left = rows.filter(r => !r.unassigned && r.needs.length);
  const total = { name: 'Total', revenue: s.ledger ? null : sum('revenue'), team_cost: s.people ? sum('team_cost') : null, ai_cost: sum('ai_cost'),
    margin: s.ledger || !ok.some(r => !r.unassigned) ? null : sum('margin') };
  total.margin_pct = total.margin != null && total.revenue > 0 ? Math.round(total.margin / total.revenue * 1000) / 10 : null;
  return { rows, total, left, check: m.check, ledger: s.ledger };
}
export const needsText = r => 'Needs ' + r.needs.join(' and ');
/** Who cannot be told yet, in brackets: "Copper Kettle Pets needs team time, Fairway Supply needs a retainer". Past
    three names it counts by what is missing ("3 need a retainer, 1 needs team time"). */
export function leftLine(left) {
  if (!left.length) return '';
  const a = n => (n === 'retainer' ? 'a retainer' : n);
  if (left.length <= 3) return left.map(r => r.name + ' needs ' + r.needs.map(a).join(' and ')).join(', ');
  const by = {}; left.forEach(r => { by[r.needs[0]] = (by[r.needs[0]] || 0) + 1; });
  return Object.entries(by).map(([k, n]) => n + (n === 1 ? ' needs ' : ' need ') + a(k)).join(', ');
}
/** The answer line under the question. Every client is counted: "2 of 4 clients make money this month; 2 cannot be
    told yet (...)". econ: the economics answer; bill: billingRows (may still be reading). */
export function answerLine(econ, bill = []) {
  if (!econ) return '';
  const s = strip(econ), j = judgeRows(econ);
  const late = bill.filter(r => r.state === 'ok' && (r.status === 'past_due' || r.status === 'unpaid')).map(r => r.name);
  const lateText = late.length ? ' ' + late.join(' and ') + (late.length === 1 ? ' is past due.' : ' are past due.') : '';
  if (s.ledger) return 'Could not read the Ledger, so money in is not known for ' + monthName(econ.month).split(' ')[0] + '.' + lateText;
  const clients = j.rows.filter(r => !r.unassigned);
  if (!clients.length) return 'No client paid, had work done or used AI in ' + monthName(econ.month) + '.' + lateText;
  const told = clients.filter(r => !r.needs.length && r.margin != null);
  const n = j.left.length;
  const leftText = n ? n + ' can’t be judged yet (' + leftLine(j.left) + ')' : '';
  if (!told.length) return 'No client margin can be worked out yet. ' + leftText + '.' + lateText;
  const making = told.filter(r => r.margin > 0).length;
  const worst = worstFirst(told)[0];
  const lead = making + ' of ' + clients.length + (clients.length === 1 ? ' client makes' : ' clients make') + ' money ' + (econ.current ? 'this month' : 'in ' + monthName(econ.month).split(' ')[0]);
  const lose = worst && worst.margin < 0 ? '. ' + worst.name + ' costs us ' + money(-worst.margin) + ' more than it pays' : '';
  return lead + lose + (leftText ? '. ' + leftText : '') + '.' + lateText;
}
/** One scale for every bar: the biggest of money in and cost across the judged rows is the full track (0..100). */
export function barScale(rows) {
  const v = rows.flatMap(r => [r.revenue, (r.team_cost || 0) + (r.ai_cost || 0)]).filter(x => x != null && isFinite(x) && x > 0);
  const span = Math.max(0, ...v) || 1;
  return { span, w: x => Math.max(0, Math.min(100, ((x || 0) / span) * 100)) };
}
/** Retainer flags in words: past due, unpaid, an auto charge with no card. */
export function retainerFlags(r) {
  const out = [];
  if (r.status === 'past_due' || r.status === 'unpaid') out.push(statusOf(r.status).text);
  if (!r.card && r.collection === 'Auto charge') out.push('No card');
  return out;
}

/* ---------- a local part: the margin bar (signature). Each bar is money in: the kept share in ember, the team and AI
   cost share sunk, so the bar itself shows the margin. A loss draws the cost running past money in, in the bad tone,
   with the word Loss. A client missing an input gets no track, only a line saying what it needs. ---------- */
function marginBars({ rows, label, onPick }) {
  const sc = barScale(rows.filter(r => r.margin != null));
  const list = h('ol', { class: 'l7-mn-div', 'aria-label': label });
  rows.forEach(r => {
    const known = r.margin != null, neg = known && r.margin < 0;
    const cost = (r.team_cost || 0) + (r.ai_cost || 0);
    const sub = r.asana === false ? 'No Asana project' : r.noRevenue ? 'Nothing paid' : r.revenue != null ? usd(r.revenue) + ' in' : null;
    const name = h('span', { class: 'l7-mn-dn' }, h('b', null, r.name), sub ? h('small', null, sub) : null);
    let kids;
    if (!known) {
      const need = r.needs && r.needs.length ? needsText(r) : r.revenue == null ? 'Could not read the Ledger' : 'Not worked out';
      kids = [name, h('span', { class: 'l7-mn-need' }, ic('info'), h('span', null, need + (r.needs && r.needs.length ? ', left out of the total' : '')))];
    } else {
      const inW = sc.w(r.revenue), costW = sc.w(cost);
      const bar = neg
        ? [h('i', { class: 'l7-mn-cost', style: `left:0;width:${inW.toFixed(2)}%` }), h('i', { class: 'l7-mn-over', style: `left:${inW.toFixed(2)}%;width:${Math.max(0.8, costW - inW).toFixed(2)}%` }), h('span', { class: 'l7-mn-edge', style: `left:${inW.toFixed(2)}%`, 'aria-hidden': 'true' })]
        : [h('i', { class: 'l7-mn-cost', style: `left:0;width:${Math.min(inW, costW).toFixed(2)}%` }), h('i', { class: 'l7-mn-kept', style: `left:${Math.min(inW, costW).toFixed(2)}%;width:${Math.max(r.margin ? 0.8 : 0, inW - costW).toFixed(2)}%` })];
      const val = h('span', { class: 'l7-mn-dv' + (neg ? ' neg' : '') }, h('b', null, money(r.margin)), neg ? word('bad', 'alert', 'Loss') : r.margin_pct != null ? h('small', null, pctText(r.margin_pct) + ' kept') : null);
      kids = [name, h('span', { class: 'l7-mn-dt', 'aria-hidden': 'true' }, ...bar), val];
    }
    const aria = [r.name, known ? (neg ? 'loss of ' + money(-r.margin) + ': costs ' + money(cost) + ' on ' + money(r.revenue) + ' in' : 'keeps ' + money(r.margin) + ' of ' + money(r.revenue) + ' in') : r.needs && r.needs.length ? needsText(r).toLowerCase() : 'margin not worked out'].join(', ');
    const el = h('button', { type: 'button', class: 'l7-mn-dr' + (known ? '' : ' q'), 'aria-label': aria }, ...kids);
    if (known) el.addEventListener('pointermove', e => showTip(e.clientX, e.clientY, { t: r.name, v: money(r.margin) + (neg ? ' loss' : ' kept'), s: usd(r.revenue) + ' in, ' + usd(r.team_cost) + ' team, ' + money(r.ai_cost || 0) + ' AI' }));
    el.addEventListener('pointerenter', () => list.classList.add('hov'));
    el.addEventListener('pointerleave', () => { list.classList.remove('hov'); hideTip(); });
    el.addEventListener('click', () => { hideTip(); onPick(r, el); });
    list.append(h('li', null, el));
  });
  const legend = h('div', { class: 'l7-mn-leg', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'k' }), 'Kept'), h('span', null, h('i', { class: 'c' }), 'Team and AI cost'), rows.some(r => r.margin != null && r.margin < 0) ? h('span', null, h('i', { class: 'o' }), 'Cost past money in') : null);
  return h('div', { class: 'l7-mn-chart' }, legend, list);
}

let ALIVE = false, TICKET = 0, UNLISTEN = null, FRESH_NEXT = false;
if (typeof addEventListener === 'function') addEventListener('lx:refresh', () => { if (ALIVE) FRESH_NEXT = true; });

export function renderMoney7(el, ctx) {
  addStyles('mn7-css', MONEY7_CSS);
  const my = ++TICKET;
  ALIVE = true;
  ctx.setHead({ title: 'Money' });
  /* the guard comes before any read: only the real owner, never See as client */
  if (!canSeeMoney(ctx.session)) { el.replaceChildren(h('div', { class: 'l7 l7-mn' }, stateBox({ kind: 'noaccess', title: 'Owner\'s page', text: 'Money is for the owner only.' }))); return; }
  const live = () => my === TICKET && ALIVE;
  const q = query();
  const st = { month: MONTH_RE.test(q.get('month') || '') ? q.get('month') : thisMonth(), econ: null, asOf: null, err: null, answers: {}, run: 0, opened: false };
  const fresh0 = FRESH_NEXT; FRESH_NEXT = false;
  const brands = billingBrands(ctx.session);
  /* the sample world builds its invoice dates from this browser's own day, so the page counts from the same day */
  const today = isSample() ? localToday() : localDate('America/Chicago');

  const askEl = h('div'), pickEl = h('div', { class: 'l7-mn-pick' }), trustEl = h('div', { class: 'l7-mn-trust' }), tilesEl = h('div', { class: 'l7-krow l7-mn-tiles' });
  const cliCard = card({ title: 'Margin per client', cls: 'l7-mn-cli', id: 'mn-clients', sub: 'Money in from each client, less the team time and AI they took. Team cost is an estimate.' });
  const cliBody = h('div', { class: 'l7-mn-body' }); cliCard.append(cliBody);
  const inCard = card({ title: 'Money in', cls: 'l7-mn-in', id: 'mn-in', sub: 'What each brand is billed, and what is due in the next 30 days.' });
  const inBody = h('div', { class: 'l7-mn-body' }); inCard.append(inBody);
  el.replaceChildren(h('div', { class: 'l7 l7-mn' }, h('div', { class: 'l7-mn-top' }, askEl, pickEl), tilesEl, trustEl, cliCard, inCard));

  const bill = () => billingRows(brands, st.answers);
  const win = () => (st.econ ? (st.econ.current ? monthName(st.econ.month).split(' ')[0] + ' so far' : monthName(st.econ.month)) : monthName(st.month));

  function head() {
    const opts = monthOptions(st.econ, st.month);
    const pick = select7({ value: st.month, label: 'Month', options: opts.length ? opts : [{ value: st.month, label: monthName(st.month) }], onChange: v => { if (v === st.month) return; st.month = v; setParam('month', v === thisMonth() ? null : v); readEcon(); } });
    const failed = Object.values(st.answers).some(a => a && a.state === 'error') || !!st.err;
    const src = [headSource({ id: 'money', name: 'Stripe, Ledger and costs', asOf: oldestAsOf(st.answers) || st.asOf, error: failed ? 'failed' : null, shelf: SHELF.hourly })];
    /* the top bar holds the picker from 1100px up; under that it sits in the page head under the question (CSS) */
    const pick2 = select7({ value: st.month, label: 'Month', options: opts.length ? opts : [{ value: st.month, label: monthName(st.month) }], onChange: v => { if (v === st.month) return; st.month = v; setParam('month', v === thisMonth() ? null : v); readEcon(); } });
    pickEl.replaceChildren(pick2.el);
    ctx.setHead({ title: 'Money', asOf: headAsOf(src), sources: src, actions: h('div', { class: 'l7 l7-mn-head' }, pick.el) });
  }

  function drawAsk() {
    askEl.replaceChildren(pageAsk({ q: 'Is each client making us money this month?', a: st.err ? 'Agency money did not load.' : st.econ ? answerLine(st.econ, bill()) : 'Reading the Ledger, team time and AI cost.' }));
  }

  const goTo = id => () => { const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
  function drawTiles() {
    if (st.err) { tilesEl.replaceChildren(stateBox({ kind: 'error', title: 'Could not read agency money', text: st.err, action: 'Try again', onAction: () => readEcon({ fresh: true }) })); return; }
    const up = upcoming(bill(), today, 30), reading = bill().some(r => r.state === 'loading');
    const nextTile = reading ? tile({ label: 'Next 30 days billed', text: 'Reading', sub: h('div', { class: 'l7-wn' }, 'From Stripe'), cls: 'l7-mn-st' })
      : tile({ label: 'Next 30 days billed', value: up.total, fmt: money, sub: h('div', { class: 'l7-wn' }, up.list.length + (up.list.length === 1 ? ' invoice' : ' invoices') + ', from Stripe'), onClick: () => {
        metricPop({ title: 'Next 30 days billed', value: money(up.total), win: 'Invoices dated ' + day(today) + ' to the next 30 days', rows: [...up.list.map(x => [day(x.date) + ', ' + x.name, money(x.amount)]), ['Monthly retainers (MRR)', money(up.mrr)]],
          text: 'From each linked Stripe subscription\'s next invoice. MRR counts active, trial and past due retainers.', actions: [btn('Go to money coming in', { onClick: () => { document.querySelector('.l7-sheet .l7-x')?.click(); goTo('mn-in')(); } })] });
      } });
    if (!st.econ) { tilesEl.replaceChildren(skeleton7('tiles', { n: 2 }), nextTile); return; }
    const s = strip(st.econ), e = st.econ, w = win();
    const unmatched = (e.unmatched || []).filter(u => !LOAN.test(u.name || ''));
    const close = () => document.querySelector('.l7-sheet .l7-x')?.click();
    const toClients = btn('Go to margin per client', { onClick: () => { close(); goTo('mn-clients')(); } });
    const j = judgeRows(e), jt = j.total;
    const leftRows = j.left.map(r => [r.name + ' (left out)', needsText(r)]);
    const marginTile = jt.margin == null
      ? tile({ label: 'Margin', text: s.ledger ? 'Could not read the Ledger' : 'Needs inputs', cls: 'l7-mn-hot l7-mn-st', onClick: () => metricPop({ title: 'Margin', value: s.ledger ? 'Could not read the Ledger' : 'Needs inputs', win: w, rows: leftRows, text: s.ledger ? 'The Ledger did not answer: ' + s.ledger + '. Try Refresh at the top.' : 'No client has its retainer, team time and tools all in, so no margin yet. Left out: ' + leftLine(j.left) + '.', actions: [costsLink()] }) })
      : tile({ label: 'Margin', value: jt.margin, fmt: money, sub: h('div', { class: 'l7-mn-pct' }, pctText(jt.margin_pct) + ' of money in' + (j.left.length ? ', ' + j.left.length + ' left out' : '')), cls: 'l7-mn-hot', onClick: () => metricPop({ title: 'Margin', value: money(jt.margin) + ', ' + pctText(jt.margin_pct), win: w,
        rows: [['Money in (counted clients)', money(jt.revenue)], ['Less team cost (estimate)', '-' + money(jt.team_cost)], ['Less AI cost', '-' + money(jt.ai_cost, { cents: jt.ai_cost < 1000 })], ['Kept', money(jt.margin)], ...leftRows],
        text: 'Money in less the team time and AI each client took. Team cost is an estimate from Asana time. A client counts only when its retainer, team time and tools are all in.' + (j.left.length ? ' Left out: ' + leftLine(j.left) + '.' : ''), actions: [toClients] }) });
    const inTile = s.money_in == null
      ? tile({ label: 'Money in', text: s.moneyInText, cls: 'l7-mn-st', onClick: () => metricPop({ title: 'Money in', value: s.moneyInText, win: w, text: 'The Ledger did not answer: ' + s.ledger + '.' }) })
      : tile({ label: 'Money in', value: s.money_in, fmt: money, sub: h('div', { class: 'l7-wn' }, 'Paid, from the Ledger'), onClick: () => metricPop({ title: 'Money in', value: money(s.money_in), win: w,
        rows: [...judgeRows(e).rows.filter(r => !r.unassigned && r.revenue).sort((x, y) => y.revenue - x.revenue).map(r => [r.name, money(r.revenue)]), ...(unmatched.length ? [['Not matched to a client (left out)', money(unmatched.reduce((t, u) => t + (+u.amount || 0), 0))]] : [])],
        text: 'Client payments in the Ledger, matched to a brand. Transfers, such as the loan to Lucky and its repayments, are never money in.', actions: [toClients] }) });
    tilesEl.replaceChildren(marginTile, inTile, nextTile);
  }

  function drawTrust() {
    if (!st.econ) { trustEl.replaceChildren(); return; }
    const s = strip(st.econ);
    const chips = trust({ ...st.econ, unmatched: (st.econ.unmatched || []).filter(u => !LOAN.test(u.name || '')) });
    const items = [s.ledger ? word('bad', 'alert', 'Could not read the Ledger') : null, ...chips.map(c => { const n = word(null, c.tone === 'warn' ? 'alert' : 'info', c.text); if (c.names) n.setAttribute('title', c.names.join(', ')); return n; })].filter(Boolean);
    fill(trustEl, ...(items.length ? [h('div', { class: 'l7-mn-chips', role: 'list', 'aria-label': 'Gaps in what was read' }, items.map(x => { x.setAttribute('role', 'listitem'); return x; }))] : []),
      st.econ.model ? h('p', { class: 'l7-mn-model' }, st.econ.model) : null);
  }

  function drawClients() {
    if (st.err) { cliCard.hidden = true; return; }
    cliCard.hidden = false;
    const ans = cliCard.querySelector('.l7-ans'); if (ans) ans.remove();
    if (!st.econ) { cliBody.replaceChildren(skeleton7('rows', { n: 5 })); return; }
    const j = judgeRows(st.econ), m = j;
    if (!j.rows.length) { cliBody.replaceChildren(stateBox({ kind: 'empty', title: 'Nothing this month', text: 'No client paid, had work done or used AI in ' + monthName(st.econ.month || st.month) + '.' })); return; }
    const rows = [...worstFirst(j.rows.filter(r => !r.unassigned)), ...j.rows.filter(r => r.unassigned)];
    const losses = rows.filter(r => !r.unassigned && r.margin != null && r.margin < 0);
    cliBody.before(h('p', { class: 'l7-ans' }, (losses.length ? losses.map(r => r.name + ' loses ' + money(-r.margin)).join('. ') + '.' : rows.some(r => !r.unassigned && r.margin != null) ? 'Every counted client pays more than it costs.' : 'No client margin is worked out yet.') + ' Worst first. Open a row for the client.'));
    const kept = (v, r) => (r.needs && r.needs.length ? h('span', { class: 'l7-mn-q' }, needsText(r)) : v == null ? h('span', { class: 'l7-mn-q' }, r.revenue == null ? 'Could not read' : '-') : v < 0 ? h('span', { class: 'l7-mn-kv neg' }, money(v), word('bad', 'alert', 'Loss')) : money(v));
    const cols = [
      { key: 'name', label: 'Client', fmt: (v, r) => (r.isTotal ? 'Total' : h('span', { class: 'l7-mn-cn' + (r.unassigned ? ' un' : '') }, v, r.unassigned ? h('small', null, 'Agency AI runs') : r.needs.length ? h('small', null, 'Left out of the total') : null)) },
      { key: 'revenue', label: 'Money in', num: true, fmt: v => (v == null ? nil('Could not read the Ledger') : money(v)) },
      { key: 'team_cost', label: 'Team cost', num: true, drop: true, fmt: (v, r) => (v == null || (r.needs && r.needs.includes('team time')) ? h('span', { class: 'l7-mn-q' }, 'Needs team time') : money(v)) },
      { key: 'ai_cost', label: 'AI cost', num: true, drop: true, fmt: v => money(v || 0, { cents: (v || 0) < 1000 }) },
      { key: 'margin', label: 'Kept', num: true, keep: true, fmt: kept },
      { key: 'margin_pct', label: 'Kept %', num: true, keep: true, fmt: v => (v == null ? nil('Not worked out') : h('span', { class: v < 0 ? 'l7-mn-neg' : '' }, pctText(v))) },
    ];
    const t = j.total;
    const total = { name: 'Total', isTotal: true, needs: [], revenue: t.revenue, team_cost: t.team_cost == null ? undefined : t.team_cost, ai_cost: t.ai_cost, margin: t.margin, margin_pct: t.margin_pct };
    const unAI = rows.find(r => r.unassigned && r.ai_cost);
    const chart = marginBars({ rows: rows.filter(r => !r.unassigned), label: 'Margin per client, worst first', onPick: r => open(r) });
    fill(cliBody,
      m.check.ok ? null : h('p', { class: 'l7-mn-warn', role: 'alert' }, ic('alert'), 'The worker total does not match its rows: ' + m.check.off.map(o => o.key.replace(/_/g, ' ') + ' rows ' + usd(o.sum) + ', total ' + usd(o.total)).join('; ') + '.'),
      withTable(chart, { cols, rows, total, onRow: r => open(r), caption: j.left.length ? 'Total counts clients with every input read; ' + j.left.length + ' left out' : 'Total of every client' }, { label: 'Show margin as' }),
      h('div', { class: 'l7-mn-totline' }, h('span', null, 'Total kept'), h('b', null, t.margin == null ? (t.revenue == null ? 'Could not read the Ledger' : 'Needs inputs') : money(t.margin) + (t.margin_pct != null ? ', ' + pctText(t.margin_pct) : '')),
        j.left.length ? h('span', { class: 'l7-mn-q' }, j.left.length + (j.left.length === 1 ? ' client' : ' clients') + ' left out') : null,
        m.check.ok ? h('span', { class: 'l7-mn-ok' }, ic('check'), 'Total matches the rows') : null),
      unAI ? h('p', { class: 'l7-mn-model l7-mn-fn' }, 'AI not tied to a client: ' + money(unAI.ai_cost || 0, { cents: true }) + ' (agency work and tests), counted against the total, not a client.') : null,
      h('div', { class: 'l7-mn-foot' }, costsLink()));
    const want = query().get('client');
    const hit = want && rows.find(r => r.id === want && !r.unassigned);
    if (hit && !st.opened) { st.opened = true; setTimeout(() => { if (live()) open(hit); }, 0); }
  }

  /* the client sheet: this month, the AI split, the hours, and the months before */
  function open(r) {
    if (r.unassigned) {
      metricPop({ title: r.name, value: money(r.ai_cost, { cents: true }), win: win(), text: 'AI runs that were not for one client (agency work, tests). They count against the total margin, not against a client.' });
      return;
    }
    setParam('client', r.id);
    const a = r.ai || {};
    const months = h('div', { class: 'l7-mn-months' }, skeleton7('rows', { n: 3 }));
    const body = h('div', { class: 'l7-mn-sh' },
      statGrid([
        { label: 'Money in', value: r.revenue == null ? 'Could not read' : money(r.revenue) },
        { label: 'Team cost', value: r.team_cost == null || (r.needs || []).includes('team time') ? 'Needs team time' : money(r.team_cost), sub: 'Estimate' },
        { label: 'AI cost', value: money(r.ai_cost || 0, { cents: true }) },
        { label: 'Kept', value: r.needs && r.needs.length ? needsText(r) : r.margin == null ? '-' : money(r.margin), sub: r.margin != null && r.margin < 0 ? word('bad', 'alert', 'Loss') : r.margin_pct != null ? pctText(r.margin_pct) + ' of money in' : null },
      ]),
      h('h3', null, 'AI cost by kind'),
      well('l7-kv', AI_KINDS.map(([k, l]) => h('div', null, h('span', null, l), h('b', null, money(a[k] || 0, { cents: true }))))),
      h('h3', null, 'Team time'),
      well('l7-kv', [['Asana tasks done or moved', r.tasks == null ? '-' : String(r.tasks)], ['Hours (estimate)', r.hours == null ? '-' : String(r.hours)], ['Money in per hour', r.per_hour == null ? '-' : money(r.per_hour)]].map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))),
      r.asana === false ? h('p', { class: 'l7-mn-model' }, 'This client has no Asana project, so no team time is counted for it.') : null,
      h('h3', null, 'Month by month'), months,
      h('div', { class: 'l7-mn-foot' }, costsLink(), billLink(r.id)));
    sheet7({ title: r.name, body, onClose: () => { if (query().get('client') === r.id) setParam('client', null); } });
    /* the months: the one on screen and the two before it, from the same read (kept 10 minutes) */
    const list = monthOptions(st.econ, st.month).map(o => o.value).sort().reverse();
    const at = Math.max(0, list.indexOf(st.month));
    const want = list.slice(at, at + 3);
    Promise.all(want.map(mo => economicsFor(mo).then(x => ({ mo, e: x.data }), () => ({ mo, e: null })))).then(got => {
      if (!live() || !months.isConnected) return;
      const rows = got.map(({ mo, e }) => {
        if (!e) return { id: mo, name: monthName(mo), revenue: null, team_cost: null, margin: null, failed: true };
        const x = judgeRows(e).rows.find(y => y.id === r.id);
        return x ? { id: mo, name: monthName(mo), revenue: x.revenue, team_cost: x.team_cost, margin: x.margin, needs: x.needs } : { id: mo, name: monthName(mo), revenue: 0, team_cost: 0, margin: null, none: true };
      });
      months.replaceChildren(table7({ density: 'compact', rows, cols: [
        { key: 'name', label: 'Month', sort: false },
        { key: 'revenue', label: 'Paid', num: true, keep: true, sort: false, fmt: (v, x) => (x.failed ? 'Did not load' : v == null ? 'Could not read' : money(v)) },
        { key: 'team_cost', label: 'Team cost', num: true, sort: false, fmt: (v, x) => (x.failed ? '' : v == null ? 'Not set' : money(v)) },
        { key: 'margin', label: 'Kept', num: true, keep: true, sort: false, fmt: (v, x) => (x.failed ? '' : x.none ? 'Nothing that month' : x.needs && x.needs.length ? needsText(x) : v == null ? '-' : v < 0 ? h('span', { class: 'l7-mn-kv neg' }, money(v), word('bad', 'alert', 'Loss')) : money(v)) },
      ] }));
    });
  }

  function drawIn() {
    const rows = bill();
    const reading = rows.some(r => r.state === 'loading');
    const up = upcoming(rows, today, 30);
    const ans = inCard.querySelector('.l7-ans'); if (ans) ans.remove();
    if (!brands.length) { inBody.replaceChildren(stateBox({ kind: 'empty', title: 'No brands', text: 'There are no brands on this account yet.' })); return; }
    const linked = rows.filter(r => r.state === 'ok'), none = rows.filter(r => r.state === 'none'), bad = rows.filter(r => r.state === 'error');
    if (!reading) inBody.before(h('p', { class: 'l7-ans' }, money(up.total) + ' due in the next 30 days. Monthly retainers ' + money(up.mrr) + ' from ' + linked.length + ' of ' + rows.length + ' brands.'));
    const byNext = linked.slice().sort((x, y) => String(x.next ? x.next.date : '9').localeCompare(String(y.next ? y.next.date : '9')) || x.name.localeCompare(y.name));
    const cols = [
      /* a past due row is marked (a red rule at its start, CSS), not only its status chip */
      { key: 'name', label: 'Client', sort: false, fmt: (v, r) => h('span', { class: 'l7-mn-cn' + (r.status === 'past_due' || r.status === 'unpaid' ? ' late' : '') }, v, r.customer && r.customer !== v ? h('small', null, r.customer) : null) },
      { key: 'next_date', label: 'Next invoice', keep: true, sort: false, fmt: (v, r) => (r.next ? h('span', { class: 'l7-mn-nx' }, h('b', null, money(r.next.amount)), h('small', null, day(r.next.date))) : nil('No invoice coming')) },
      { key: 'retainer', label: 'Retainer', num: true, drop: true, sort: false, fmt: (v, r) => (v == null ? nil('Not set') : money(v) + (r.interval && r.interval !== 'month' ? ' a ' + r.interval : ' a month')) },
      { key: 'billing_day', label: 'Billing day', drop: true, sort: false, fmt: v => (v ? ord(v) : nil('Not set')) },
      { key: 'status', label: 'Status', keep: true, sort: false, fmt: (v, r) => { const s = statusOf(v); const flags = retainerFlags(r); return h('span', { class: 'l7-mn-sts' }, s.tone === 'bad' ? word('bad', 'alert', s.text) : word(s.tone === 'good' ? 'good' : null, s.tone === 'good' ? 'check' : 'info', s.text), flags.includes('No card') ? word('bad', 'alert', 'No card') : null); } },
      { key: 'collection', label: 'Paid by', drop: true, sort: false, fmt: (v, r) => (v ? v + (r.card ? ', card on file' : v === 'Invoice' ? ', no card' : '') : nil('Not set')) },
    ];
    fill(inBody,
      reading && !linked.length ? skeleton7('rows', { n: 3 }) : h('div', { class: 'l7-mn-intbl' }, table7({ cols, rows: byNext.map(r => ({ ...r, next_date: r.next ? r.next.date : null })), empty: 'No brand has a subscription linked.' })),
      reading ? h('p', { class: 'l7-mn-model', role: 'status' }, 'Reading billing: ' + rows.filter(r => r.state === 'loading').length + ' brands to go.') : null,
      bad.length ? h('p', { class: 'l7-mn-warn', role: 'alert' }, ic('alert'), 'Could not read billing for ' + bad.map(r => r.name + ' (' + r.error + ')').join(', ') + '.') : null,
      none.length ? h('p', { class: 'l7-mn-model' }, 'No subscription linked: ' + none.map(r => r.name).join(', ') + '.') : null,
      h('div', { class: 'l7-mn-foot' }, billLink()));
  }

  function drawAll() { head(); drawAsk(); drawTiles(); drawTrust(); drawClients(); drawIn(); }

  function readEcon({ fresh = false } = {}) {
    const r = ++st.run;
    st.econ = null; st.err = null; st.opened = st.opened || false;
    drawAll();
    moneyRead(ctx.session, { month: st.month, tab: 'margin', fresh, onEcon: e => {
      if (!live() || r !== st.run) return;
      st.econ = e.data; st.asOf = e.asOf;
      const got = e.data && e.data.month;
      if (MONTH_RE.test(String(got || '')) && got !== st.month) { st.month = got; setParam('month', got === thisMonth() ? null : got); }
      drawAll();
    } }).catch(e => { if (!live() || r !== st.run) return; st.err = (e && e.message) || 'Check the connection and try again.'; drawAll(); });
  }
  function readBilling({ fresh = false } = {}) {
    moneyRead(ctx.session, { month: st.month, tab: 'billing', fresh, onEcon: () => {}, onBilling: (id, a) => {
      if (!live()) return;
      st.answers[id] = a;
      head(); drawAsk(); drawTiles(); drawIn();
    } }).catch(() => {});
  }

  /* a typed link that changes only what is after '?': follow the month */
  const onQuery = () => {
    if (!live()) return;
    const mo = MONTH_RE.test(query().get('month') || '') ? query().get('month') : thisMonth();
    if (mo !== st.month) { st.month = mo; readEcon(); }
  };
  if (UNLISTEN) UNLISTEN();
  window.addEventListener('lx:query', onQuery);
  UNLISTEN = () => window.removeEventListener('lx:query', onQuery);

  readEcon({ fresh: fresh0 });
  readBilling({ fresh: fresh0 });
}

export function cleanupMoney7() {
  ALIVE = false; TICKET++;
  if (UNLISTEN) { UNLISTEN(); UNLISTEN = null; }
  hideTip();
}
