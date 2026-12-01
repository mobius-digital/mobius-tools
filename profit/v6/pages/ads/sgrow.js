/* Ads > Meta, Suggestions panel: what one row shows besides its words (UL-5, Cole's read in how-cole-decides.md).
     the ad's picture          the row's own ad, else the biggest ad in the set (buyer list `ads[].cover`, the tree's thumb)
     the ad set's scorecard    spend, ROAS or cost per sale against the row's one goal, sales, ads in the set, this ad's share
     cost per sale by day      14 days against the goal (one ad-days read per row, the row's ads summed, read when drawn)
     role                      opener or closer from first click against last click sales
     CTR, CPM, frequency       Meta's, for the row's ad (the set's own for a set row)
     the last change on it     from the change log the page already read
   Pure parts first (rowView, cpaDays, lastChangeOf: tested in tests/sgrow.mjs), the drawing after. Nothing here
   writes; the numbers are read, never worked out beyond a ratio of two read numbers. */

import { h, ic, swap, sparkline } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { relativeTime } from '../../fmt.js';
import { roleOf } from './model.js';
import { adDays } from '../../metrics.js';
import { windowFor } from '../../window.js';

const ok = v => v != null && v !== '' && Number.isFinite(+v);
const n = v => (ok(v) ? +v : null);
const div = (a, b) => (ok(a) && ok(b) && +b > 0 ? +a / +b : null);
const DAYS = 14, MAX_IDS = 25;

/* ---------- pure ---------- */
/** Walk the Meta tree (campaigns > ad sets > ads) into a lookup by id: { node, level, parent }. */
export function treeIndex(campaigns = []) {
  const m = new Map();
  for (const c of campaigns || []) {
    m.set(String(c.id), { node: c, level: 'campaign', parent: null });
    for (const s of c.children || []) {
      m.set(String(s.id), { node: s, level: 'adset', parent: c });
      for (const a of s.children || []) m.set(String(a.id), { node: a, level: 'ad', parent: s });
    }
  }
  return m;
}

/** The row's picture, scorecard, role, delivery numbers, ad ids for the day read, and its last change.
    call: a Call (calls.js) with raw (the buyer list row). src: { index (treeIndex), changes: [{ objectId, at, actor, summary }] } */
export function rowView(call, src = {}) {
  const raw = call.raw || {};
  const idx = src.index || new Map();
  const list = raw.ads && Array.isArray(raw.ads.ads) ? raw.ads.ads : [];
  const setId = String(raw.adset_id || (call.level === 'adset' ? call.objectId : '') || '');
  const adId = call.level === 'ad' ? String(raw.ad_id || call.objectId || '') : '';
  const setHit = setId ? idx.get(setId) : null;
  const setNode = setHit ? setHit.node : null;
  const kids = setNode && Array.isArray(setNode.children) ? setNode.children : [];
  /* the ad shown: the row's own ad; for a set, the ad the list marks as focus, else the biggest spender */
  const listAd = (adId && list.find(a => String(a.ad_id) === adId)) || list.find(a => a.focus) || null;
  const treeAd = (adId && idx.get(adId) && idx.get(adId).node) || null;
  const biggest = kids.slice().sort((a, b) => (n(b.spend) || 0) - (n(a.spend) || 0))[0] || null;
  const pick = adId ? (treeAd || listAd) : (listAd ? (idx.get(String(listAd.ad_id)) || {}).node || null : biggest);
  const pickList = listAd || (pick ? list.find(a => String(a.ad_id) === String(pick.id)) : null) || list.slice().sort((a, b) => (n(b.spend) || 0) - (n(a.spend) || 0))[0] || null;
  const thumb = (pick && pick.thumb) || (pickList && pickList.cover) || null;
  const ad = pick || pickList ? { id: String((pick && pick.id) || pickList.ad_id), name: (pick && pick.name) || (pickList && pickList.name) || '', thumb,
    mediaType: (pick && pick.mediaType) || (pickList && pickList.video ? 'video' : pickList ? 'image' : null) } : null;

  /* the set's scorecard: the tree's set row (the page's own numbers); the list's sum only when the tree has no set */
  const sumList = k => (list.length ? list.reduce((t, a) => t + (n(a[k]) || 0), 0) : null);
  const set = setNode ? { name: setNode.name, spend: n(setNode.spend), revenue: n(setNode.revenue), sales: n(setNode.purchases), roas: n(setNode.roas) ?? div(setNode.revenue, setNode.spend), cpa: n(setNode.cpa) ?? div(setNode.spend, setNode.purchases), ads: kids.length || (raw.ads && raw.ads.n) || null }
    : list.length ? { name: raw.adset || raw.set || null, spend: sumList('spend'), revenue: sumList('revenue'), sales: sumList('sales'), roas: div(sumList('revenue'), sumList('spend')), cpa: div(sumList('spend'), sumList('sales')), ads: (raw.ads && raw.ads.n) || list.length, listed: list.length, days: (raw.ads && raw.ads.days) || 7, partial: true }
    : null;
  if (set) {
    const own = call.level === 'ad' ? n((treeAd && treeAd.spend) ?? (listAd && listAd.spend) ?? raw.spend) : null;
    set.share = own != null && set.spend > 0 ? own / set.spend : null;
  }

  /* the row's own numbers for delivery and role: the ad's, or the set's */
  const me = call.level === 'ad' ? (treeAd || {}) : (setNode || {});
  const meList = call.level === 'ad' ? (listAd || {}) : {};
  const delivery = { ctr: n(me.ctr) ?? n(meList.ctr), cpm: n(me.cpm) ?? n(meList.cpm), freq: n(me.frequency) ?? n(meList.freq) };
  const lc = n(me.purchases) ?? n(meList.sales) ?? n(raw.results);
  const fc = n(meList.fc_sales) ?? n(raw.fc_results);
  /* first click against last click: sales counts when the list has both, else the tree's first and last click revenue */
  const role = (ok(fc) && ok(lc) ? roleOf(fc, lc) : null) || roleOf(me.firstClickRevenue, me.lastClickRevenue) || (meList.role ? String(meList.role) : null);

  /* the ads summed for the day read: the row's ad, or the set's ads (biggest first, at most 25) */
  const campHit = call.level === 'campaign' ? idx.get(String(raw.campaign_id || call.objectId || '')) : null;
  const campAds = campHit ? (campHit.node.children || []).flatMap(s => s.children || []) : [];
  const bySpend = arr => arr.slice().sort((a, b) => (n(b.spend) || 0) - (n(a.spend) || 0)).map(a => String(a.id));
  const every = call.level === 'ad' ? (adId ? [adId] : []) : call.level === 'campaign' ? bySpend(campAds) : kids.length ? bySpend(kids) : list.map(a => String(a.ad_id));
  const ids = every.slice(0, MAX_IDS);
  const allIds = call.level === 'ad' ? ids.length : call.level === 'campaign' ? every.length : kids.length || (raw.ads && raw.ads.n) || every.length;

  return { ad, set: call.level === 'ad' || call.level === 'adset' ? set : null, role, fc, lc, delivery, ids, idsPartial: allIds > ids.length ? allIds : null,
    lastChange: lastChangeOf(src.changes, [call.objectId, adId, call.level === 'adset' ? setId : null]) };
}

/** The newest change on any of these object ids (the change log rows the page read), or null. */
export function lastChangeOf(rows = [], ids = []) {
  const want = new Set(ids.filter(Boolean).map(String));
  let best = null;
  for (const r of rows || []) {
    if (!r || !want.has(String(r.objectId || ''))) continue;
    if (!best || Date.parse(r.at) > Date.parse(best.at)) best = r;
  }
  return best ? { at: best.at, actor: best.actor || null, summary: best.summary || best.objectName || '' } : null;
}

/** Cost per sale by day from summed ad days: [{ date, cpa }] (null on a day with spend and no sale, or no spend). */
export function cpaDays(days = []) {
  return (days || []).map(d => ({ date: d.date, spend: n(d.spend), sales: n(d.purchases), cpa: div(d.spend, d.purchases), pending: !!d.pending }));
}

/* ---------- drawing ---------- */
const money = (v, cur) => (v == null ? 'No data' : numText(v, 'money', { cur }));
const ratio = v => (v == null ? 'No data' : numText(v, 'ratio'));
const pct = v => (v == null ? 'No data' : numText(v, 'pct'));
const nameOf = v => { const s = String(v || ''); return s.includes('@') ? s.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, m => m.toUpperCase()) : s; };

/** The picture: a tap opens the ad (onOpen); no media is a plain box, never a made up image. */
export function rowPicture(v, onOpen) {
  const ad = v.ad;
  const box = () => h('span', { class: 'sg-ph' }, ic(ad && ad.mediaType === 'video' ? 'video' : 'image'));
  const inner = ad && ad.thumb ? h('img', { src: ad.thumb, alt: 'The ad: ' + (ad.name || ''), loading: 'lazy', width: 64, height: 80 }) : box();
  /* a picture that does not load (an expired link) becomes the plain box, never a broken image */
  if (ad && ad.thumb) inner.addEventListener('error', () => { const p = inner.parentNode; inner.replaceWith(box()); if (p) { p.classList.add('none'); const pl = p.querySelector('.sg-play'); if (pl) pl.remove(); } }, { once: true });
  if (!ad || !onOpen) return h('span', { class: 'sg-pic' + (ad && ad.thumb ? '' : ' none') }, inner, ad && ad.mediaType === 'video' && ad.thumb ? h('span', { class: 'sg-play', 'aria-hidden': 'true' }, ic('play')) : null);
  const b = h('button', { type: 'button', class: 'sg-pic' + (ad.thumb ? '' : ' none'), 'aria-label': 'Open the ad ' + (ad.name || '') }, inner,
    ad.mediaType === 'video' && ad.thumb ? h('span', { class: 'sg-play', 'aria-hidden': 'true' }, ic('play')) : null);
  b.addEventListener('click', () => onOpen(ad.id));
  return b;
}

/** The ad set's scorecard against the row's one goal (ad set first: the set is read before the ad). */
export function setCardEl(v, call, cur, range) {
  const s = v.set;
  if (!s) return null;
  const g = call.goal && call.goal.value > 0 ? call.goal : null;
  const roasRow = !g || call.goal.measure === 'roas' || call.goal.measure === 'store_mer';
  const val = roasRow ? s.roas : s.cpa;
  const good = g && val != null ? (roasRow ? val >= g.value : val <= g.value) : null;
  const level = call.level === 'adset' ? 'This ad set' : 'Its ad set';
  /* the set is not in the page's read: the buyer list's top ads only, over its own 7 days, said as such, never the set's total */
  const when = s.partial ? `top ${s.listed} of ${s.ads} ads, last ${s.days || 7} days` : range;
  return h('div', { class: 'sg-set' + (s.partial ? ' partial' : '') },
    h('span', { class: 'sg-set-h' }, level, s.name && call.level !== 'adset' ? h('b', null, s.name) : null, when ? h('small', null, when) : null),
    h('span', null, 'Spend ', h('b', null, money(s.spend, cur))),
    h('span', { class: good == null ? '' : good ? 'good' : 'bad' }, roasRow ? 'ROAS ' : 'Cost per sale ', h('b', null, roasRow ? ratio(val) : money(val, cur))),
    h('span', null, 'Sales ', h('b', null, s.sales == null ? 'No data' : numText(s.sales, 'count'))),
    s.ads && !s.partial ? h('span', null, h('b', null, String(s.ads)), s.ads === 1 ? ' ad' : ' ads') : null,
    s.share != null && !s.partial ? h('span', null, 'This ad ', h('b', null, pct(s.share)), ' of its spend') : null);
}

/** CTR, CPM, frequency, role: one line. */
export function deliveryEl(v, cur) {
  const d = v.delivery;
  const parts = [
    d.ctr != null ? h('span', null, 'CTR ', h('b', null, pct(d.ctr))) : null,
    d.cpm != null ? h('span', null, 'CPM ', h('b', null, numText(d.cpm, 'money_precise', { cur }))) : null,
    d.freq != null ? h('span', null, 'Frequency ', h('b', null, d.freq.toFixed(2))) : null,
    v.role ? h('span', { title: v.fc != null && v.lc != null ? `First click ${v.fc}, last click ${v.lc}` : 'First click against last click' }, 'Role ', h('b', null, v.role === 'Both' ? 'Opener and closer' : v.role)) : null,
  ].filter(Boolean);
  return parts.length ? h('div', { class: 'sg-f sg-dl' }, parts) : null;
}

/** The last change on the row's object, or a plain "no change". */
export function lastChangeEl(v, range = 'the last ' + DAYS + ' days') {
  const c = v.lastChange;
  return h('p', { class: 'sg-last' }, ic('undo'), c ? h('span', null, 'Last change: ', h('b', null, c.summary || 'Changed'), c.actor ? ', by ' + nameOf(c.actor) : '', ', ' + relativeTime(c.at))
    : h('span', null, 'No change on it in ' + range));
}

/* one read at a time per three rows: the day reads go top to bottom, never all at once */
let RUNNING = 0;
const QUEUE = [];
const pump = () => { while (RUNNING < 3 && QUEUE.length) { const job = QUEUE.shift(); RUNNING++; job().finally(() => { RUNNING--; pump(); }); } };
const queued = fn => new Promise((res, rej) => { QUEUE.push(() => fn().then(res, rej)); pump(); });

/** Cost per sale by day, 14 days, against the goal cost: a box that fills when its read answers. */
/** The cost per sale the row's one goal stands for: a cost goal as it is; a ROAS goal at the days' own order value
    (AOV / goal ROAS), so the line is judged the way the row was. */
export function sparkGoal(goal, days = []) {
  if (!goal || !(goal.value > 0)) return null;
  if (goal.measure === 'cpa' || goal.measure === 'ncpa' || goal.measure === 'cpl') return goal.value;
  const rev = (days || []).reduce((t, d) => t + (+d.revenue || 0), 0), n = (days || []).reduce((t, d) => t + (+d.purchases || 0), 0);
  return n > 0 && rev > 0 ? rev / n / goal.value : null;
}
export function cpaSparkEl(v, brand, goal, cur, model) {
  const box = h('div', { class: 'sg-spark' }, h('span', { class: 'sg-spark-l' }, 'Cost per sale by day, ' + DAYS + ' days'), h('span', { class: 'sg-spark-c muted' }, 'Reading'));
  if (!v.ids.length || !brand || brand === 'all') { box.lastChild.textContent = 'No ads to read'; return box; }
  const win = windowFor(brand, { preset: DAYS + 'd' });
  queued(() => adDays(brand, v.ids.join(','), win, { model })).then(days => {
    if (days.state !== 'ok') { swap(box.lastChild, 'Days did not load'); return; }
    const rows = cpaDays(days);
    const vals = rows.map(r => r.cpa);
    if (vals.filter(x => x != null).length < 2) { swap(box.lastChild, 'Too few days with a sale to draw'); return; }
    const last = rows.filter(r => r.cpa != null).slice(-1)[0];
    const goalCost = sparkGoal(goal, days);
    const over = goalCost > 0 && last ? last.cpa > goalCost : null;
    const label = `Cost per sale by day, ${win.dates}${goalCost > 0 ? ', goal ' + money(goalCost, cur) : ''}; last ${money(last.cpa, cur)}`;
    box.lastChild.replaceWith(h('span', { class: 'sg-spark-c' }, sparkline(vals, { goal: goalCost > 0 ? goalCost : undefined, tone: 'brand', width: 132, height: 30, label }),
      h('b', { class: over == null ? '' : over ? 'bad' : 'good' }, money(last.cpa, cur)),
      goalCost > 0 ? h('small', { class: 'muted' }, 'goal ' + money(goalCost, cur) + (goal && goal.measure === 'roas' ? ' (' + numText(goal.value, 'ratio') + ' ROAS)' : '')) : null,
      v.idsPartial ? h('small', { class: 'muted' }, 'top ' + v.ids.length + ' of ' + v.idsPartial + ' ads') : null));
  }, () => swap(box.lastChild, 'Days did not load'));
  return box;
}

export const SGROW_CSS = `
.sg-r.wpic{display:flex;align-items:flex-start;gap:12px}
.sg-r.wpic>.sg-pic{flex:none}
.sg-main{display:grid;gap:6px;min-width:0;flex:1}
.sg-pic{position:relative;display:block;width:64px;height:80px;border-radius:10px;overflow:hidden;background:var(--surface-2,transparent);box-shadow:inset 0 0 0 1px var(--line);padding:0;border:0;cursor:pointer}
span.sg-pic{cursor:default}
.sg-pic img{width:100%;height:100%;object-fit:cover;display:block}
.sg-pic.none{display:grid;place-items:center;color:var(--muted)}
.sg-pic .sg-ph svg{width:20px;height:20px}
.sg-play{position:absolute;inset:auto 4px 4px auto;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.6);color:#fff}
.sg-play svg{width:11px;height:11px}
.sg-pic:focus-visible{outline:2px solid var(--focus,var(--brand));outline-offset:2px}
.sg-nmb{border:0;background:none;padding:0;font:inherit;font-weight:600;font-size:14px;color:var(--ink);text-align:left;cursor:pointer;overflow-wrap:anywhere;min-width:0;text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px}
.sg-nmb:hover{text-decoration-color:currentColor}
.sg-set{display:flex;flex-wrap:wrap;gap:4px 12px;padding:8px 10px;border-radius:10px;background:var(--surface-2,transparent);box-shadow:inset 0 0 0 1px var(--line);font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}
.sg-set b{color:var(--ink);font-weight:600}.sg-set .good b{color:var(--good)}.sg-set .bad b{color:var(--bad)}
.sg-set-h{flex-basis:100%;display:flex;gap:6px;min-width:0;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em}
.sg-set-h small{margin-left:auto;flex:none;text-transform:none;letter-spacing:0;font-size:11.5px}
.sg-set-h b{text-transform:none;letter-spacing:0;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.sg-spark{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:12.5px;color:var(--muted)}
.sg-spark-l{flex-basis:100%}
.sg-spark-c{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-variant-numeric:tabular-nums}
.sg-spark-c small{white-space:nowrap}
.sg-spark-c b{color:var(--ink);font-weight:600}.sg-spark-c b.good{color:var(--good)}.sg-spark-c b.bad{color:var(--bad)}
.sg-spark .goal-l{stroke:var(--muted);stroke-dasharray:3 3;stroke-width:1}
.sg-last{margin:0;display:flex;align-items:flex-start;gap:6px;font-size:12.5px;color:var(--muted)}
.sg-last svg{width:13px;height:13px;flex:none;margin-top:2px}
.sg-last b{color:var(--ink);font-weight:500}
@media (max-width:767px){.sg-pic{width:52px;height:65px}}
`;
