/* Reports > Daily (2026-12-09, Cole: "the real app page", never a standalone page). One brand, one day, inside the app
   shell, next to Weekly and Monthly. The client daily's "See the full daily" button in Slack opens it
   (account-health worker.js dailyPageUrl: #/brand/<brand>/reports/daily?start=<day>).

   One question: how did the day go?
   Top to bottom, on the same parts and classes as Weekly (report7.js, style7.js):
     hero         Daily report and the brand, the day stepper (day before / day after), total sales with its change
                  against the day's forecast, the plain sentence, the tile row (Ad spend, Store MER, New customers, Cost
                  per new customer)
     pairs        Week to date / Month so far: the same four numbers plus sales, each against its forecast or goal
     wide         Sales by channel (a brand that sells in more places than its store)
     wide         By platform: spend, Triple Whale sales (last platform click), orders, ROAS, CPA
     card         What we changed that day, and the link to every change
   Read: account-health GET /api/daily-view?act=<brand>&date= (dailyview.js dailyViewFor): the same whitelisted numbers
   the Slack client daily is built from. A client login reads its own brand only (brandguard CLIENT_RULES, act: need).
   The day lives after '?' in the address (start=YYYY-MM-DD); no day = yesterday in the brand's clock. */

import { h, ic, svgNode } from '../../kit/v7-dom.js';
import { card, fig, heroPanel, table7, tile, stateChip, stateBox, nameCell, rise } from '../../kit/v7.js';
import { numText } from '../../kit/number.js';
import { sourceLogo } from '../../icons.js';
import { read, isSample, ApiError } from '../../data.js';
import { refresh } from '../../router.js';
import { isV7 } from '../../look.js';
import { empty } from '../../kit/states.js';
import { addStyles } from '../../kit.js';
import { withStart } from './model.js';
import { addReport7Css } from './style7.js';
import { sampleDaily, dayTitle } from './publicdaily.js';
import { fixedLine, DEFAULT_MODEL } from '../../sources.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const at = s => new Date(s + 'T12:00:00Z');
const plusDays = (s, n) => { const d = at(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const md = s => MON[+s.slice(5, 7) - 1] + ' ' + +s.slice(8, 10);
const dayShort = s => WD[at(s).getUTCDay()].slice(0, 3) + ', ' + md(s);
const query = () => String(location.hash).split('?')[1] || '';
const base = () => String(location.hash).split('?')[0];
const hrefFor = day => base() + '?' + withStart(query(), day);
const startOf = () => { const m = /(?:^|&)start=([^&]*)/.exec(query()); const v = m ? decodeURIComponent(m[1]) : ''; return DAY_RE.test(v) ? v : null; };
const ok = v => v != null && v !== '' && isFinite(+v);

/** Over or under a forecast as a chip: tone only when `color` (sales); spend is never good or bad on its own. */
export function vsChip(v, plan, { color = true, short = false } = {}) {
  if (!ok(v) || !ok(plan) || +plan <= 0) return null;
  const p = Math.round((+v / +plan - 1) * 100);
  if (p === 0) return stateChip(null, 'On forecast');
  return stateChip(color ? (p > 0 ? 'good' : 'bad') : null, `${p > 0 ? 'Up' : 'Down'} ${Math.abs(p).toLocaleString('en-US')}%${short ? '' : ' on forecast'}`);
}
const MER_WORD = { good: 'Above goal', warn: 'Under goal', bad: 'Under break-even' };

/** The page model from a /api/daily-view answer. Pure (no DOM), for tests/dailytab.mjs. */
export function dailyModel(a) {
  const cur = /^[A-Z]{3}$/.test(String(a && a.currency)) ? a.currency : 'USD';
  const date = a && DAY_RE.test(String(a.date)) ? a.date : null;
  const secs = (a && Array.isArray(a.sections) ? a.sections : []).filter(s => s && ['day', 'week', 'month'].includes(s.key));
  if (!date || !secs.length) return { state: 'none' };
  /* the one number rule, with whole dollars kept whole ($315, not $315.00), as Weekly prints them */
  const money = v => (ok(v) ? numText(+v, 'money', { cur }).replace(/\.00$/, '') : 'No data');
  const cents = v => (ok(v) ? numText(+v, 'money_precise', { cur }) : 'No data');
  /* table money in whole dollars ($256, not $255.69) so a phone column never wraps */
  const whole = v => (ok(v) ? numText(Math.round(+v), 'money', { cur }).replace(/\.00$/, '') : 'No data');
  const ratio = v => (ok(v) ? numText(+v, 'ratio') : 'No data');
  const count = v => (ok(v) ? Math.round(+v).toLocaleString('en-US') : 'No data');
  const goal = ok(a.goal_mer) && +a.goal_mer > 0 ? +a.goal_mer : null;
  const be = goal && ok(a.break_even) && +a.break_even > 0 && +a.break_even < goal ? +a.break_even : null;
  const web = a.scope === 'web', multi = !!a.multi;
  const day = secs.find(s => s.key === 'day') || secs[0];
  const yesterday = DAY_RE.test(String(a.latest)) && date === a.latest;
  return {
    state: 'ok', date, cur, money, cents, whole, ratio, count, goal, be, web, multi, yesterday,
    goalSet: a.goal_set !== false,
    salesLabel: multi ? 'Total sales' : web ? 'Online store sales' : 'Store sales',
    storeLabel: web ? 'Online store' : 'Store',
    name: yesterday ? 'Yesterday' : WD[at(date).getUTCDay()],
    title: dayTitle(date),
    day, week: secs.find(s => s.key === 'week') || null, month: secs.find(s => s.key === 'month') || null,
    prev: !DAY_RE.test(String(a.oldest)) || plusDays(date, -1) >= a.oldest ? plusDays(date, -1) : null,
    next: DAY_RE.test(String(a.latest)) && plusDays(date, 1) <= a.latest ? plusDays(date, 1) : null,
    platforms: (Array.isArray(a.platforms) ? a.platforms : []).filter(p => p && ok(p.spend) && +p.spend > 0).slice(0, 8),
    changes: (Array.isArray(a.changes) ? a.changes : []).map(x => String(x || '').trim()).filter(Boolean).slice(0, 6),
    merWord: t => MER_WORD[t] || null,
  };
}

/** The plain sentence under the big number. */
export function daySentence(m) {
  const s = m.day;
  if (!ok(s.sales)) return null;
  const out = [`${m.salesLabel} ${m.money(s.sales)}` + (ok(s.plan) && +s.plan > 0 ? `, ${+s.sales >= +s.plan ? 'over' : 'under'} the ${m.money(s.plan)} forecast.` : '.')];
  if (ok(s.mer)) out.push(`Store MER ${m.ratio(s.mer)}` + (m.goal ? `, ${+s.mer >= m.goal ? 'at or above' : 'under'} the ${m.ratio(m.goal)} goal` : '') + (ok(s.spend) ? ` on ${m.money(s.spend)} of ad spend.` : '.'));
  if (ok(s.new_cust) && +s.new_cust > 0 && ok(s.cac)) out.push(`${m.count(s.new_cust)} new ${+s.new_cust === 1 ? 'customer' : 'customers'} at ${m.cents(s.cac)} each.`);
  return out.join(' ');
}

const CSS = `
.dy7 .dy7-w6 { grid-column: span 6; }
.dy7 .l7-krow.dy7-k { margin: 4px 0 0; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.dy7 .dy7-k .l7-tile { min-width: 0; }
.dy7 .dy7-k .rp7-tsub { margin-top: 4px; }
.dy7 .rp7-tsub .l7-state { white-space: nowrap; }
.dy7-chl { list-style: none; margin: 4px 12px 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.dy7-chl li { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 10px; align-items: start; font-size: var(--t2); line-height: 1.45; color: var(--ink); }
.dy7-chl li .ic { width: 16px; height: 16px; margin-top: 2px; color: var(--ember); }
.dy7-foot { margin: 0 12px; font-size: var(--t1); color: var(--muted); max-width: 90ch; text-wrap: pretty; }
.dy7 .rp7-period .rp7-pname { min-width: 0; }
@media (max-width: 1100px) { .dy7 .dy7-w6 { grid-column: span 12; } }
/* a stacked table (phone, or a narrow card): the name on its own line, every kept number in a column under it */
@container (max-width: 600px) {
  .dy7 .dy7-t tbody tr, .dy7 .dy7-t tfoot tr { grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 6px 12px; }
  .dy7 .dy7-t tbody tr > th, .dy7 .dy7-t tfoot tr > th { grid-column: 1 / -1; }
  .dy7 .dy7-t td.keep { align-items: flex-start; }
}
`;

export default {
  title: 'Reports',
  controls: [],
  /* the platform sales are always Triple Whale, last platform click (the Slack daily's own numbers): a fixed line, no Change */
  attrLine: fixedLine(DEFAULT_MODEL),
  async load(ctx) {
    const b = ctx.brand;
    if (!b) return { none: true };
    const day = startOf();
    if (isSample()) {
      const qs = new URLSearchParams(day ? 'start=' + day : '');
      return { b, day, answer: { ...sampleDaily(qs), brand: b.name } };
    }
    try {
      const answer = await read('/api/daily-view?act=' + encodeURIComponent(b.id) + (day ? '&date=' + day : ''), { worker: 'ah', maxAge: 10 * 60e3 });
      return { b, day, answer };
    } catch (e) {
      const body = e instanceof ApiError && e.body && typeof e.body === 'object' ? e.body : {};
      if (e instanceof ApiError && e.status === 400) return { b, day, refused: { text: String(e.message || 'That day cannot be shown.'), latest: DAY_RE.test(String(body.latest)) ? body.latest : null } };
      return { b, day, failed: true };
    }
  },
  render(root, ctx, d) {
    if (d.none) { root.append(empty({ title: 'Pick a brand', text: 'Reports are made per brand. Pick one in the brand switcher.', icon: 'report' })); return; }
    if (!isV7()) { root.append(empty({ title: 'The daily is in the new look', text: 'Turn on the new look in the top bar to read the daily report.', icon: 'report' })); return; }
    addReport7Css();
    addStyles('dy7-css', CSS);
    const page = h('div', { class: 'l7 rp7 dy7' });
    root.append(page);
    const head = label => ctx.setHead({ title: 'Reports', ownPeriod: { label, reason: 'The daily report goes one day at a time' }, actions: [] });
    if (d.failed || d.refused) {
      head(d.day ? dayShort(d.day) : 'Yesterday');
      page.append(d.refused
        ? stateBox({ kind: 'empty', title: d.refused.text, text: d.refused.latest ? 'The latest day is ' + dayTitle(d.refused.latest) + '.' : '', action: d.refused.latest ? 'Open ' + dayShort(d.refused.latest) : null, onAction: d.refused.latest ? () => { location.hash = hrefFor(d.refused.latest); } : null })
        : stateBox({ kind: 'error', title: 'The daily did not load', text: 'Check the connection and try again.', action: 'Try again', onAction: () => refresh() }));
      return;
    }
    const m = dailyModel(d.answer);
    if (m.state !== 'ok') { head('Yesterday'); page.append(stateBox({ kind: 'empty', title: 'No numbers for that day yet', text: 'They are ready the morning after.' })); return; }
    head(m.yesterday ? 'Yesterday, ' + md(m.date) : dayShort(m.date));

    page.append(h('p', { class: 'rp7-ask' }, h('b', null, m.yesterday ? 'How did yesterday go?' : `How did ${m.title} go?`)));
    page.append(rise(hero(m, d.b), 0));
    const grid = h('div', { class: 'rp7-grid' });
    const periods = [m.week, m.month].filter(Boolean).map(s => periodCard(m, s));
    periods.forEach(c => { c.classList.add(periods.length === 2 ? 'dy7-w6' : 'rp7-w12'); grid.append(c); });
    const ch = channelsCard(m);
    if (ch) { ch.classList.add('rp7-w12'); grid.append(ch); }
    const pl = platformsCard(m);
    pl.classList.add('rp7-w12'); grid.append(pl);
    const cg = changesCard(m, d.b);
    cg.classList.add('rp7-w12'); grid.append(cg);
    page.append(grid);
    page.append(h('p', { class: 'dy7-foot' }, (m.web ? 'Store MER is online store sales over all ad spend on every platform. ' : 'Store MER is store sales over all ad spend on every platform. ')
      + (m.multi ? 'Total sales add your other sales channels to the store. ' : '')
      + 'Forecast is this month\'s plan, split by day. Platform sales are Triple Whale attributed (last platform click) and overlap, so they add up to more than the store. '
      + 'A day can still move a little as late orders and refunds land.'));
  },
};

/* ---------- the hero: the day, its total against forecast, the four numbers ---------- */
function hero(m, b) {
  const step = (day, dir) => {
    const icon = ic(dir < 0 ? 'chevron-left' : 'chevron-right');
    if (!day) return h('span', { class: 'rp7-step off', 'aria-hidden': 'true' }, icon);
    return h('a', { class: 'rp7-step', href: hrefFor(day), 'aria-label': (dir < 0 ? 'Day before: ' : 'Day after: ') + dayTitle(day) }, icon);
  };
  const s = m.day;
  const top = h('div', { class: 'rp7-hhead' },
    h('p', { class: 'rp7-eye' }, 'Daily report', ' · ', b.name),
    h('div', { class: 'rp7-period' }, step(m.prev, -1), h('h2', { class: 'rp7-pname' }, m.yesterday ? 'Yesterday, ' + md(m.date) : m.title), step(m.next, 1)));
  const big = h('div', { class: 'l7-hero-n rp7-big' }, fig(s.sales, m.money, { cls: 'l7-hn', label: m.salesLabel }), vsChip(s.sales, s.plan));
  const say = daySentence(m);
  const kids = [top, h('p', { class: 'rp7-lbl' }, m.salesLabel), big,
    m.multi && ok(s.store) ? h('p', { class: 'rp7-note rp7-parts' }, `${m.storeLabel} ${m.money(s.store)}`) : null,
    say ? h('p', { class: 'rp7-say' }, say) : null,
    h('div', { class: 'l7-hstats rp7-tiles' }, numbers(m, s, { hero: true }))];
  if (!m.goalSet) kids.push(h('p', { class: 'rp7-frz' }, ic('info'), h('span', null, `No goal set for ${MONTH[+m.date.slice(5, 7) - 1]}, so there is no forecast.`)));
  return heroPanel({ label: 'Daily report, ' + m.title, kids });
}

/* the four numbers of a window: ad spend against forecast, Store MER against goal, new customers, cost per new customer;
   a period card adds its sales first */
function numbers(m, s, { hero = false } = {}) {
  const cls = hero ? 'l7-hstat' : '';
  const sub = (...x) => h('div', { class: 'rp7-tsub' }, ...x.filter(Boolean));
  const foot = t => (t ? h('span', { class: 'l7-wn' }, t) : null);
  const out = [];
  if (!hero) out.push(tile({ label: m.salesLabel, value: ok(s.sales) ? +s.sales : null, fmt: m.money, cls,
    sub: sub(vsChip(s.sales, s.plan, { short: true }), foot(ok(s.plan) && +s.plan > 0 ? 'Forecast ' + m.money(s.plan) : m.multi && ok(s.store) ? `${m.storeLabel} ${m.money(s.store)}` : null)) }));
  out.push(tile({ label: 'Ad spend', value: ok(s.spend) ? +s.spend : null, fmt: m.money, cls,
    sub: sub(vsChip(s.spend, s.spend_plan, { color: false, short: !hero }), foot(ok(s.spend_plan) && +s.spend_plan > 0 ? 'Forecast ' + m.money(s.spend_plan) : 'Every platform')) }));
  out.push(tile({ label: 'Store MER', value: ok(s.mer) ? +s.mer : null, fmt: m.ratio, cls,
    sub: sub(m.goal && s.tone ? stateChip(s.tone === 'good' ? 'good' : 'bad', m.merWord(s.tone)) : null, foot(m.goal ? 'Goal ' + m.ratio(m.goal) : 'No goal set')) }));
  if (hero) out.push(tile({ label: 'New customers', value: ok(s.new_cust) ? +s.new_cust : null, fmt: m.count, cls, sub: sub(foot('Paying, first order')) }));
  out.push(tile({ label: 'Cost per new customer', value: ok(s.cac) ? +s.cac : null, fmt: m.cents, cls,
    sub: sub(foot(ok(s.new_cust) && +s.new_cust > 0 ? (hero ? 'All ad spend over new customers' : `${m.count(s.new_cust)} new ${+s.new_cust === 1 ? 'customer' : 'customers'}`) : 'No new customers')) }));
  return out;
}

function periodCard(m, s) {
  const name = s.key === 'week' ? 'Week to date' : MONTH[+m.date.slice(5, 7) - 1] + ' so far';
  const dates = DAY_RE.test(String(s.from)) ? (s.from === m.date ? md(m.date) : md(s.from) + ' to ' + md(m.date)) : null;
  const ans = ok(s.sales) && ok(s.plan) && +s.plan > 0
    ? `${m.money(s.sales)} in sales, ${Math.abs(Math.round((+s.sales / +s.plan - 1) * 100))}% ${+s.sales >= +s.plan ? 'over' : 'under'} the ${m.money(s.plan)} forecast.`
    : ok(s.sales) ? `${m.money(s.sales)} in sales.` : null;
  const c = card({ title: name, win: dates, answer: ans });
  c.append(h('div', { class: 'l7-krow dy7-k' }, numbers(m, s)));
  return c;
}

const stacked = (t, n) => { t.classList.add('dy7-t'); t.style.setProperty('--n', String(n)); return t; };

/* ---------- sales by channel: the store and every other place the brand sells, day / week / month ---------- */
function channelsCard(m) {
  if (!m.multi) return null;
  const secs = [m.day, m.week, m.month].filter(Boolean);
  const head = s => (s.key === 'day' ? (m.yesterday ? 'Yesterday' : dayShort(m.date).slice(0, 3)) : s.key === 'week' ? 'Week to date' : MON[+m.date.slice(5, 7) - 1] + ' so far');
  const labels = [];
  for (const s of secs) for (const c of (s.channels || [])) { const l = String((c && c.label) || '').trim(); if (l && !labels.includes(l)) labels.push(l); }
  const rows = [{ name: m.storeLabel, ...Object.fromEntries(secs.map(s => [s.key, ok(s.store) ? +s.store : null])) },
    ...labels.slice(0, 8).map(l => ({ name: l, ...Object.fromEntries(secs.map(s => { const hit = (s.channels || []).find(x => x && String(x.label).trim() === l); return [s.key, hit && ok(hit.sales) ? +hit.sales : 0]; })) }))];
  const total = { name: 'Total sales', ...Object.fromEntries(secs.map(s => [s.key, ok(s.sales) ? +s.sales : null])) };
  const c = card({ title: 'Sales by channel', answer: ok(m.day.store) && ok(m.day.sales) && +m.day.sales > 0 ? `The store was ${Math.round(+m.day.store / +m.day.sales * 100)}% of ${m.yesterday ? 'yesterday\'s' : 'the day\'s'} sales.` : null });
  c.append(stacked(table7({ cols: [{ key: 'name', label: 'Channel', sort: false }, ...secs.map(s => ({ key: s.key, label: head(s), num: true, sort: false, keep: true, fmt: v => (ok(v) ? m.whole(v) : '') }))], rows, total }), secs.length));
  return c;
}

/* ---------- by platform: spend is the platform's own, sales and orders are Triple Whale last platform click ---------- */
function platformsCard(m) {
  const logo = n => { const id = /meta|facebook/i.test(n) ? 'meta' : /google/i.test(n) ? 'google' : /tiktok/i.test(n) ? 'tiktok' : /amazon/i.test(n) ? 'amazon' : null; return id ? svgNode(sourceLogo(id, 16)) : null; };
  const rows = m.platforms.map(p => {
    const synced = p.sales != null;
    return { name: String(p.name || 'Platform'), spend: +p.spend, sales: synced ? +p.sales : null, orders: synced ? +p.orders || 0 : null,
      roas: synced && ok(p.roas) && +p.sales > 0 ? +p.roas : null, cpa: synced && ok(p.cpa) ? +p.cpa : null, synced };
  });
  const c = card({ title: 'By platform', answer: rows.length ? 'Spend is each platform\'s own. Sales and orders are Triple Whale, last platform click.' : null });
  if (!rows.length) { c.append(stateBox({ kind: 'empty', title: 'No ad spend that day' })); return c; }
  const none = r => (r.synced ? '' : 'Not in yet');
  c.append(stacked(table7({
    cols: [
      { key: 'name', label: 'Platform', sort: false, fmt: (v, r) => nameCell({ mark: logo(v), label: v }) },
      { key: 'spend', label: 'Spend', num: true, keep: true, fmt: v => m.whole(v) },
      { key: 'sales', label: 'Sales', num: true, keep: true, fmt: (v, r) => (v == null ? none(r) : m.whole(v)) },
      { key: 'orders', label: 'Orders', num: true, fmt: (v, r) => (v == null ? none(r) : m.count(v)) },
      { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: (v, r) => (v == null ? (r.synced ? 'No sales' : none(r)) : m.ratio(v)) },
      { key: 'cpa', label: 'CPA', num: true, keep: true, fmt: (v, r) => (v == null ? (r.synced ? 'No orders' : none(r)) : m.cents(v)) },
    ], rows, sortKey: 'spend', sortDir: 'desc' }), 4));
  return c;
}

/* ---------- what we changed that day ---------- */
function changesCard(m, b) {
  const c = card({ title: m.yesterday ? 'What we changed yesterday' : `What we changed on ${dayShort(m.date)}`, sub: 'Every change our team made to the ads that day, in plain words.' });
  if (!m.changes.length) c.append(stateBox({ kind: 'empty', title: 'No changes that day', text: 'We let the ads run.' }));
  else c.append(h('ul', { class: 'dy7-chl' }, m.changes.map(x => h('li', null, ic('check'), h('span', null, x)))));
  c.append(h('a', { class: 'rp7-more-l', href: `#/brand/${encodeURIComponent(b.slug)}/changes/index` }, 'See every change', ic('chevron-right')));
  return c;
}
