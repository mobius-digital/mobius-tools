/* The client's DAILY on the report page (report.html?t=<report token>&period=daily&start=YYYY-MM-DD, 2026-12-09).
   The "See the full daily" button under the Slack client daily opens it. It reads profit GET
   /api/daily-view/<token>?date= (the account-health worker builds it from the same numbers the Slack daily uses and
   whitelists them, dailyview.js). Same look and parts as the weekly page (public.js): the head, the numbers tiles,
   tables, the link list, the foot. Content order: the day's numbers (sales, ad spend, Store MER, cost per new customer)
   each with its forecast or goal beside it; week to date and the month so far as smaller tiles; sales by channel; by
   platform (spend, sales, ROAS, CPA); what we changed that day with the link to every change; the days around it.
   A WHITELIST RENDERER like public.js: dailyView() copies named fields into a plain view and renderDaily() prints only
   that view. Never imports session.js, router.js, shell.js, write.js or kit/blocks.js (tests/reportpublic.mjs). */

import { h } from '../../kit.js';
import { numText, columnFormatter } from '../../kit/number.js';
import { datesLabel } from '../../fmt.js';
import { ORG_NAME } from '../../config.js';

const TOKEN_RE = /^[a-f0-9]{16,}$/i;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DASHES = new RegExp('\\s*[' + String.fromCharCode(0x2013, 0x2014) + ']\\s*', 'g');
const clean = t => String(t == null ? '' : t).replace(DASHES, ', ').replace(/[*_`]/g, '').trim();
const ok = v => v != null && v !== '' && isFinite(+v);
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const at = ymd => new Date(ymd + 'T12:00:00Z');
const plusDays = (ymd, n) => { const d = at(ymd); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** 'Tuesday, December 8' */
export const dayTitle = ymd => { const d = at(ymd); return `${WEEKDAY[d.getUTCDay()]}, ${MONTH[d.getUTCMonth()]} ${d.getUTCDate()}`; };
const dayShort = ymd => { const d = at(ymd); return `${WEEKDAY[d.getUTCDay()].slice(0, 3)}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };
const TONE = { good: { text: 'At or above goal', cls: 'up' }, warn: { text: 'Under goal', cls: 'warn' }, bad: { text: 'Under break-even', cls: 'down' } };

/** Over or under a forecast, in percent: { text, tone } or null with no forecast. plain = never colored. */
export function vsForecast(v, plan, plain = false) {
  if (!ok(v) || !ok(plan) || +plan <= 0) return null;
  const p = Math.round((+v / +plan - 1) * 100);
  if (p === 0) return { text: 'On forecast', tone: 'flat' };
  return { text: `${Math.abs(p).toLocaleString('en-US')}% ${p > 0 ? 'over' : 'under'} forecast`, tone: plain ? 'flat' : p > 0 ? 'up' : 'down' };
}

/**
 * The view the page prints, from a /api/daily-view answer. Pure (no DOM, no network).
 * dayHref(date) -> the link to another day; allHref -> the weekly and monthly reports.
 */
export function dailyView(answer, { dayHref = () => '#', allHref = '#' } = {}) {
  const a = answer && typeof answer === 'object' ? answer : {};
  const brand = clean(a.brand || 'Your brand').slice(0, 80) || 'Your brand';
  const cur = /^[A-Z]{3}$/.test(String(a.currency)) ? a.currency : 'USD';
  const date = DAY_RE.test(String(a.date)) ? a.date : null;
  const secs = (Array.isArray(a.sections) ? a.sections : []).filter(s => s && ['day', 'week', 'month'].includes(s.key));
  if (!date || !secs.length) return { state: 'none', brand };
  const money = v => numText(v, 'money', { cur });
  const ratio = v => numText(v, 'ratio');
  const web = a.scope === 'web', multi = !!a.multi;
  const goal = ok(a.goal_mer) && +a.goal_mer > 0 ? +a.goal_mer : null;
  const be = goal && ok(a.break_even) && +a.break_even > 0 && +a.break_even < goal ? +a.break_even : null;
  const toneOf = t => (TONE[t] ? { text: t === 'warn' && be ? 'Under goal, above break-even' : TONE[t].text, tone: TONE[t].cls } : null);
  const salesLabel = multi ? 'Total sales' : web ? 'Online store sales' : 'Store sales';
  const tilesOf = s => [
    { key: 'sales', label: salesLabel, value: money(s.sales), change: vsForecast(s.sales, s.plan),
      sub: [ok(s.plan) ? 'Forecast ' + money(s.plan) : '', multi && ok(s.store) ? (web ? 'Online store ' : 'Store ') + money(s.store) : ''].filter(Boolean) },
    { key: 'spend', label: 'Ad spend', value: money(s.spend), change: vsForecast(s.spend, s.spend_plan, true),
      sub: ok(s.spend_plan) ? ['Forecast ' + money(s.spend_plan)] : ['Every ad platform'] },
    { key: 'mer', label: 'Store MER', value: ratio(s.mer), change: toneOf(s.tone), sub: goal ? ['Goal ' + ratio(goal)] : [] },
    ...(ok(s.cac) && ok(s.new_cust) ? [{ key: 'cac', label: 'Cost per new customer', value: money(s.cac), change: null,
      sub: [`${numText(s.new_cust, 'count')} new ${+s.new_cust === 1 ? 'customer' : 'customers'}`] }] : []),
  ];
  const block = s => ({ key: s.key, name: clean(s.name).slice(0, 40) || (s.key === 'day' ? 'The day' : s.key === 'week' ? 'Week to date' : 'Month so far'),
    dates: DAY_RE.test(String(s.from)) ? datesLabel(s.from, date) : '', tiles: tilesOf(s) });
  const lead = block(secs.find(s => s.key === 'day') || secs[0]);
  const periods = secs.filter(s => s.key !== lead.key).map(block);
  const yesterday = lead.name === 'Yesterday';

  /* sales by channel: only for a brand that sells in more places than its own store */
  let channels = null;
  if (multi) {
    const cols = secs.map(s => ({ head: s.key === 'day' ? (yesterday ? 'Yesterday' : dayShort(date).slice(0, 3)) : s.key === 'week' ? 'Week' : MON[+date.slice(5, 7) - 1], s }));
    const labels = [];
    for (const s of secs) for (const c of (Array.isArray(s.channels) ? s.channels : [])) { const l = clean(c && c.label).slice(0, 40); if (l && !labels.includes(l)) labels.push(l); }
    const rowsRaw = [{ label: web ? 'Online store' : 'Store', vals: cols.map(c => c.s.store) },
      ...labels.slice(0, 8).map(l => ({ label: l, vals: cols.map(c => { const hit = (c.s.channels || []).find(x => x && clean(x.label) === l); return hit && ok(hit.sales) ? +hit.sales : 0; }) })),
      { label: 'Total', total: true, vals: cols.map(c => c.s.sales) }];
    const fmt = cols.map((_, i) => columnFormatter(rowsRaw.map(r => r.vals[i]), 'money', { cur }));
    channels = { heads: cols.map(c => c.head), rows: rowsRaw.map(r => ({ label: r.label, total: !!r.total, cells: r.vals.map((v, i) => fmt[i](v)) })) };
  }

  const platforms = (Array.isArray(a.platforms) ? a.platforms : []).filter(p => p && ok(p.spend) && +p.spend > 0).slice(0, 8).map(p => {
    const synced = ok(p.sales);
    return { label: clean(p.name).slice(0, 30) || 'Platform', spend: money(p.spend), sales: synced ? money(p.sales) : null,
      roas: synced && ok(p.roas) ? ratio(p.roas) : null, cpa: synced && ok(p.cpa) ? money(p.cpa) : null,
      orders: synced && ok(p.orders) ? numText(p.orders, 'count') : null, note: synced ? (+p.orders > 0 ? null : 'No orders credited') : 'Sales not credited yet' };
  });

  const lines = (Array.isArray(a.changes) ? a.changes : []).map(clean).filter(Boolean).slice(0, 4);
  const href = typeof a.updates_url === 'string' && /^https:\/\/mobiuslocus\.com\//.test(a.updates_url) ? a.updates_url : null;
  const changes = lines.length ? { title: yesterday ? 'What we changed yesterday' : `What we changed on ${dayShort(date)}`, lines, href } : null;

  const nav = [];
  const prev = plusDays(date, -1), next = plusDays(date, 1);
  if (!DAY_RE.test(String(a.oldest)) || prev >= a.oldest) nav.push({ label: 'Day before', note: dayShort(prev), href: dayHref(prev) });
  if (DAY_RE.test(String(a.latest)) && next <= a.latest) nav.push({ label: 'Day after', note: dayShort(next), href: dayHref(next) });
  nav.push({ label: 'Weekly and monthly reports', note: 'Every report we sent', href: allHref });

  const goalLine = a.goal_set === false ? `No goal set for ${MONTH[+date.slice(5, 7) - 1]}.` : goal ? `Goal ${ratio(goal)} Store MER${be ? `, break-even ${ratio(be)}` : ''}.` : '';
  return {
    state: 'ok', kind: 'daily', brand, cur, date,
    title: 'Daily report, ' + dayTitle(date),
    meta: (goalLine ? goalLine + ' ' : '') + 'Prepared by ' + ORG_NAME + '.',
    lead, periods, channels, platforms, changes, nav,
    foot: (web ? 'Store MER is online store sales over all ad spend on every platform. ' : 'Store MER is store sales over all ad spend on every platform. ')
      + (multi ? 'Total sales add your other sales channels to the store. ' : '')
      + 'Forecast is this month\'s plan, split by day. Platform sales are Triple Whale attributed (last platform click) and overlap. '
      + 'The numbers are read fresh each time you open this page, so a day can still move a little as late orders and refunds land.',
  };
}

/* ---------- the DOM ---------- */
const lab = (t, dates) => h('h2', { class: 'pr-lab' }, t, dates ? h('span', { class: 'pr-when' }, ' ' + dates) : null);
const tileGrid = (tiles, small) => h('div', { class: 'pr-tiles' + (tiles.length === 4 ? ' pr-t4' : '') + (small ? ' pr-sm' : '') },
  tiles.map((t, i) => h('div', { class: 'pr-tile' + (!small && i === 0 && tiles.length % 2 ? ' pr-hero' : '') },
    h('span', { class: 'pr-tl' }, t.label), h('b', { class: 'pr-tv num' }, t.value),
    t.change ? h('span', { class: 'pr-ch ' + t.change.tone }, t.change.text) : null,
    ...(t.sub || []).map(x => h('span', { class: 'pr-ts' }, x)))));

/** Draw a daily view into root. */
export function renderDaily(root, v) {
  document.title = v.state === 'ok' ? `${v.brand}, ${v.title}` : `${v.brand}, daily report`;
  const mini = (value, label) => h('div', { class: 'pr-mn' }, h('b', { class: 'pr-mv num' }, value), h('span', { class: 'pr-ts' }, label));
  root.replaceChildren(...[
    h('header', { class: 'pr-head' }, h('p', { class: 'pr-brand' }, v.brand), h('h1', { class: 'pr-title' }, v.title), h('p', { class: 'pr-meta' }, v.meta)),
    h('section', null, lab(v.lead.name, v.lead.dates), tileGrid(v.lead.tiles, false)),
    ...v.periods.map(p => h('section', null, lab(p.name, p.dates), tileGrid(p.tiles, true))),
    v.channels ? h('section', null, lab('Sales by channel'), h('div', { class: 'pr-tw' }, h('table', { class: 'pr-t pr-tc' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Channel'), v.channels.heads.map(x => h('th', { scope: 'col', class: 'n' }, x)))),
      h('tbody', null, v.channels.rows.map(r => h('tr', { class: r.total ? 'pr-total' : null }, h('th', { scope: 'row' }, r.label), r.cells.map(c => h('td', { class: 'n num' }, c)))))))) : null,
    v.platforms.length ? h('section', null, lab('By platform', v.lead.dates), h('div', { class: 'pr-plats' }, v.platforms.map(p => h('div', { class: 'pr-tile' },
      h('span', { class: 'pr-tl' }, p.label),
      h('div', { class: 'pr-mini' }, mini(p.spend, 'Spend'), ...(p.sales ? [mini(p.sales, 'Sales'), mini(p.roas || 'No data', 'ROAS'), mini(p.cpa || 'No orders', p.orders && p.orders !== '0' ? `CPA,${p.orders} ${p.orders === '1' ? 'order' : 'orders'}` : 'CPA')] : [])),
      p.note ? h('span', { class: 'pr-ts' }, p.note) : null))),
      h('p', { class: 'pr-note' }, 'Platform sales are Triple Whale attributed and overlap, so they add up to more than the store.')) : null,
    v.changes ? h('section', null, lab(v.changes.title), h('div', { class: 'pr-tile' }, h('ul', { class: 'pr-ul' }, v.changes.lines.map(x => h('li', null, x))),
      v.changes.href ? h('a', { class: 'pr-more', href: v.changes.href, rel: 'noopener' }, 'See every change') : null)) : null,
    h('section', null, lab('More days'), h('nav', { class: 'pr-older', 'aria-label': 'Other days and reports' }, v.nav.map(x =>
      h('a', { href: x.href }, h('span', null, x.label), h('span', { class: 'pr-quiet' }, x.note))))),
    h('p', { class: 'pr-foot' }, v.foot),
  ].filter(Boolean));
}

/* ---------- read ---------- */
/** The answer for a daily address. -> { answer } | { fail: 'token' | 'signed' | 'net' | 'date', message, latest } */
export async function loadDaily(qs, { reader, ApiError }) {
  const tok = String(qs.get('t') || '').trim();
  if (!TOKEN_RE.test(tok)) return { fail: 'token' };
  const start = qs.get('start');
  const sel = start ? '?date=' + encodeURIComponent(DAY_RE.test(start) ? start : 'bad') : '';
  try {
    return { answer: await reader('/api/daily-view/' + tok + sel, { worker: 'profit', fresh: true, maxAge: 0 }) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { fail: 'token' };
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return { fail: 'signed' };
    if (e instanceof ApiError && e.status === 400) {
      const b = e.body && typeof e.body === 'object' ? e.body : {};
      return { fail: 'date', message: clean(e.message).slice(0, 200), latest: DAY_RE.test(String(b.latest)) ? b.latest : null };
    }
    return { fail: 'net' };
  }
}

/* ---------- sample (?sample=1&period=daily): invented numbers for a sample world brand, no network ---------- */
export function sampleDaily(qs) {
  const latest = '2026-12-08';
  const date = DAY_RE.test(qs.get('start') || '') && qs.get('start') <= latest ? qs.get('start') : latest;
  const ym = date.slice(0, 7), mon = MONTH[+date.slice(5, 7) - 1];
  const dow = (at(date).getUTCDay() + 6) % 7, wk = plusDays(date, -dow);
  const nDays = +date.slice(8, 10), wDays = dow + 1;
  const sec = (key, name, from, k) => ({ key, name, from, to: date, sales: 9840 * k, store: 8215 * k, spend: 3120 * k, mer: 8215 / 3120 - (key === 'month' ? 0.31 : 0),
    tone: key === 'month' ? 'warn' : 'good', plan: 9100 * k, spend_plan: 3300 * k, new_cust: 41 * k, cac: 3120 / 41,
    channels: [{ label: 'Amazon', sales: 1310 * k }, { label: 'TikTok Shop', sales: 315 * k }] });
  return {
    brand: 'Northlake Golf', date, currency: 'USD', latest, oldest: plusDays(latest, -59), scope: 'web', multi: true,
    goal_mer: 2.5, break_even: 1.6, goal_set: true,
    sections: [sec('day', date === latest ? 'Yesterday' : WEEKDAY[at(date).getUTCDay()], date, 1),
      ...(wDays > 1 ? [sec('week', 'Week to date', wk, wDays * 0.97)] : []), sec('month', `${mon} so far`, ym + '-01', nDays * 0.94)],
    platforms: [{ name: 'Meta', spend: 2410, sales: 6020, orders: 52, roas: 6020 / 2410, cpa: 2410 / 52 },
      { name: 'Google', spend: 640, sales: 1890, orders: 17, roas: 1890 / 640, cpa: 640 / 17 },
      { name: 'TikTok', spend: 70, sales: 0, orders: 0, roas: 0, cpa: null }],
    changes: ['Budgets: 2 raised. Gift guide $300 to $400 a day.', 'Ads: 6 new loaded, 2 turned off.'],
    updates_url: 'https://mobiuslocus.com/profit/?open=adupdates&act=brand_sample',
  };
}
