/* Reports > Weekly and Monthly on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn by report.js
   render() when html[data-look="v7"] is on; load() is the same function, so the frozen rule is untouched: a sent
   report draws the numbers it was sent with, a draft the numbers that will be sent, live numbers only with no report.

   One question: how did this week (or month) go, and what do we tell the client?
   One job: the team writes the Summary, approves and sends it right where it is read (panel.js makeActions,
   the same named writes as the old team panel). A client and "See as client" read the same page with no controls.

   Top to bottom:
     hero         period stepper and state, Store sales with its change, the plain sentence, bars by day against the
                  period before, the one tile row (Ad spend, Store MER, New customers, Cost per new customer), frozen line
     read         Summary: the approved text; for the team, the editor and Approve and send
     beside it    Month pace (weekly), This week and We need from you (the lines the call put on the report)
     wide         Sales by channel: spend, credited sales, ROAS, new customers, share; adds up to the store
     pairs        Day by day (chart and its table) / The store; Best ads / What we changed
   The layout builder's order (kit/blocks-catalog.js layoutOrder) still picks the blocks and their order; cards pair two
   across in that order, Sales by channel is always wide. The client link (report.html) is public.js, not this file. */

import { h, ic, svgNode } from '../../kit/v7-dom.js';
import { card, fig, heroPanel, barChart, table7, withTable, stateBox, tile, stateChip, btn, sheet7, nameCell, rise } from '../../kit/v7.js';
import { numText } from '../../kit/number.js';
import { playThumb } from '../../kit/admedia.js';
import { sourceLogo } from '../../icons.js';
import { sourceRows, changeSplit, plainStatus, scopeOf } from '../../metrics.js';
import { title as metricTitle } from '../../defs.js';
import { datesLabel } from '../../fmt.js';
import { modelLabel } from '../../sources.js';
import { setChoice } from '../../window.js';
import { confirm as confirmBox, toast } from '../../kit/overlay.js';
import { BLOCK, layoutOrder } from '../../kit/blocks-catalog.js';
import { okN, money, cents, count, ratio, isPhone, short, openMetric } from '../store/v7parts.js';
import { stepPeriod, periodName, withStart, latestPeriod, nextName, addDays, reportState, bestAds, platformRows, spendUnread, addsUpLine, isPlatformChange, weekBuckets, plainNote, liveMoved, FROZEN_MODEL, paceWords, CHANNEL_NAME, channelSpendRows, withEmailRow } from './model.js';
import { panelModel, makeActions, madeWords, previewUrl, channelWords, MAX_READ, AI_NOTE } from './panel.js';
import { reportFrozen } from './reads.js';
import { adThumbs } from '../customers/reads.js';
import { addReport7Css } from './style7.js';
import { deckButton } from './deck.js';

const KIND = { weekly: 'Weekly report', monthly: 'Monthly report' };
const UNIT = { weekly: 'week', monthly: 'month' };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const md = s => (s ? MON[+s.slice(5, 7) - 1] + ' ' + +s.slice(8, 10) : '');
const dow = s => WD[new Date(s + 'T12:00:00Z').getUTCDay()];
const query = () => String(location.hash).split('?')[1] || '';
const base = () => String(location.hash).split('?')[0];
const hrefFor = start => base() + (withStart(query(), start) ? '?' + withStart(query(), start) : '');
const stamp = (iso, tz) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return `${p.weekday} ${p.month} ${p.day}, ${p.hour}:${p.minute} ${p.dayPeriod}`; } catch { return ''; } };
const dayOf = (iso, tz) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return `${p.weekday} ${p.month} ${p.day}`; } catch { return ''; } };
const pctTxt = x => (okN(x) ? (x * 100).toFixed(x < 0.1 ? 2 : 1) + '%' : 'No data');
/* the change against the period before, as an arrow and words (never color alone); lower is better for cost */
function change(cur, prev, unit, { better = 'up' } = {}) {
  if (!okN(cur) || !okN(prev) || !prev) return null;
  const d = cur / prev - 1;
  if (Math.abs(d) < 0.005) return stateChip(null, h('span', null, 'Flat', h('span', { class: 'rp7-lng' }, ' on the ' + unit + ' before')));
  const good = better === 'down' ? d < 0 : d > 0;
  return stateChip(good ? 'good' : 'bad', h('span', null, (d > 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(d * 100)) + '%', h('span', { class: 'rp7-lng' }, ' on the ' + unit + ' before')));
}

/** renderReport7(root, ctx, d, { team, kind, layoutButton, shareButton, refresh, sample }): appends the page and sets the head. */
export function renderReport7(root, ctx, d, opt) {
  addReport7Css();
  const { team, kind } = opt;
  const page = h('div', { class: 'l7 rp7' });
  const busy = () => { page.classList.add('rp7-busy'); page.setAttribute('aria-busy', 'true'); };
  const S = { d, team, kind, ctx, busy, unit: UNIT[kind], refresh: opt.refresh, sample: !!opt.sample };
  const model0 = d.useFrozen ? modelLabel(FROZEN_MODEL, 'meta') : modelLabel(ctx.attribution, 'meta');
  const src0 = d.useFrozen ? (d.sent ? 'Report as sent' : 'Report draft') : d.store.source ? d.store.source.name : 'Store';
  /* Share (picture, PDF) sits in the hero beside Every report: the head has no room for both on v7 */
  /* Report layout sits in the hero too (12-06 audit): in the top bar it cut off at 768 and squeezed the brand chip to "N..." at 390 */
  S.layout = team ? opt.layoutButton(d) : null;
  S.share = opt.shareButton({ page: true, title: KIND[kind] + ', ' + d.name, range: d.win.dates, source: `Store: ${src0} · Spend: each platform · Sales: ${model0}`, brand: d.b.name, target: () => page });
  if (S.share && !S.share.getAttribute('aria-label')) S.share.setAttribute('aria-label', 'Share'); // the word hides on a phone
  /* Export as slides (step 10): the team, on a monthly report only */
  S.deck = deckButton(d, { team, kind, sample: !!opt.sample });
  const order = layoutOrder(d.layout, 'page', { client: !team });
  const top = order.filter(k => BLOCK[k] && BLOCK[k].zone === 'top');
  page.append(h('p', { class: 'rp7-ask' }, h('b', null, `How did ${kind === 'monthly' ? 'the month' : 'the week'} go${team ? ', and what do we tell the client' : ''}?`)));
  page.append(rise(hero(S, top.includes('numbers')), 0));

  /* the body: the read first (it is the answer), then the layout's blocks in order, paired two across */
  const MAKE = {
    read: () => top.includes('read') ? readCard(S) : null,
    month_pace: () => paceCard(S), plan: () => planCard(S), by_platform: () => channelsCard(S), day_by_day: () => daysCard(S),
    store_strip: () => storeCard(S), best_ads: () => adsCard(S), changes: () => changesCard(S),
  };
  const WIDE = new Set(['by_platform']);
  /* the read keeps Month pace and the plan beside it when the layout shows them */
  const body = order.filter(k => k !== 'read' && k !== 'numbers');
  const beside = top.includes('read') ? body.filter(k => k === 'month_pace' || k === 'plan') : [];
  let rest = body.filter(k => !beside.includes(k));
  /* the store's numbers sit beside Day by day (one card of five numbers is never a full-width section) */
  if (rest.includes('day_by_day') && rest.includes('store_strip')) { rest = rest.filter(k => k !== 'store_strip'); rest.splice(rest.indexOf('day_by_day') + 1, 0, 'store_strip'); }
  const keys = ['read', ...beside, ...rest].filter(k => MAKE[k]);
  const grid = h('div', { class: 'rp7-grid' });
  let pending = null, side = [];
  const flush = () => {
    if (!pending) return;
    if (side.length) { pending.classList.add('rp7-w7'); grid.append(pending, h('div', { class: 'rp7-col rp7-w5' }, ...side)); }
    else { pending.classList.add('rp7-w12'); grid.append(pending); }
    pending = null; side = [];
  };
  for (const k of keys) {
    const el = MAKE[k]();
    if (!el) continue;
    if (WIDE.has(k)) { flush(); el.classList.add('rp7-w12'); grid.append(el); continue; }
    /* the read keeps the pace and the call's lines beside it; any other pair is two cards */
    if (!pending) { pending = el; continue; }
    side.push(el);
    if (!(pending.dataset.k === 'read' && side.length < 2 && ['month_pace', 'plan'].includes(k))) flush();
  }
  flush();
  page.append(grid);
  root.append(page);

  const storeSrc = d.useFrozen ? (d.sent ? 'Report as sent' : 'Report draft') : d.store.source ? d.store.source.name : 'Store';
  ctx.setHead({
    title: 'Reports',
    asOf: d.useFrozen ? d.frozen.generatedAt : d.store.asOf,
    sources: d.useFrozen ? [{ id: 'app', name: storeSrc, asOf: d.frozen.generatedAt, state: 'ok' }]
      : [{ id: d.store.source ? d.store.source.id : 'shopify', name: storeSrc, asOf: d.store.asOf, state: d.store.state }, { id: 'meta', name: 'Meta', asOf: d.spend.asOf, state: d.spend.state }],
    ownPeriod: { label: d.name, reason: 'Reports go by full week or full month' },
    actions: [],
  });
}

/* ---------- the hero ---------- */
function hero(S, withTiles) {
  const { d } = S;
  const st = reportState(d.row, d.b.tz);
  const prev = stepPeriod(d.p, -1, d.today), next = stepPeriod(d.p, 1, d.today);
  const step = (p, dir) => {
    const icon = ic(dir < 0 ? 'chevron-left' : 'chevron-right');
    if (!p) return h('span', { class: 'rp7-step off', 'aria-hidden': 'true' }, icon);
    const a = h('a', { class: 'rp7-step', href: hrefFor(p.from), 'aria-label': (dir < 0 ? 'Earlier: ' : 'Later: ') + periodName(p, datesLabel, d.today) }, icon);
    a.addEventListener('click', S.busy);
    return a;
  };
  const s = d.store;
  const stateTone = st.tone === 'good' ? 'good' : null;
  const head = h('div', { class: 'rp7-hhead' },
    h('p', { class: 'rp7-eye' }, KIND[d.p.kind], ' · ', d.b.name),
    h('div', { class: 'rp7-period' }, step(prev, -1), h('h2', { class: 'rp7-pname' }, d.name), step(next, 1),
      S.team || d.sent ? h('span', { class: 'rp7-st' + (stateTone ? ' ' + stateTone : st.tone === 'warn' ? ' warn' : '') }, st.tone === 'good' ? ic('check') : st.tone === 'warn' ? ic('clock') : null, st.text) : null, h('span', { class: 'rp7-hact' }, everyBtn(S), S.deck, S.layout, S.share)));
  const prevV = s.compare && okN(s.compare.value) ? s.compare.value : null;
  const big = h('div', { class: 'l7-hero-n rp7-big' }, fig(s.value, money, { cls: 'l7-hn', label: 'Store sales' }), change(s.value, prevV, S.unit));
  const say = sentence(S);
  const kids = [head, h('p', { class: 'rp7-lbl' }, metricTitle('store_sales')), big, s.partsText ? h('p', { class: 'rp7-note rp7-parts' }, s.partsText) : null, say ? h('p', { class: 'rp7-say' }, say) : null, bars(S)];
  if (withTiles) kids.push(tiles(S));
  kids.push(frozenLine(S));
  return heroPanel({ label: KIND[d.p.kind] + ', ' + d.name, kids });
}
function everyBtn(S) {
  const b = h('button', { type: 'button', class: 'rp7-every', 'aria-haspopup': 'dialog' }, ic('report'), h('span', null, 'Every report'));
  b.addEventListener('click', () => openEvery(S));
  return b;
}
/* the plain sentence: store sales against the period before, then MER against its goal */
function sentence(S) {
  const { d } = S;
  const s = d.store, prevV = s.compare && okN(s.compare.value) ? s.compare.value : null;
  if (!okN(s.value)) return null;
  const parts = [`Store sales ${money(s.value)}` + (prevV ? `, ${s.value >= prevV ? 'up' : 'down'} ${Math.abs(Math.round((s.value / prevV - 1) * 100))}% on the ${S.unit} before (${money(prevV)}).` : '.')];
  const g = d.mer.goal && okN(d.mer.goal.value) ? d.mer.goal.value : null;
  if (okN(d.mer.value)) parts.push(`Store MER ${ratio(d.mer.value)}` + (g ? `, ${d.mer.value >= g ? 'above' : 'under'} the ${ratio(g)} goal` : '') + (okN(d.spend.value) ? ` on ${money(d.spend.value)} of ad spend.` : '.'));
  return parts.join(' ');
}
function prevDays(d) {
  if (d.store.compareSeries && d.store.compareSeries.length) return { series: d.store.compareSeries, live: false };
  if (d.useFrozen && d.live.store.compareSeries && d.live.store.compareSeries.length) return { series: d.live.store.compareSeries, live: true };
  return null;
}
function bars(S) {
  const { d } = S;
  const s = d.store.series || [];
  if (s.length < 2) return null;
  const pd = prevDays(d);
  const monthly = d.p.kind === 'monthly';
  const points = s.map((x, i) => {
    const pv = pd && pd.series[i] ? pd.series[i].value : null;
    return { label: monthly ? String(+x.date.slice(8, 10)) : md(x.date), sub: monthly ? null : dow(x.date), value: x.value, prev: pv,
      tip: { t: dow(x.date) + ', ' + md(x.date), v: money(x.value), s: okN(pv) ? 'Same day before ' + money(pv) : null } };
  });
  const legend = [h('span', null, h('i', { class: 'sw' }), d.win.dates), pd && s.length <= 14 ? h('span', null, h('i', { class: 'ds' }), datesLabel(d.prevP.from, d.prevP.to) + (pd.live ? ' (live)' : '')) : null, h('span', null, h('i', { class: 'sb' }), 'Best day')];
  /* the same days as a table (Chart / Table), so every number on the chart can be read exactly */
  const tbl = { cols: [{ key: 'day', label: 'Day', sort: false }, { key: 'sales', label: 'Store sales', num: true, fmt: money, keep: true }, ...(pd ? [{ key: 'prev', label: 'Same day before', num: true, fmt: v => (okN(v) ? money(v) : ''), keep: true }] : [])],
    rows: s.map((x, i) => ({ day: dow(x.date) + ', ' + md(x.date), sales: x.value, prev: pd && pd.series[i] ? pd.series[i].value : null })) };
  return h('div', { class: 'rp7-bars' }, withTable(barChart({ points, axis: short, legend, height: isPhone() ? 180 : 200, labelEvery: monthly ? (isPhone() ? 7 : 3) : 1 }), tbl));
}
function tiles(S) {
  const { d } = S;
  const prevOf = m => (m && m.compare && okN(m.compare.value) ? m.compare.value : null);
  const gap = spendUnread(d.spend).length ? 'Leaves out ' + spendUnread(d.spend).join(' and ') + ' spend' : null;
  const goalM = d.mer.goal && okN(d.mer.goal.value) ? d.mer.goal.value : null;
  const goalC = d.ncCost.goal && okN(d.ncCost.goal.value) ? d.ncCost.goal.value : null;
  const t = (m, key, fmt, { better, foot } = {}) => {
    const label = metricTitle(key);
    const off = !okN(m.value);
    const sub = h('div', { class: 'rp7-tsub' }, off ? h('span', { class: 'l7-wn' }, plainNote(m.stateNote, label.toLowerCase()) || 'Not read') : change(m.value, prevOf(m), S.unit, { better }), foot ? h('span', { class: 'l7-wn' }, foot) : null);
    return tile({ label, value: off ? null : m.value, fmt, cls: 'l7-hstat', sub, aria: label + ', ' + (off ? 'no data' : fmt(m.value)) + '. Open the details',
      onClick: () => openMetric({ ...m, label, format: m.format || (fmt === ratio ? 'ratio' : fmt === count ? 'count' : 'money') }, d.win) });
  };
  return h('div', { class: 'l7-hstats rp7-tiles' },
    t(d.spend, 'ad_spend', money, { better: 'none', foot: gap || 'Every platform' }),
    t(d.mer, 'store_mer', ratio, { foot: (goalM ? 'Goal ' + ratio(goalM) : 'No goal set') + (d.fully && okN(d.fully.value) ? ' · Fully loaded ' + ratio(d.fully.value) : '') }),
    t(d.nc, 'new_customers', count),
    t(d.ncCost, 'cac', cents, { better: 'down', foot: goalC ? 'Goal ' + cents(goalC) : null }));
}
function frozenLine(S) {
  const { d, ctx } = S;
  const s = d.store;
  const asOf = d.useFrozen ? d.frozen.generatedAt : s.asOf;
  const when = asOf ? stamp(asOf, d.b.tz) : null;
  let text, lock = false;
  if (!d.row) text = 'Live numbers: no report is made for these dates yet.';
  else if (!d.frozen) text = S.team ? 'Live numbers: the frozen copy of this report did not load.' : 'Live numbers: the report for these dates is not sent yet.';
  else if (!d.useFrozen) text = `Viewing ${modelLabel(ctx.attribution, 'meta')}: live numbers. The report uses ${modelLabel(FROZEN_MODEL, 'meta')}.`;
  else {
    lock = true;
    const sameBasis = d.frozen.scope.id !== 'web' || scopeOf(d.live.store).webOnly === true;
    const moved = d.sent && sameBasis ? liveMoved(s.value, d.live.store.value) : null;
    text = (d.sent ? 'Frozen as sent' : 'Numbers as they will be sent') + (when ? ', made ' + when : '') + '.' + (moved != null ? ` Live now: ${money(moved)} (late attribution or refunds).` : '');
  }
  const scope = 'Store sales: ' + (d.useFrozen ? d.frozen.scope.label : scopeOf(s).label);
  return h('p', { class: 'rp7-frz' }, lock ? ic('lock') : ic('info'), h('span', null, text + ' ' + scope + '.'));
}

/* ---------- Summary: read here, approve and send here ---------- */
const readText = d => (d.sent && d.frozenRead ? d.frozenRead.summary || null : null);
function readBody(text) {
  const blocks = String(text).split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean);
  return h('div', { class: 'rp7-read' }, blocks.map(x => (x.length <= 40 && !/[.!?:]$/.test(x) ? h('h3', null, x) : h('p', null, x))));
}
function readCard(S) {
  const { d, team } = S;
  const c = card({ title: 'Summary', cls: 'rp7-readc', sub: 'What happened in these dates and why, in a few lines.', head: d.sent ? h('span', { class: 'rp7-mini' }, 'As approved and sent') : null });
  c.dataset.k = 'read';
  const text = readText(d);
  if (!team) {
    c.append(text ? readBody(text) : h('p', { class: 'l7-ans' }, d.p.kind === 'monthly' ? 'Our read comes after the monthly call.' : 'Our read comes after Monday\'s call.'));
    return c;
  }
  c.append(teamRead(S, text));
  return c;
}
const add = (el, ...kids) => el.append(...kids.flat().filter(Boolean));
function teamRead(S, sentText) {
  const { d } = S;
  const read = d.panel && d.panel.read;
  const data = d.frozenRead && d.frozenRead.data;
  const m = panelModel({ row: d.row, read, data, tz: d.b.tz, sent: d.frozenRead ? { at: d.frozenRead.sentAt, channel: d.frozenRead.sentChannel } : null });
  const shown = data ? data.generated_at || null : null;
  const same = async () => { let r = null; try { r = await reportFrozen(d.b, d.p, d.prevP, null, { fresh: true }); } catch { r = null; } if (!r || !r.data) throw new Error('Could not check the report before sending. Try again.'); return (r.data.generated_at || null) === shown; };
  const acts = makeActions({ act: d.b.id, period: d.p.kind, start: d.p.from, channel: d.b.client_channel || null, confirm: confirmBox, same, approved: m.approved, skipped: m.skipped, notes0: m.notes });
  const box = h('div', { class: 'rp7-team' });
  const err = h('p', { class: 'rp7-err', role: 'alert', hidden: true });
  const say = e => { err.hidden = false; err.textContent = (e && e.message) || 'That did not work.'; };
  const lockAll = on => box.querySelectorAll('button,textarea').forEach(x => { if (on) { x.dataset.was = x.disabled ? '1' : ''; x.disabled = true; } else x.disabled = x.dataset.was === '1'; });
  const run = (fn, done) => async () => {
    err.hidden = true; lockAll(true);
    try { const j = await fn(); if (j && j.cancelled) return; if (done) done(j); S.refresh(); }
    catch (e) { if (e && e.answer && e.answer.approved) { toast(e.message, { tone: 'bad' }); S.refresh(); return; } say(e); }
    finally { if (box.isConnected) lockAll(false); }
  };
  const b = (label, icon, on, fn, kind = '') => btn(label, { icon, kind, disabled: !on, onClick: on ? fn : null });
  const status = !m.who && !m.scope.warn ? null : h('div', { class: 'rp7-status' },
    m.who ? h('span', { class: 'rp7-mini' }, m.who) : null,
    m.scope.warn ? h('span', { class: 'rp7-warn' }, ic('alert'), m.scope.warn) : null);

  if (!m.made) {
    add(box, status, h('p', { class: 'l7-ans' }, 'No report for these dates yet, so these are live numbers. Make it to freeze the numbers and draft the summary.'),
      h('div', { class: 'rp7-btns' }, b('Make the report', 'refresh', true, run(() => acts.make(), j => { const w = madeWords(j); if (w) toast(w, { tone: 'bad' }); }), 'yes')), err);
    return box;
  }
  if (m.sent) {
    const where = m.sent.channel ? ' in ' + channelWords(m.sent.channel) : '';
    add(box, status, sentText ? readBody(sentText) : h('p', { class: 'l7-ans' }, 'Sent with no read.'),
      h('p', { class: 'rp7-mini rp7-sentl' }, ic('lock'), `Sent ${m.sent.at ? dayOf(m.sent.at, d.b.tz) : ''}${where}. A sent report never changes.`),
      h('div', { class: 'rp7-btns' }, linkBtns(S, m, acts, say)), err);
    return box;
  }
  /* open: the call's notes, Draft the read, the editor, Approve and send */
  const notes = h('textarea', { class: 'l7-in rp7-ta', rows: '3', id: 'rp7-notes', disabled: !m.controls.draft });
  notes.value = m.notes;
  const ta = h('textarea', { class: 'l7-in rp7-ta rp7-ed', rows: '7', id: 'rp7-read', maxlength: String(MAX_READ), disabled: !m.controls.save });
  ta.value = m.draft;
  const countEl = h('span', { class: 'rp7-mini num' });
  const recount = () => { countEl.textContent = `${ta.value.length.toLocaleString('en-US')} of ${MAX_READ.toLocaleString('en-US')}`; };
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, 160) + 'px'; };
  ta.addEventListener('input', () => { recount(); grow(); }); recount();
  requestAnimationFrame(grow);
  const noChannel = !d.b.client_channel;
  const send = noChannel
    ? b('Approve and post to the team', 'send', m.controls.approveSend, run(() => acts.approveTeam(ta.value), () => toast('Posted in the team channel', { tone: 'good' })), 'yes')
    : b('Approve and send', 'send', m.controls.approveSend, run(() => acts.approveSend(ta.value), j => toast(j && j.sent && j.sent.channel ? `Sent to ${channelWords(j.sent.channel)}` : 'Sent', { tone: 'good' })), 'yes');
  const pts = m.points ? h('details', { class: 'rp7-pts' }, h('summary', null, 'Talking points (team only)'),
    h('ul', null, m.points.points.map(x => h('li', null, x.line, x.why ? h('small', null, ' ' + x.why) : null))),
    m.points.questions.length ? h('p', { class: 'rp7-mini' }, 'To settle: ' + m.points.questions.join(' ')) : null) : null;
  add(box, status, pts,
    h('div', { class: 'l7-field rp7-f' }, h('label', { for: 'rp7-read' }, h('span', null, 'The summary the client gets'), countEl), ta,
      h('div', { class: 'rp7-btns' }, send, b('Save', 'check', m.controls.save, run(() => acts.save(ta.value))), b('Approve only', null, m.controls.approve, run(() => acts.approve(ta.value)), 'quiet'))),
    h('details', { class: 'rp7-more' }, h('summary', null, 'Draft it from notes, and more'),
      h('div', { class: 'l7-field rp7-f' }, h('label', { for: 'rp7-notes' }, 'Notes for the draft'), notes,
        h('div', { class: 'rp7-btns' }, b('Draft the summary', 'ai', m.controls.draft, run(() => acts.draft(notes.value))), h('span', { class: 'rp7-mini' }, AI_NOTE))),
      h('div', { class: 'rp7-btns' }, b('Do not send', 'close', m.controls.skip, run(() => acts.skip()), 'quiet'),
        b('Regenerate the numbers', 'refresh', m.controls.regenerate, run(() => acts.regenerate(), j => { const w = madeWords(j); if (w) toast(w, { tone: 'bad' }); }), 'quiet'))),
    h('div', { class: 'rp7-btns rp7-links' }, linkBtns(S, m, acts, say)), err);
  return box;
}
function linkBtns(S, m, acts, say) {
  const { d } = S;
  const open = async preview => {
    try {
      const j = await acts.link();
      const url = previewUrl(j, d.p.kind, d.p.from, { sample: S.sample, withPeriod: preview || !!m.sent });
      if (!url) throw new Error('The link did not come back. Try again.');
      const abs = new URL(url, location.href).href;
      if (preview) window.open(abs, '_blank', 'noopener');
      else { await navigator.clipboard.writeText(abs); toast(m.sent ? 'Client link copied' : 'Client link copied. It opens their newest sent report. This one shows there once it is sent.', { tone: 'good' }); }
    } catch (e) { say(e); }
  };
  return [btn('Preview what the client sees', { icon: 'external', kind: 'quiet', disabled: !m.controls.preview, onClick: () => open(true) }),
    btn('Copy client link', { icon: 'link', kind: 'quiet', disabled: !m.controls.link, onClick: () => open(false) })];
}

/* ---------- Month pace (a weekly report: the month so far; a monthly: the whole month) ---------- */
function paceCard(S) {
  const { d } = S;
  const weekly = d.p.kind === 'weekly' && d.pm;
  const fp = weekly && d.useFrozen && d.frozen.pacing && d.frozen.pacing.month === d.pm.month ? d.frozen.pacing : null;
  const num = x => (okN(x) ? +x : null);
  const pl = d.plan || {};
  const day = weekly ? d.pm.to : d.p.to;
  const mName = MONTH[+day.slice(5, 7) - 1];
  const rows = [
    { label: 'Store sales', value: weekly ? (fp ? num(fp.mtd_sales) : d.mtd && d.mtd.value) : d.store.value, plan: pl.sales },
    { label: 'Ad spend', value: weekly ? (fp && num(fp.mtd_spend) != null ? num(fp.mtd_spend) : d.mtdSpend && d.mtdSpend.value) : d.spend.value, plan: pl.spend, spend: true }];
  const dim = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate();
  const gone = +day.slice(8, 10) / dim;
  const sales = rows[0];
  const answer = okN(sales.value) && okN(sales.plan) && sales.plan > 0
    ? `${money(sales.value)} of the ${money(sales.plan)} plan, ${Math.round(sales.value / sales.plan * 100)}% with ${Math.round(gone * 100)}% of ${mName} gone.`
    : `No month plan set for ${mName}.`;
  const c = card({ title: weekly ? `${mName} so far` : okN(sales.plan) && sales.plan > 0 ? `${mName} against plan` : `${mName} without a plan`, win: weekly ? datesLabel(d.pm.from, d.pm.to) : null, answer, cls: 'rp7-pace' });
  c.dataset.k = 'month_pace';
  const list = h('div', { class: 'rp7-pacel' });
  /* no plan for the month: the money so far as two plain figures, never empty tracks with a tick */
  if (!rows.some(r => okN(r.plan) && r.plan > 0)) {
    list.classList.add('rp7-pacel-np');
    for (const r of rows) list.append(h('div', { class: 'rp7-pnp' }, h('span', { class: 'rp7-mini' }, r.label + (weekly ? ' so far' : '')), h('b', { class: 'num' }, okN(r.value) ? money(r.value) : 'Not read')));
    c.append(list);
    if (S.team) c.append(h('p', { class: 'rp7-note' }, (pl.copiedFrom ? `The goal saved for ${mName} matches ${MONTH[+pl.copiedFrom.slice(5, 7) - 1]}'s actual numbers and nobody set it on Plan, so it is not used as a plan. ` : '') + `Set ${mName}'s plan on Plan to see the pace here.`));
    return c;
  }
  for (const r of rows) {
    const has = okN(r.value) && okN(r.plan) && r.plan > 0;
    const f = has ? Math.min(1.2, r.value / r.plan) : 0;
    const ahead = has ? r.value / r.plan - gone : 0;
    list.append(h('div', { class: 'rp7-prow' },
      h('div', { class: 'rp7-ptop' }, h('span', null, r.label), h('b', { class: 'num' }, okN(r.value) ? money(r.value) : 'Not read'), h('span', { class: 'rp7-mini' }, has ? 'of ' + money(r.plan) : 'No plan')),
      h('div', { class: 'rp7-ptrack', role: 'img', 'aria-label': has ? `${r.label}: ${Math.round(r.value / r.plan * 100)}% of plan, ${Math.round(gone * 100)}% of the month gone` : r.label + ': no plan' },
        h('i', { class: r.spend ? 'sp' : '', style: `width:${(Math.min(1, f) * 100).toFixed(1)}%` }), h('span', { class: 'rp7-tick', style: `left:${(gone * 100).toFixed(1)}%` })),
      has ? (w => h('span', { class: 'rp7-mini' + (w.tone === 'warn' ? ' rp7-warn' : '') }, w.text))(paceWords(r.spend ? 'spend' : 'sales', r.value, r.plan, gone)) : null));
  }
  c.append(list, h('p', { class: 'rp7-note' }, 'The tick is the share of the month gone. ' + (fp ? 'As kept in the report.' : 'Plan: the month plan.')));
  return c;
}

/* ---------- This week, We need from you (the lines the call put on the report) ---------- */
function planCard(S) {
  const { d } = S;
  const data = d.frozenRead && d.frozenRead.data;
  const lines = v => (Array.isArray(v) ? v : []).map(x => (typeof x === 'string' ? x : x && (x.text || x.title)) || '').map(s => String(s).trim()).filter(Boolean);
  const tw = lines(data && data.this_week), need = lines(data && data.need_from_you);
  const nextLabel = d.p.kind === 'monthly' ? 'Plan for ' + nextName(d.p) : 'Plan for ' + datesLabel(addDays(d.p.to, 1), addDays(d.p.to, 7));
  const c = card({ title: nextLabel, cls: 'rp7-plan', sub: 'What we will do next, and anything we need from you.' });
  c.dataset.k = 'plan';
  if (!tw.length && !need.length) { c.append(h('p', { class: 'l7-ans' }, 'The plan lands here after the call, one step per line.')); return c; }
  if (tw.length) c.append(h('ol', { class: 'rp7-steps' }, tw.map(x => h('li', null, x))));
  if (need.length) c.append(h('h3', { class: 'rp7-h3' }, 'What we need from you'), h('ul', { class: 'rp7-need' }, need.map(x => h('li', null, x))));
  return c;
}

/* ---------- Sales by channel: rows that add up to the store ---------- */
function channelsCard(S) {
  const { d, ctx, team } = S;
  const t = platformRows({ store: d.store, spend: d.spend, credited: d.credited, roas: d.roas });
  const live = !d.useFrozen && d.credit && d.credit.rows && d.credit.rows.length ? d.credit.rows : null;
  const credit0 = live || Object.entries(d.credited || {}).filter(([, m]) => m && m.value != null).map(([id, m]) => ({ id, label: id, revenue: m.value }));
  /* the Klaviyo credits row always shows when there is an email figure, never in the total (model.js withEmailRow); spend rows keep their names */
  const E = withEmailRow(credit0, d.useFrozen && d.frozen ? d.frozen.emailOwn : null);
  const sr = sourceRows({ spend: channelSpendRows(d.spend), credit: E.credit, store: d.store.value, newCustomers: live ? d.nc.value : null, outside: E.outside });
  const NAME = CHANNEL_NAME;
  const slug = encodeURIComponent(d.b.slug);
  const mark = id => (['meta', 'google', 'tiktok', 'amazon'].includes(id) ? svgNode(sourceLogo(id, 16)) : null);
  const rows = sr.rows.map(r => ({ ...r, name: r.remainder ? 'Direct, organic and not credited' : NAME[r.id] || r.label }));
  const hasNc = rows.some(r => r.nc != null && !r.remainder);
  const top = rows.filter(r => !r.remainder && okN(r.sales)).sort((a, b) => b.sales - a.sales)[0];
  const answer = top && okN(d.store.value) && d.store.value > 0 ? `${top.name} got credit for the most: ${money(top.sales)}, ${Math.round(top.sales / d.store.value * 100)}% of store sales${okN(top.roas) ? ', at ' + ratio(top.roas) + ' ROAS' : ''}.` : null;
  const c = card({ title: 'Sales by channel', win: d.win.dates, answer, cls: 'rp7-ch' });
  c.dataset.k = 'by_platform';
  const cols = [
    { key: 'name', label: 'Channel', sort: false, fmt: (v, r) => nameCell({ mark: mark(r.id), color: mark(r.id) ? null : r.remainder ? 'var(--line-strong)' : 'var(--muted)', label: v, sub: r.outside ? (r.id === 'email' ? "Klaviyo's own count, not added" : 'Not in store sales') : null }) },
    { key: 'spend', label: 'Ad spend', num: true, fmt: v => (okN(v) ? money(v) : ''), keep: true },
    { key: 'sales', label: 'Sales credited', num: true, fmt: v => (okN(v) ? money(v) : ''), keep: true },
    { key: 'roas', label: 'ROAS', num: true, fmt: v => (okN(v) ? ratio(v) : ''), keep: true },
    hasNc ? { key: 'nc', label: 'New customers', num: true, fmt: v => (okN(v) ? count(v) : ''), drop: true } : null,
    { key: 'salesShare', label: 'Share of sales', num: true, fmt: v => (okN(v) ? Math.round(v * 100) + '%' : ''), keep: true },
  ].filter(Boolean);
  const total = { name: 'Store', spend: sr.total.spend, sales: d.store.value, roas: sr.total.mer, nc: d.nc.value, salesShare: 1 };
  const onRow = r => { if (['meta', 'google', 'tiktok', 'amazon'].includes(r.id) && team) { try { setChoice({ preset: 'custom', from: d.p.from, to: d.p.to }); } catch {} location.hash = `#/brand/${slug}/ads/${r.id}`; } };
  c.append(table7({ cols, rows, total, onRow: team ? onRow : null, caption: 'Sales by channel, ' + d.win.dates }));
  const spendSum = rows.reduce((a, r) => a + (r.spend || 0), 0);
  const al = live
    ? sr.over != null ? { tone: 'warn', text: `This model credits some orders to more than one channel: the channels claim ${money(sr.credited)} against the store's ${money(d.store.value)}.` }
      : spendUnread(d.spend).length ? addsUpLine(t, x => money(x))
      : okN(d.spend.value) && money(spendSum) !== money(d.spend.value) ? { tone: 'warn', text: `Rows reach ${money(spendSum)} of ${money(d.spend.value)} in spend.` }
      : { tone: 'ok', text: `Adds up: the rows reach the store's ${money(d.store.value)}${okN(d.spend.value) ? ' and ' + money(d.spend.value) + ' of ad spend' : ''}.` }
    : addsUpLine(t, x => money(x));
  const model = d.useFrozen ? modelLabel(FROZEN_MODEL, 'meta') : modelLabel(ctx.attribution, 'meta');
  c.append(h('p', { class: 'rp7-note' + (al.tone === 'ok' ? '' : ' off') }, al.tone === 'ok' ? ic('check') : ic('alert'), h('span', null, al.text + ` Spend is each platform's own. Sales are ${model}.` + (hasNc && sr.ncNote ? ' ' + sr.ncNote : ''))));
  if (E.outside.includes('email')) c.append(h('p', { class: 'rp7-note' }, "Klaviyo credits is Klaviyo's own count of email and SMS sales: it overlaps the rows above, so it is not added to the total."));
  else if (!rows.some(r => r.id === 'email')) c.append(h('p', { class: 'rp7-note' }, 'Klaviyo credits: no email or SMS sales read for these dates. Any sit inside Direct, organic and not credited.'));
  return c;
}

/* ---------- Day by day (a month: week by week) ---------- */
function daysCard(S) {
  const { d } = S;
  const s = d.store.series || [];
  const weekly = d.p.kind === 'weekly';
  const titleText = weekly ? 'Day by day' : 'Week by week';
  const c = card({ title: titleText, win: d.win.dates, cls: 'rp7-days', sub: weekly ? 'Store sales, ad spend and MER for each day of the week.' : 'Store sales, ad spend and MER for each week of the month.' });
  c.dataset.k = 'day_by_day';
  if (!s.length) { c.append(stateBox({ kind: 'empty', title: 'No days read yet', text: plainNote(d.store.stateNote, 'the store days') || 'The store has not synced these days yet.' })); return c; }
  const at = m => Object.fromEntries(((m && m.series) || []).map(x => [x.date, x.value]));
  const sp = at(d.spend), mr = at(d.mer), od = at(d.ord), nw = at(d.nc);
  const goal = d.mer.goal && okN(d.mer.goal.value) ? d.mer.goal.value : null;
  let rows;
  if (weekly) rows = s.map(x => ({ name: dow(x.date) + ' ' + md(x.date), key: x.date, sales: x.value, spend: sp[x.date], mer: okN(mr[x.date]) ? mr[x.date] : okN(x.value) && sp[x.date] ? x.value / sp[x.date] : null, orders: od[x.date], nc: nw[x.date] }));
  else {
    const weeks = d.useFrozen && d.frozen.weeks && d.frozen.weeks.length ? d.frozen.weeks : weekBuckets(s, d.spend.series || []);
    const sumIn = (map, from, to) => { let t = 0, any = false; for (const k in map) if (k >= from && k <= to && map[k] != null) { t += +map[k]; any = true; } return any ? t : null; };
    rows = weeks.map(w => ({ name: datesLabel(w.from, w.to) + (w.days != null && w.days < 7 ? ' (part week)' : ''), key: w.from, sales: w.sales, spend: w.spend, mer: okN(w.mer) ? w.mer : w.spend ? w.sales / w.spend : null,
      orders: okN(w.orders) ? w.orders : sumIn(od, w.from, w.to), nc: okN(w.new_orders) ? w.new_orders : sumIn(nw, w.from, w.to) }));
  }
  const under = goal ? rows.filter(r => okN(r.mer) && r.mer < goal) : [];
  const best = rows.filter(r => okN(r.mer)).sort((a, b) => b.mer - a.mer)[0];
  c.append(h('p', { class: 'l7-ans' }, (best ? `Best Store MER: ${best.name}, ${ratio(best.mer)}.` : '') + (goal ? ` ${under.length ? under.length + ' of ' + rows.length + (weekly ? ' days' : ' weeks') + ' under the ' + ratio(goal) + ' goal.' : 'Every ' + (weekly ? 'day' : 'week') + ' at or above the ' + ratio(goal) + ' goal.'}` : '')));
  const points = rows.map(r => ({ label: weekly ? md(r.key) : md(r.key), value: r.mer, tip: { t: r.name, v: okN(r.mer) ? ratio(r.mer) + ' Store MER' : 'No MER', s: okN(r.spend) ? money(r.sales) + ' on ' + money(r.spend) : null } }));
  const legend = [h('span', null, h('i', { class: 'sw' }), 'Store MER'), h('span', null, h('i', { class: 'sb' }), weekly ? 'Best MER day' : 'Best MER week')];
  const chart = barChart({ points, axis: v => v.toFixed(1) + 'x', legend, bestLabel: weekly ? 'Best MER day' : 'Best MER week', height: isPhone() ? 180 : 220 });
  const tot = { name: 'Total', sales: d.store.value, spend: d.spend.value, mer: d.mer.value, orders: d.ord.value, nc: d.nc.value };
  const flag = (v, r) => (okN(v) ? ratio(v) + (goal && v < goal && r.name !== 'Total' ? ' (under)' : '') : '');
  c.append(withTable(chart, { cols: [
    { key: 'name', label: weekly ? 'Day' : 'Week', sort: false },
    { key: 'sales', label: 'Store sales', num: true, fmt: v => (okN(v) ? money(v) : ''), keep: true },
    { key: 'spend', label: 'Ad spend', num: true, fmt: v => (okN(v) ? money(v) : '') },
    { key: 'mer', label: 'Store MER', num: true, fmt: flag, keep: true },
    { key: 'orders', label: 'Orders', num: true, fmt: v => (okN(v) ? count(v) : ''), drop: true },
    { key: 'nc', label: 'New customers', num: true, fmt: v => (okN(v) ? count(v) : ''), drop: true },
  ], rows, total: tot }));
  const days = rows.reduce((t, r) => t + (okN(r.spend) ? +r.spend : 0), 0);
  const gap = okN(d.spend.value) ? d.spend.value - days : 0;
  if (gap > 1) c.append(h('p', { class: 'rp7-note' }, `Some ad spend has no ${weekly ? 'daily' : 'weekly'} split: the ${weekly ? 'days' : 'weeks'} add to ${money(days)} and the total includes ${money(gap)} more.`));
  return c;
}

/* ---------- The store: orders, AOV, returning, conversion ---------- */
function storeCard(S) {
  const { d } = S;
  const nb = d.ord.breakdown && d.ord.breakdown.rows ? d.ord.breakdown.rows : null;
  const ret = nb ? nb.find(r => r.id === 'returning') : null;
  const fun = !d.useFrozen && d.funnel && d.funnel.state === 'ok' ? d.funnel : null;
  const prevOf = m => (m && m.compare && okN(m.compare.value) ? m.compare.value : null);
  const c = card({ title: 'Store', win: d.win.dates, cls: 'rp7-store',
    answer: okN(d.ord.value) && okN(d.avg.value) ? `${count(d.ord.value)} orders at ${cents(d.avg.value)} AOV${ret && okN(ret.share) ? '. ' + Math.round(ret.share * 100) + '% came from returning customers' : ''}.` : null });
  c.dataset.k = 'store_strip';
  const row = (label, val, sub) => h('div', null, h('dt', null, label), h('dd', null, h('b', { class: 'num' }, val), sub ? h('span', { class: 'rp7-mini' }, sub) : null));
  const pv = (m, f) => (prevOf(m) != null ? 'Before ' + f(prevOf(m)) : null);
  c.append(h('dl', { class: 'rp7-kv' },
    row('Orders', okN(d.ord.value) ? count(d.ord.value) : 'Not read', pv(d.ord, count)),
    row('AOV', okN(d.avg.value) ? cents(d.avg.value) : 'Not read', pv(d.avg, cents)),
    row('Returning customer orders', ret ? count(ret.value) : 'Not read', ret && okN(ret.share) ? Math.round(ret.share * 100) + '% of orders' : null),
    fun ? row('Conversion rate', pctTxt(fun.conversion), fun.prev && okN(fun.prev.conversion) ? 'Before ' + pctTxt(fun.prev.conversion) : count(fun.sessions) + ' sessions') : null,
    fun ? row('Add to cart rate', pctTxt(fun.atcRate), fun.prev && okN(fun.prev.atcRate) ? 'Before ' + pctTxt(fun.prev.atcRate) : null) : null));
  if (!fun && d.useFrozen) c.append(h('p', { class: 'rp7-note' }, 'Conversion rates are not kept in the report as sent.'));
  return c;
}

/* ---------- Best ads ---------- */
function adsCard(S) {
  const { d, team } = S;
  const st = d.ads || { rows: [], state: 'ok' };
  const list = bestAds(st.rows, { n: 4, floor: 50 });
  const useCpa = d.adGoal && okN(d.adGoal.value);
  const goal = useCpa ? d.adGoal : d.adRoasGoal;
  const top = list[0];
  const c = card({ title: 'Top ads', win: d.win.dates, cls: 'rp7-ads',
    answer: top ? `${list.length} Meta ${list.length === 1 ? 'ad' : 'ads'} took the most spend. The top one spent ${money(top.spend)}${okN(top.purchases) ? ' for ' + count(top.purchases) + ' sales' : ''}.` : null });
  c.dataset.k = 'best_ads';
  if (!list.length) {
    const meta = ((d.spend.breakdown && d.spend.breakdown.rows) || []).find(x => x.id === 'meta');
    c.append(stateBox({ kind: st.state === 'error' && team ? 'error' : 'empty', title: st.state === 'error' ? (team ? 'The Meta ads did not load' : 'Best ads arrive with the sent report') : 'No ads over $50 of spend',
      text: st.state === 'error' ? (team ? plainNote(st.stateNote, 'the ads') || 'Try again in a moment.' : '') : meta && meta.value >= 50 ? `Meta spent ${money(meta.value)} in these dates, but no ads came back.` : 'Nothing spent $50 or more in these dates.' }));
    return c;
  }
  const grid = h('ul', { class: 'rp7-adg', style: `--n:${Math.min(4, list.length) || 1};--n2:${list.length === 1 ? 1 : 2}` });
  for (const a of list) {
    /* no picture in the row: a marked slot that says so (never a bare empty frame); the creative read fills it after paint */
    const pic = a.thumb ? h('img', { src: a.thumb, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' })
      : h('span', { class: 'rp7-noimg', 'data-ad': a.id || '' }, ic(a.mediaType === 'video' ? 'video' : 'image'), h('small', null, a.mediaType === 'video' ? 'Video, no preview from Meta' : 'No preview from Meta'));
    const m3 = useCpa ? ['CPA', okN(a.cpa) ? cents(a.cpa) : 'No sales'] : ['ROAS', okN(a.roas) ? ratio(a.roas) : 'No sales'];
    const ok = goal && okN(goal.value) ? (useCpa ? okN(a.cpa) && a.cpa <= goal.value : okN(a.roas) && a.roas >= goal.value) : null;
    grid.append(h('li', { class: 'rp7-ad' }, playThumb(a, pic, 'rp7-th'),
      h('div', { class: 'rp7-adb' }, h('b', { class: 'rp7-adn', title: a.name || '' }, team ? a.name || 'Ad' : (a.title || 'Meta ad')),
        h('dl', null, h('div', null, h('dt', null, 'Spend'), h('dd', { class: 'num' }, money(a.spend))), h('div', null, h('dt', null, 'Sales'), h('dd', { class: 'num' }, okN(a.purchases) ? count(a.purchases) : '0')),
          h('div', null, h('dt', null, m3[0]), h('dd', { class: 'num' }, m3[1]))),
        ok == null ? null : stateChip(ok ? 'good' : 'bad', ok ? (useCpa ? 'Under' : 'Above') + ' the goal' : (useCpa ? 'Over' : 'Under') + ' the goal'))));
  }
  const missing = list.filter(a => !a.thumb && a.id).map(a => String(a.id));
  if (missing.length) adThumbs(missing).then(m => { grid.querySelectorAll('.rp7-noimg[data-ad]').forEach(n => { const t = m[n.dataset.ad]; if (t) n.replaceWith(h('img', { src: t, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' })); }); }).catch(() => {});
  c.append(grid, h('p', { class: 'rp7-note' }, `Meta ads by spend · Sales: ${modelLabel(top.attribution || d.attr, 'meta')}${goal && okN(goal.value) ? ' · Goal ' + (useCpa ? cents(goal.value) + ' CPA' : ratio(goal.value) + ' ROAS') : ''}.`));
  return c;
}

/* ---------- What we changed ---------- */
/* a change log line in plain words: the object's name already shows under it, so it is dropped here */
const KIND_NOUN = { campaign: 'campaign', adset: 'ad set', 'ad set': 'ad set', ad: 'ad' };
export function plainChange(text) {
  let t = String(text || '').trim();
  let undone = false;
  const u = t.match(/^undone:\s*(.*)$/i); if (u) { undone = true; t = u[1]; }
  const bud = t.match(/budget[^$]*\$([\d,.]+)(?:\/day)?\s+to\s+\$([\d,.]+)/i) || t.match(/^\$([\d,.]+)\/day\s+to\s+\$([\d,.]+)/i);
  if (bud) {
    const a = +bud[1].replace(/,/g, ''), b = +bud[2].replace(/,/g, '');
    if (undone) return `Put the budget back to $${bud[1]} a day`;
    return `${b >= a ? 'Raised' : 'Lowered'} the budget from $${bud[1]} to $${bud[2]} a day`;
  }
  const onoff = t.match(/^turn (on|off)\s+(campaign|ad set|adset|ad)\b/i);
  if (onoff) {
    const noun = KIND_NOUN[onoff[2].toLowerCase()] || onoff[2];
    const on = onoff[1].toLowerCase() === 'on';
    return undone ? `Turned the ${noun} back ${on ? 'off' : 'on'}` : `Turned ${on ? 'on' : 'off'} the ${noun}`;
  }
  t = t.replace(/\s*"[^"]*"/g, '').replace(/:\s*(on|off)\s+to\s+(on|off)\s*$/i, '').replace(/\s{2,}/g, ' ').replace(/:\s*$/, '').trim();
  t = plainStatus(t);
  return undone ? 'Undid: ' + t.charAt(0).toLowerCase() + t.slice(1) : t;
}
function changesCard(S) {
  const { d, team } = S;
  const all = changeSplit(d.ch.rows || []).all;
  const mine = all.filter(r => !isPlatformChange(r) && (team || (r.clientWhy && !/pending process|relaunch/i.test(r.summary || ''))));
  const c = card({ title: 'What we changed', win: d.win.dates, cls: 'rp7-chg',
    answer: mine.length ? `${d.ch.capped ? 'At least ' : ''}${mine.length} ${mine.length === 1 ? 'change' : 'changes'} by our team.` : null });
  c.dataset.k = 'changes';
  if (!mine.length) {
    c.append(stateBox({ kind: d.ch.state === 'error' && team ? 'error' : 'empty', title: d.ch.state === 'error' && team ? 'The change log did not load' : 'No team changes in these dates', text: d.ch.state === 'error' && team ? plainNote(d.ch.stateNote, 'the change log') || '' : '' }));
    return c;
  }
  const when = at => dayOf(at, d.b.tz);
  c.append(h('ol', { class: 'rp7-chl' }, mine.slice(0, 8).map(r => h('li', null,
    h('span', { class: 'rp7-chd num' }, when(r.at)),
    h('span', { class: 'rp7-chm', 'aria-hidden': 'true' }, svgNode(sourceLogo(r.objectType && /google/i.test(r.objectType) ? 'google' : 'meta', 16))),
    h('div', { class: 'rp7-cht' }, h('b', null, plainChange(r.summary || r.category || 'Change')), h('span', { class: 'rp7-mini' }, [r.objectName, team ? r.actor : 'Our team'].filter(Boolean).join(' · ')), r.clientWhy ? h('span', { class: 'rp7-why' }, r.clientWhy) : null)))));
  if (team && mine.length > 8) c.append(h('a', { class: 'rp7-more-l', href: `#/brand/${encodeURIComponent(d.b.slug)}/changes/index` }, `See all ${mine.length} team changes`, ic('chevron-right')));
  return c;
}

/* ---------- every report (a sheet from the head) ---------- */
function openEvery(S) {
  const { d, kind } = S;
  const rows = (d.list.rows || []).filter(r => r.period === kind);
  const latest = latestPeriod(kind, d.today);
  const lineHref = r => base().replace(/\/(weekly|monthly)$/, '/' + r.period) + '?' + withStart(query(), r.period_start);
  const body = h('div', { class: 'rp7-every' });
  if (rows.length) body.append(h('ul', { class: 'rp7-evl' }, rows.slice(0, 52).map(r => {
    const s = reportState(r, d.b.tz), p = { kind: r.period, from: r.period_start, to: r.period_end };
    const on = r.period_start === d.p.from;
    const a = h('a', { href: lineHref(r), 'aria-current': on ? 'page' : null, class: on ? 'on' : null }, h('span', null, periodName(p, datesLabel, d.today) + (r.period_start.slice(0, 4) !== d.today.slice(0, 4) ? ', ' + r.period_start.slice(0, 4) : '')),
      h('span', { class: 'rp7-st' + (s.tone === 'good' ? ' good' : s.tone === 'warn' ? ' warn' : '') }, s.text));
    a.addEventListener('click', S.busy);
    return h('li', null, a);
  })));
  else body.append(stateBox({ kind: d.list.state === 'error' ? 'error' : 'empty', title: d.list.state === 'error' ? 'The list of reports did not load' : `No ${kind} reports yet`, text: d.list.state === 'error' ? plainNote(d.list.stateNote, 'the list of reports') || '' : `The latest full ${UNIT[kind]} is ${periodName(latest, datesLabel, d.today)}.` }));
  body.append(h('p', { class: 'rp7-note' }, 'Made Monday at 6 AM (weekly) and on the 1st (monthly).'));
  sheet7({ title: kind === 'weekly' ? 'Every weekly report' : 'Every monthly report', body });
}
