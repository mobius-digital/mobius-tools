/* The brand peek (walk step 4, 2026-12-18). Tap a brand on an agency page (check-in, Morning report, a meeting) and
   its store opens over the page: what happened at this brand in this window, and is it real? Close it and you are on
   the same row, same scroll, same step (sheet7 puts focus back on what opened it).

   Top to bottom: the answer line, the window pills, MER both ways (online store and every channel, same ad spend),
   where visits stopped (Google Analytics, against the day or week before), sales by hour (one day only), is a customer
   worth it (90-day LTV against cost to win, read last because it is slow), channels (spend by platform, then visits
   by channel), and links to the full pages with the dates.

   Reads only routes that exist: profit /api/client (store + spend + hours), ah /api/google/website (visits),
   profit /api/customers (LTV against CAC). A client login sees only its own brand: brandguard already holds these.
   The address keeps it: ?peek=<brand id>&pw=yesterday|today|7d, so a reload opens it again (restorePeek). */

import { h } from './v7-dom.js';
import { sheet7, seg, tile, stateChip, skeleton7, vsLine, rankBars, niceTop, unitize } from './v7.js';
import { load, enc, num } from '../reads.js';
import { isSample } from '../data.js';
import { storeRead } from '../metrics.js';
import { localDate, addDays } from '../window.js';
import { session } from '../session.js';

const WINS = [{ id: 'yesterday', label: 'Yesterday' }, { id: 'today', label: 'Today' }, { id: '7d', label: '7 days' }, { id: 'week', label: 'Last week' }];
const money = v => (v == null ? '-' : '$' + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : (+v).toFixed(2)));
const xx = v => (v == null ? '-' : (+v).toFixed(2) + 'x');
const int = v => (v == null ? '-' : Math.round(v).toLocaleString('en-US'));
const pct = v => (v == null ? '-' : (v * 100).toFixed(1) + '%');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = s => { const [, m, d] = String(s).split('-'); return MON[+m - 1] + ' ' + +d; };
const hourWord = i => (i === 0 ? '12am' : i < 12 ? i + 'am' : i === 12 ? 'noon' : i - 12 + 'pm');

/** The dates a window covers, in the brand's own day, plus the window before it (for the funnel). Pure, tested. */
export function peekRange(win, tz, now = Date.now()) {
  const today = localDate(tz, now);
  if (win === 'today') return { from: today, to: today, pfrom: addDays(today, -1), pto: addDays(today, -1), days: 1, words: 'Today so far', before: 'yesterday' };
  if (win === 'week') {
    /* the last full Monday to Sunday week, the week the weekly reports and the Monday meeting read */
    const dow = (new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7, to = addDays(today, -dow - 1), from = addDays(to, -6);
    return { from, to, pfrom: addDays(from, -7), pto: addDays(from, -1), days: 7, words: 'Week of ' + md(from) + ' to ' + md(to), before: 'the week before' };
  }
  if (win === '7d') { const to = addDays(today, -1), from = addDays(to, -6); return { from, to, pfrom: addDays(from, -7), pto: addDays(from, -1), days: 7, words: md(from) + ' to ' + md(to), before: 'the 7 days before' }; }
  const y = addDays(today, -1);
  return { from: y, to: y, pfrom: addDays(y, -1), pto: addDays(y, -1), days: 1, words: 'Yesterday, ' + md(y), before: md(addDays(y, -1)) };
}

/** The steps of the visits funnel from a Google Analytics read. Visit counts (sessions that added to cart / checked
    out) when the read has them, else events. A step above the one before is shown as a count with no rate. */
export function funnelSteps(cur, prev) {
  if (!cur || num(cur.sessions) == null) return null;
  const byVisit = num(cur.atcSessions) != null;
  const cart = o => o && num(byVisit ? o.atcSessions : o.addToCarts), chk = o => o && num(byVisit ? o.checkoutSessions : o.checkouts);
  const steps = [['Visits', num(cur.sessions), prev && num(prev.sessions)], ['Carts', cart(cur), cart(prev)], ['Checkouts', chk(cur), chk(prev)],
    ['Orders', num(cur.ecommercePurchases ?? cur.purchases), prev && num(prev.ecommercePurchases ?? prev.purchases)]].filter(s => s[1] != null);
  const conv = steps.length && steps[0][1] > 0 ? steps[steps.length - 1][1] / steps[0][1] : null;
  const pconv = prev && num(prev.sessions) > 0 && steps[steps.length - 1][2] != null ? steps[steps.length - 1][2] / num(prev.sessions) : null;
  const over = steps.some((s, i) => i && s[1] > steps[i - 1][1]);
  const out = steps.map(([label, value, before], i) => ({ label, value, before,
    rate: i && steps[i - 1][1] > 0 ? value / steps[i - 1][1] : null,
    prate: i && before != null && steps[i - 1][2] > 0 ? before / steps[i - 1][2] : null }));
  /* where visits stopped: the step whose rate fell most against the window before; with no fall, the biggest drop */
  let stop = -1, fell = false, worst = 0.97;
  out.forEach((s, i) => { if (i && s.rate != null && s.prate > 0 && s.rate <= 1) { const r = s.rate / s.prate; if (r < worst) { worst = r; stop = i; fell = true; } } });
  if (stop < 0) { let lo = 2; out.forEach((s, i) => { if (i && s.rate != null && s.rate < lo) { lo = s.rate; stop = i; } }); }
  return { steps: out, conv, pconv, over, byVisit, stop, fell };
}

/** "Dec 16" reads "on Dec 16"; "yesterday" and "the week before" read as they are. */
export const onWord = b => (/^[A-Z][a-z]{2} \d/.test(String(b)) ? 'on ' + b : String(b));
const DID = { Carts: 'added to cart', Checkouts: 'reached checkout', Orders: 'ordered' };
const AT = { Carts: 'the cart', Checkouts: 'checkout', Orders: 'the order' };
/** The one sentence on where visits stopped, from funnelSteps. */
export function stopLine(f, before) {
  if (!f || f.stop < 1) return '';
  const s = f.steps[f.stop], prev = f.steps[f.stop - 1].label.toLowerCase();
  const said = `${pct(s.rate)} of ${prev} ${DID[s.label] || 'went on'}`;
  return f.fell ? `${s.label} fell the most: ${said}, against ${pct(s.prate)} ${onWord(before)}.`
    : `The biggest drop is at ${AT[s.label] || s.label.toLowerCase()}: ${said}.`;
}

/** One sentence that says what happened, from the numbers only. */
export function answerLine({ orders, sessions, prevOrders, web, all, spend, lead = false, stop = '' }) {
  const parts = [];
  if (lead && sessions != null) parts.push(`From ${int(sessions)} visits.`);
  else if (orders != null && sessions != null) parts.push(`${int(orders)} ${orders === 1 ? 'order' : 'orders'} from ${int(sessions)} visits` + (prevOrders != null ? `, against ${int(prevOrders)} before.` : '.'));
  if (web != null && all != null && spend > 0 && all > web * 1.5) parts.push(`Most sales came from outside the online store: ${money(all - web)} of ${money(all)}. The online store did ${money(web)} on ${money(spend)} of ads.`);
  else if (web != null && spend > 0) parts.push(`The online store did ${money(web)} on ${money(spend)} of ads.`);
  if (stop) parts.splice(1, 0, stop);
  return parts.join(' ') || 'Reading this brand.';
}

/* the sample world (?sample=1) has no Analytics or customers answer for the peek: these stand in, Northlake shaped */
const SAMPLE_GA = { cur: { sessions: 1840, addToCarts: 212, atcSessions: 161, checkouts: 96, checkoutSessions: 88, ecommercePurchases: 41 },
  prev: { sessions: 1712, addToCarts: 198, atcSessions: 150, checkouts: 101, checkoutSessions: 92, ecommercePurchases: 44 },
  channels: [['Paid Social', 742, 14.2, 9], ['Paid Search', 388, 96.5, 14], ['Direct', 301, 88.1, 8], ['Email', 214, 121.4, 7], ['Organic Search', 141, 143, 3], ['Referral', 54, 64.3, 0]]
    .map(([group, sessions, averageSessionDuration, ecommercePurchases]) => ({ group, sessions, averageSessionDuration, ecommercePurchases })) };
const SAMPLE_LC = { horizon: 90, ltv: 168.4, cac: 61.2, ratio: 2.75, customers: 1284 };

/* ---------- the address ---------- */
const qs = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setAddr(act, win) {
  try {
    const [path] = String(location.hash || '#/').split('?');
    const q = qs();
    if (act) { q.set('peek', act); q.set('pw', win); } else { q.delete('peek'); q.delete('pw'); }
    const s = q.toString();
    history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : ''));
  } catch {}
}

/* ---------- the parts ---------- */
const sec = (title, sub, ...kids) => h('section', { class: 'pk7-sec' }, h('div', { class: 'pk7-h' }, h('h3', null, title), sub ? h('span', { class: 'l7-wn' }, sub) : null), ...kids);
const wait = () => skeleton7('tiles', { n: 2 });
const none = t => h('p', { class: 'l7-wn' }, t);
/** The kit's vs line, said the way the rest of the sheet says it. */
const against = el => { const sp = el && el.querySelector('span:last-child'); if (sp && /^vs /.test(sp.textContent)) sp.textContent = 'against ' + sp.textContent.slice(3); return el; };

function merBlock(t, goal) {
  if (!t) return none('The store numbers for these dates are not in yet.');
  const spend = num(t.spend), web = num(t.sales), all = num(t.all_sales ?? t.sales);
  const w = spend > 0 && web != null ? web / spend : null, a = spend > 0 && all != null ? all / spend : null;
  const tone = v => (goal == null || v == null ? null : v >= goal * 0.98 ? 'good' : 'bad');
  const chipFor = v => (tone(v) ? stateChip(tone(v), tone(v) === 'good' ? 'At goal ' + xx(goal) : 'Under goal ' + xx(goal)) : null);
  if (w != null && a != null && Math.abs(a - w) <= Math.max(0.005 * a, 0.005)) {
    return h('div', { class: 'pk7-one' },
      h('p', null, h('span', { class: 'l7-num' }, ...unitize(xx(w))), h('span', null, ' the same both ways')), chipFor(w),
      h('p', { class: 'l7-wn' }, `Every sale was on the online store: ${money(web)} on ${money(spend)} of ad spend.`),
      goal != null ? null : h('p', { class: 'l7-wn pk7-mute' }, 'No goal set for this brand.'));
  }
  return h('div', null,
    h('div', { class: 'pk7-two' },
      tile({ label: 'Online store only', text: xx(w), sub: h('div', null, tone(w) ? stateChip(tone(w), tone(w) === 'good' ? 'At goal' : 'Under goal') : null, h('div', { class: 'l7-wn' }, money(web) + ' sales')) }),
      tile({ label: 'Every channel', text: xx(a), sub: h('div', null, tone(a) ? stateChip(tone(a), tone(a) === 'good' ? 'At goal' : 'Under goal') : null, h('div', { class: 'l7-wn' }, money(all) + ' sales')) })),
    h('p', { class: 'l7-wn' }, `Both on ${money(spend)} of ad spend. Sales outside the online store add ${money(all - web)}.` + (goal != null ? ` Goal ${xx(goal)}.` : ' No goal set.')));
}

function funnelBlock(f, before) {
  if (!f) return none('Google Analytics is not connected for this brand, so visits are not read here.');
  const v0 = Math.max(1, f.steps[0].value || 0);
  const W = f.steps.map(s => Math.max(10, Math.min(100, Math.sqrt(Math.max(0, s.value || 0) / v0) * 100)));
  const list = h('ol', { class: 'pk7-fun', 'aria-label': 'Where visits stopped' }, f.steps.map((s, i) => {
    const prev = i ? f.steps[i - 1].label.toLowerCase() : null, stop = i === f.stop;
    const a = W[i ? i - 1 : 0] / 2, b = Math.min(W[i], W[i ? i - 1 : 0]) / 2;
    const clip = `polygon(${50 - a}% 0, ${50 + a}% 0, ${50 + b}% 100%, ${50 - b}% 100%)`;
    const foot = i === 0 ? (s.before != null ? `${int(s.before)} ${onWord(before)}` : 'Where it starts')
      : s.rate == null ? '' : s.rate > 1 ? `${int(s.value)} of ${int(f.steps[i - 1].value)} ${prev}, counted on its own` : `${pct(s.rate)} of ${prev}` + (s.prate != null ? ` (${pct(s.prate)} ${onWord(before).replace(/ /g, '\u00a0')})` : '');
    return h('li', { class: stop ? 'stop' : null },
      h('div', { class: 'pk7-fs', 'aria-hidden': 'true' }, h('i', { style: `clip-path:${clip}` })),
      h('div', { class: 'pk7-ft' },
        h('div', { class: 'pk7-fh' }, h('span', null, s.label), h('b', null, int(s.value))),
        h('div', { class: 'pk7-ff' }, h('span', null, foot), stop ? stateChip(f.fell ? 'bad' : null, f.fell ? 'Fell the most' : 'Biggest drop') : null)));
  }));
  const notes = [];
  if (f.conv != null) notes.push(`Conversion ${pct(f.conv)}` + (f.pconv != null ? ` against ${pct(f.pconv)} ${onWord(before)}.` : '.'));
  if (f.over) notes.push('Google Analytics counts each step on its own, so a later step can top the one before.');
  return h('div', null, list, notes.length ? h('p', { class: 'l7-wn' }, notes.join(' ')) : null);
}

function hoursBlock(hours) {
  const sales = Array.from({ length: 24 }, (_, i) => { const r = (hours || []).find(x => +x.hour === i); return r ? num(r.web_sales ?? r.sales) || 0 : 0; });
  if (!sales.some(v => v > 0)) return none('No sales by the hour for this day yet.');
  const max = Math.max(...sales), top = sales.indexOf(max), scale = niceTop(max);
  const grid = [1, 2 / 3, 1 / 3].map(k => h('span', { class: 'pk7-gl', style: `bottom:${k * 100}%`, 'aria-hidden': 'true' }, h('em', null, money(scale * k))));
  const bars = h('div', { class: 'pk7-hrs', role: 'img', 'aria-label': `Sales by hour. Best hour ${hourWord(top)} at ${money(max)}.` },
    ...grid, ...sales.map((v, i) => h('i', { class: v === max ? 'hot' : '', style: `height:${v > 0 ? Math.max(3, (v / scale) * 100) : 0}%`, title: `${hourWord(i)}: ${money(v)}` })));
  const sold = sales.map((v, i) => [v, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, i]) => `${money(v)} at ${hourWord(i)}`);
  return h('div', null, bars, h('div', { class: 'pk7-hx l7-wn', 'aria-hidden': 'true' }, ...[[0, '12am'], [12, 'noon'], [23, '11pm']].map(([i, t]) => h('span', { style: `left:${((i + 0.5) / 24) * 100}%` }, t))), h('p', { class: 'l7-wn' }, 'Biggest hours: ' + sold.join(', ') + '.'));
}

function worthBlock(lc) {
  if (!lc || num(lc.ltv) == null || num(lc.cac) == null) return none('Not enough order history to say yet.');
  const r = num(lc.ratio) ?? num(lc.ltv) / num(lc.cac);
  const tone = r >= 3 ? 'good' : r < 1.5 ? 'bad' : null;
  return h('div', null,
    payBar(num(lc.ltv), num(lc.cac), lc.horizon || 90),
    h('div', { class: 'pk7-back' }, stateChip(tone, xx(r) + ' back'), h('span', { class: 'l7-wn' }, `A new customer brings back ${xx(r)} what they cost.` + (lc.customers ? ` From ${int(lc.customers)} customers.` : ''))));
}

/** One bar: what a new customer spends, with what they cost marked inside it, so payback is seen. */
export function payBar(ltv, cac, days = 90) {
  const top = Math.max(ltv, cac) || 1, w = v => Math.max(2, Math.min(100, (v / top) * 100)).toFixed(1) + '%';
  const over = ltv - cac;
  return h('div', { class: 'pk7-pay', role: 'img', 'aria-label': `Spent in their first ${days} days ${money(ltv)}, cost to win one ${money(cac)}` },
    h('div', { class: 'pk7-pt' }, h('i', { class: 'ltv', style: `width:${w(ltv)}` }), h('i', { class: 'cac' + (cac > ltv ? ' over' : ''), style: `width:${w(cac)}` })),
    h('ul', { class: 'pk7-pk' },
      h('li', null, h('i', { class: 'cac' }), h('span', null, 'Cost to win one'), h('b', null, money(cac))),
      h('li', null, h('i', { class: 'ltv' }), h('span', null, `Spent in their first ${days} days`), h('b', null, money(ltv))),
      h('li', { class: 'net' }, h('span', null, over >= 0 ? 'Left over' : 'Short by'), h('b', null, money(Math.abs(over))))));
}

const sentence = t => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1).toLowerCase();
function channelsBlock(t, ga) {
  const spend = [['Meta ads', num(t && t.meta_spend)], ['Google ads', num(t && t.google_spend)]].filter(x => x[1] != null && x[1] > 0).sort((a, b) => b[1] - a[1]);
  const ch = ((ga && ga.channels) || []).filter(c => c.sessions > 0).slice(0, 6);
  const kids = [];
  if (spend.length) {
    const sum = spend.reduce((a, x) => a + x[1], 0);
    kids.push(h('p', { class: 'pk7-sub' }, 'Ad spend, ' + money(sum)),
      h('div', { class: 'pk7-split', role: 'img', 'aria-label': spend.map(([k, v]) => `${k} ${money(v)}`).join(', ') },
        ...spend.map(([k, v], i) => h('i', { class: 'c' + i, style: `flex:${v} 1 0` }))),
      h('ul', { class: 'pk7-key' }, ...spend.map(([k, v], i) => h('li', null, h('i', { class: 'c' + i, 'aria-hidden': 'true' }), h('span', null, k), h('b', null, money(v)), h('em', null, Math.round((v / sum) * 100) + '%')))));
  }
  if (ch.length) {
    kids.push(h('p', { class: 'pk7-sub' }, 'Visits by channel, from Google Analytics'));
    const quick = c => /paid social/i.test(c.group) && num(t && t.meta_spend) > 0 && c.sessions >= 10 && (c.averageSessionDuration || 0) < 20;
    kids.push(rankBars({ best: false, label: 'Visits by channel', rows: ch.map(c => ({ label: sentence(c.group), value: c.sessions, valueText: int(c.sessions),
      sub: h('span', null, `${int(c.ecommercePurchases)} ${+c.ecommercePurchases === 1 ? 'order' : 'orders'}, ${Math.round(c.averageSessionDuration || 0)}s a visit`, quick(c) ? stateChip('bad', 'Short visits', { arrow: false }) : null) })) }));
    const social = ch.find(c => /paid social/i.test(c.group)), meta = num(t && t.meta_spend);
    if (social && meta > 0 && social.sessions >= 10 && (social.averageSessionDuration || 0) < 20) kids.push(h('p', { class: 'l7-wn' }, `Meta's ${money(meta)} brought ${int(social.sessions)} visits that stayed ${Math.round(social.averageSessionDuration)} seconds on average.`));
  }
  return kids.length ? h('div', null, ...kids) : none('No ad spend or visits read for these dates.');
}

/* ---------- open ---------- */
let OPEN = null;
/** brand: { id, name, slug, tz, goal_mer? }. win: yesterday | today | 7d. from: the element that opened it. */
export function openPeek(brand, win = 'yesterday', from = null) {
  if (!brand || !brand.id) return null;
  if (!WINS.some(w => w.id === win)) win = 'yesterday';
  if (from && from.focus) try { from.focus({ preventScroll: true }); } catch {}
  const body = h('div', { class: 'pk7 l7' });
  const s = sheet7({ title: brand.name || 'Brand', body, wide: true, expand: true, onClose: () => { if (OPEN === s) { OPEN = null; setAddr(null); } } });
  s.el.classList.add('pk7-sheet');
  /* the title row and the window pills stay in view while the sheet scrolls: the pills sit just under the title */
  requestAnimationFrame(() => { const hd = s.el.querySelector('.l7-sh-h'); if (hd) s.el.style.setProperty('--pk7-hh', hd.offsetHeight + 'px'); });
  OPEN = s;
  setAddr(brand.id, win);
  fill(body, brand, win);
  return s;
}

async function fill(body, brand, win) {
  const R = peekRange(win, brand.tz);
  const ticket = (body._t = (body._t || 0) + 1);
  const live = () => body.isConnected && body._t === ticket;
  const pills = seg({ items: WINS, value: win, label: 'Which days', onChange: id => { setAddr(brand.id, id); fill(body, brand, id); } });
  const answer = h('div', { class: 'pk7-lead' }, h('p', { class: 'l7-ans pk7-ans' }, 'Reading ' + (brand.name || 'this brand') + '...'));
  const merBox = h('div', null, wait()), funBox = h('div', null, wait()), hrBox = h('div', null, wait()), worthBox = h('div', null, wait()), chBox = h('div', null, wait());
  const slug = encodeURIComponent(brand.slug || brand.id);
  const links = h('div', { class: 'pk7-links' }, [['Store', 'store/index'], ['Funnel', 'store/funnel'], ['Customers', 'customers/index'], ['Ads', 'ads/index']].map(([t, p]) =>
    h('a', { class: 'l7-btn', href: `#/brand/${slug}/${p}?from=${R.from}&to=${R.to}` }, 'Open ' + t.toLowerCase())));
  body.replaceChildren(h('div', { class: 'pk7-top' }, pills), h('p', { class: 'l7-wn pk7-date' }, R.words), answer,
    sec('MER', 'Online store and every channel', merBox),
    sec('Where visits stopped', 'Against ' + R.before, funBox),
    R.days === 1 ? sec('Sales by hour', 'Online store', hrBox) : null,
    sec('Is a customer worth it?', 'All order history', worthBox),
    sec('Channels', null, chBox),
    links);

  const store = load(`/api/client?act=${enc(brand.id)}&from=${R.from}&to=${R.to}`, 'profit', { maxAge: win === 'today' ? 60e3 : 15 * 60e3 }).then(r => (r.data ? storeRead(r.data) : null)).catch(() => null);
  const ga = isSample() ? Promise.resolve(SAMPLE_GA) : load(`/api/google/website?act=${enc(brand.id)}&from=${R.from}&to=${R.to}&pfrom=${R.pfrom}&pto=${R.pto}`, 'ah', { maxAge: 30 * 60e3 }).then(r => (r.data && !r.data.error ? r.data : null)).catch(() => null);
  const [d, g] = await Promise.all([store, ga]);
  if (!live()) return;
  const t = d && d.totals ? d.totals : null;
  const goal = num(brand.goal_mer ?? (d && d.goals && d.goals.mer));
  const f = g ? funnelSteps(g.cur, g.prev) : null;
  merBox.replaceChildren(merBlock(t, goal));
  funBox.replaceChildren(funnelBlock(f, R.before));
  hrBox.replaceChildren(hoursBlock(d && d.hours));
  chBox.replaceChildren(channelsBlock(t, g));
  const last = f && f.steps.find(x => x.label === 'Orders');
  const orders = last ? last.value : num(t && t.orders), prevOrders = last ? last.before : null;
  const line = answerLine({ orders, sessions: f ? f.steps[0].value : null, prevOrders, web: num(t && t.sales), all: num(t && (t.all_sales ?? t.sales)), spend: num(t && t.spend),
    lead: orders != null, stop: stopLine(f, R.before) });
  answer.replaceChildren(
    orders != null ? h('div', { class: 'pk7-big' }, h('span', { class: 'l7-num' }, int(orders)), h('span', { class: 'pk7-bw' }, orders === 1 ? 'order' : 'orders')) : null,
    orders != null && prevOrders != null ? against(vsLine(orders, prevOrders, { fmt: int, word: onWord(R.before) })) : null,
    h('p', { class: 'l7-ans pk7-ans' }, line));

  const c = isSample() ? { data: { journey: { ltv_cac: SAMPLE_LC } } }
    : await load(`/api/customers?act=${enc(brand.id)}&months=12&days=90&from=${addDays(R.to, -89)}&to=${R.to}`, 'profit', { maxAge: 60 * 60e3 }).catch(() => ({}));
  if (!live()) return;
  const lc = c && c.data && c.data.journey ? c.data.journey.ltv_cac : null;
  worthBox.replaceChildren(worthBlock(lc));
}

/** The brand record for an act id from the session (id, name, slug, tz), with an optional goal. */
export function peekBrand(act, extra = {}) {
  const b = (session().brands || []).find(x => x.id === act) || null;
  return b ? { id: b.id, name: b.name, slug: b.slug, tz: b.tz, ...extra } : act ? { id: act, name: extra.name || 'Brand', ...extra } : null;
}
/** A small text button that opens the peek: "Store, visits and hours". */
export function peekButton(act, win, { label = 'Store, visits and hours', extra = {} } = {}) {
  const b = h('button', { type: 'button', class: 'l7-btn pk7-btn' }, label);
  b.addEventListener('click', e => { e.stopPropagation(); openPeek(peekBrand(act, extra), win, b); });
  return b;
}
/** A page calls this once it has drawn: a ?peek= in the address opens it again (a reload keeps the peek). */
export function restorePeek(brands) {
  const q = qs(), id = q.get('peek');
  if (!id || OPEN) return;
  const b = (brands || []).find(x => x && (x.id === id || x.act_id === id));
  if (b) openPeek({ ...peekBrand(b.id || b.act_id), name: b.name, goal_mer: b.goal_mer }, q.get('pw') || 'yesterday');
  else if (!brands) { const s = peekBrand(id); if (s) openPeek(s, q.get('pw') || 'yesterday'); }
}
