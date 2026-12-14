/* Reading data. v6 is READ ONLY against the live workers.
     read()        the only network door: a GET to a worker with the stored session token. There is no method
                   option; passing method or body throws. Sample mode answers from fixtures and calls nothing.
                   Every real read goes through the session cache (kit/cache.js): a kept answer comes back at once
                   and is read again behind when older than maxAge; a changed answer fires one lx:fresh (the router
                   draws again). Errors are never kept.
     readRec()     the same, with { data, asOf, cached } (reads.js load()).
     prefetch()    read ahead, when the browser is idle, the reads the page on screen made, moved to other windows.
     cached()      paint from the last saved copy at once, refresh behind (IndexedDB 'lx6', memory fallback)
     fixture()     a sample file under pages/_sample/
     settingNow / saveSetting   this person's own settings, in this browser only (lx6_set|<email>)
     announce / onAnnounce      tell the other open tabs (BroadcastChannel 'lx6')
   Runs in node for tests: setReader(fn) swaps the door for a function, and nothing touches the DOM. */

import { workers, token, SAMPLE, LS6, previewLatched } from './config.js';
import { tryEngine } from './engine.js';
import { createCache, prefetchPlan, runIdle } from './kit/cache.js';

export { SAMPLE };
const hasWin = typeof window !== 'undefined';

export class ApiError extends Error {
  constructor(message, status, body = null) { super(message); this.status = status; this.body = body; }
}

/* ---------- sample routes ---------- */
/* path (no query) + worker -> fixture name. `pick` chooses by a query value; `byAct` trims an answer that
   lists many brands to the one asked for (as the worker does); `variants` names a brand's own file. */
export const ROUTE_FIXTURES = [
  { worker: 'ah', path: '/api/me', fixture: 'me' },
  { worker: 'ah', path: '/api/brands', fixture: 'brands' },
  { worker: 'ah', path: '/api/settings', fixture: 'settings' },
  { worker: 'profit', path: '/api/overview', fixture: 'overview', byAct: true },
  { worker: 'profit', path: '/api/client', fixture: 'client', byAct: true, variants: { brand_copper_kettle_pets: 'client-copper-kettle' } },
  { worker: 'profit', path: '/api/hub/store', fixture: 'hub-store', byAct: true },
  { worker: 'profit', path: '/api/hub/paid', fixture: q => 'hub-paid-' + (q.get('platform') || 'all'), byAct: true, known: ['hub-paid-all', 'hub-paid-meta', 'hub-paid-google', 'hub-paid-tiktok'] },
  { worker: 'profit', path: '/api/hub/creative', fixture: 'hub-creative', byAct: true },
  { worker: 'profit', path: '/api/hub/ad-days', fixture: 'ad-days', byAct: true },
  { worker: 'profit', path: '/api/hub/ad-days-each', fixture: 'ad-days-each', byAct: true },
  { worker: 'profit', path: '/api/hub/orders', fixture: 'hub-orders', byAct: true },
  { worker: 'profit', path: '/api/hub/sources', fixture: q => (q.get('source') ? 'hub-sources-list' : 'hub-sources'), byAct: true, known: ['hub-sources', 'hub-sources-list'] },
  { worker: 'profit', path: '/api/hub/orders-paths', fixture: 'hub-orders-paths', byAct: true },
  { worker: 'profit', path: '/api/hub/order-path', fixture: 'hub-order-path', byAct: true },
  { worker: 'profit', path: '/api/hub/live', fixture: 'hub-live', byAct: true },
  { worker: 'profit', path: '/api/season/war', fixture: 'season-war', byAct: true },
  { worker: 'profit', path: '/api/brand/rules', fixture: 'brand-rules', byAct: true },
  { worker: 'ah', path: '/api/buyer-list', fixture: 'buyer-list', byAct: true },
  { worker: 'ah', path: '/api/standing', fixture: 'standing', byAct: true },
  { worker: 'ah', path: '/api/activities', fixture: 'activities', byAct: true },
  { worker: 'ah', path: '/api/google/ads', fixture: 'google-ads', byAct: true },
  { worker: 'ah', path: '/api/google/ads-terms', fixture: 'google-ads-terms', byAct: true },
  { worker: 'ah', path: '/api/google/ads-ads', fixture: 'google-ads-ads', byAct: true },
  { worker: 'ah', path: '/api/google/ads-changes', fixture: 'google-ads-changes', byAct: true },
  { worker: 'ah', path: '/api/google/ads-tree', fixture: 'google-ads-tree', byAct: true },
  { worker: 'ah', path: '/api/google/ads-credit', fixture: 'google-ads-credit', byAct: true },
  { worker: 'ah', path: '/api/tiktok/report', fixture: 'tiktok-report', byAct: true },
  { worker: 'engine', path: '/v1/metrics/definitions', fixture: 'definitions' },
];

/** The fixture for a path: { name, act } or null when the path has none (sample mode then throws). */
export function fixtureFor(path, worker = 'profit') {
  const [p, qs] = String(path).split('?');
  const q = new URLSearchParams(qs || '');
  const r = ROUTE_FIXTURES.find(x => x.path === p.replace(/\/+$/, '') && x.worker === (worker === 'ah' ? 'ah' : worker === 'engine' ? 'engine' : 'profit'));
  if (!r) return null;
  let name = typeof r.fixture === 'function' ? r.fixture(q) : r.fixture;
  if (r.known && !r.known.includes(name)) return null;
  const act = q.get('act');
  if (r.variants && act && r.variants[act]) name = r.variants[act];
  return { name, act: r.byAct && act && act !== 'all' ? act : null, model: q.get('model') || null, from: q.get('from'), to: q.get('to') };
}

/** The platform's own model, as the server answers model=platform: revenue and purchases become the
    platform's count everywhere in the answer (rows, series, prev blocks). Fixtures keep both side by side. */
export function asModel(json, model) {
  if (model !== 'platform' || !json || typeof json !== 'object') return json;
  const walk = v => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const k of Object.keys(v)) o[k] = walk(v[k]);
    if ('platform_revenue' in v) o.revenue = v.platform_revenue;
    if ('platform_purchases' in v) o.purchases = v.platform_purchases;
    return o;
  };
  return walk(json);
}
/** A fixture answer as the worker would give it: one brand, under the model asked for. */
export const shapeSample = (json, f) => asModel(asWindow(trimToAct(json, f.act), f), f.model);
/** A fixture with `_windows` ({ 'from..to': { from, to, totals, rows } }) answers those windows from its own block,
    as the worker answers a second read for a compare window. Fixture only; the worker sends no such key. */
function asWindow(json, f) {
  if (!json || typeof json !== 'object' || !json._windows) return json;
  const { _windows, ...rest } = json;
  const w = f && f.from && f.to ? _windows[f.from + '..' + f.to] : null;
  return w ? { ...rest, ...w } : rest;
}

/** Trim an answer to one brand, the way the worker answers for one act. A single brand answer for another
    brand comes back as an empty answer for that brand (so the screen shows pending, never another brand's numbers). */
export function trimToAct(json, act) {
  if (!act || !json || typeof json !== 'object') return json;
  const own = r => r && (r.act_id === act || r.id === act);
  const out = { ...json };
  let touched = false;
  for (const k of ['accounts', 'brands', 'rows', 'quiet', 'ads']) {
    if (Array.isArray(out[k]) && out[k].length && out[k].some(r => r && 'act_id' in r)) { out[k] = out[k].filter(own); touched = true; }
  }
  if (out.standing && Array.isArray(out.standing.brands)) { out.standing = { ...out.standing, brands: out.standing.brands.filter(own) }; touched = true; }
  if (out.account && out.account.act_id && out.account.act_id !== act) return { account: { act_id: act }, rows: [], totals: null, empty: true };
  if (!touched && out.act_id && out.act_id !== act) return { act_id: act, empty: true };
  if (out.act && out.act !== act && !touched) return { act, empty: true };
  return out;
}

/* ---------- the reader (swappable for tests) ---------- */
let READER = null, READER_SAMPLE = false;
/** Tests: setReader((path, { worker }) => json). { sample: true } makes the layer treat it as sample data. */
export function setReader(fn, { sample = false } = {}) { READER = fn; READER_SAMPLE = !!fn && sample; resetCache(); }
/** True when the numbers come from fixtures (sample mode or a sample reader in a test). */
export const isSample = () => SAMPLE || READER_SAMPLE;

const BASE = typeof import.meta !== 'undefined' ? new URL('./', import.meta.url) : null;
const FIXTURE_MEM = new Map();
/** fixture('overview') reads pages/_sample/overview.json. Static files only, never an API. */
export async function fixture(name) {
  if (!FIXTURE_MEM.has(name)) {
    FIXTURE_MEM.set(name, (async () => {
      const url = new URL('pages/_sample/' + name + '.json', BASE);
      if (url.protocol === 'file:') {
        const fs = await import('node:fs/promises');
        return JSON.parse(await fs.readFile(url, 'utf8'));
      }
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('No sample file at pages/_sample/' + name + '.json');
      return res.json();
    })().catch(e => { FIXTURE_MEM.delete(name); throw e; }));
  }
  return structuredClone(await FIXTURE_MEM.get(name));
}


/* ---------- the sample world follows the window ----------
   The fixtures hold one week (Nov 21 to 27). A read for any other window is answered from that week so the numbers
   agree with each other: the window's days take the fixture days in turn (re-dated), today takes the live hourly
   read (store sales today = the sum of the hours), and every total is the sum of those days, scaled from the week by
   the same factor (ratios are left alone: both parts scale together). A fixture's own `_windows` block wins. Sample
   only; the worker never sees this. */
const SCALE_FIXTURES = /^(client(?:-[a-z-]+)?|overview|hub-store|hub-paid-(all|meta|google)|hub-sources|google-ads|hub-creative)$/;
const RATIO_KEYS = /^(mer|amer|aov|new_aov|cac|roas|cpa|ctr|cpm|cpc|frequency|hook|hold|conversion|cvr|rate|share|pct|margin|ncpa|cpl|target_cpa|target_roas|budget|age|hour|span|days|daily_budget|min_spend|cap)$|_(rate|pct|share|roas|cpa|ctr|mer)$/;
const SKIP_KEYS = new Set(['goals', 'goal', 'goals_list', 'goals_saved', 'plan', 'hours', 'account', 'tags', '_windows', 'window', 'prev_window', 'mtd']);
const dayList = (from, to) => { const out = []; for (let d = from; d && d <= to && out.length < 400; d = nextDayISO(d)) out.push(d); return out; };
function nextDayISO(d) { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); }
function backDays(d, n) { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); }
/** The local date in a time zone at `now` (no window.js import: window.js reads settings from this file). */
export function sampleToday(tz = 'America/Chicago', now = Date.now()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now));
  const g = t => p.find(x => x.type === t).value;
  return g('year') + '-' + g('month') + '-' + g('day');
}
/** The plan for a window: per day which fixture day it takes and by how much, and the factor for totals.
    week: [{ date, sales }] (the client fixture's rows), liveSales: today's hourly sum, today: the sample's today. */
export function samplePlan({ from, to, week, liveSales, today }) {
  if (!from || !to || !Array.isArray(week) || !week.length) return null;
  const f0 = week[0].date, f1 = week[week.length - 1].date;
  if (from === f0 && to === f1) return null;
  const dates = dayList(from, to);
  if (!dates.length) return null;
  const weekSales = week.reduce((t, r) => t + (+r.sales || 0), 0);
  const days = dates.map((date, i) => {
    /* a date inside the fixture week keeps its own day; any other date takes the week's day with the same weekday
       (a pure function of the date, so a window's total is the sum of its days: the ad's days agree with its row) */
    const own = week.findIndex(r => r.date === date);
    const wd = d => new Date(d + 'T12:00:00Z').getUTCDay();
    const same = own >= 0 ? -1 : week.findIndex(r => wd(r.date) === wd(date));
    const pick = own >= 0 ? own : same >= 0 ? same : i % week.length;
    const base = +week[pick].sales || 0;
    /* a date outside the fixture week also moves by a small fixed amount of its own (a pure function of the date), so
       the previous period is not the same days again and a compare line reads as its own line */
    const wob = own >= 0 ? 1 : 0.8 + 0.04 * ((Math.round(Date.parse(date + 'T12:00:00Z') / 864e5) * 7) % 11);
    const k = date === today && liveSales != null && base > 0 ? liveSales / base : wob;
    return { date, pick, k, sales: base * k };
  });
  const sales = days.reduce((t, d) => t + d.sales, 0);
  const n = dates.length;
  return { from, to, days, total: weekSales > 0 ? sales / weekSales : 1, pf: backDays(from, n), pt: backDays(from, 1), f0, f1, n };
}
const round = (v, like) => (Number.isInteger(like) ? Math.round(v) : Math.round(v * 100) / 100);
function scaleObj(v, k, key) {
  if (Array.isArray(v)) return v.map(x => scaleObj(x, k, key));
  if (v && typeof v === 'object') { const o = {}; for (const [kk, x] of Object.entries(v)) o[kk] = SKIP_KEYS.has(kk) ? x : scaleObj(x, k, kk); return o; }
  if (typeof v === 'number' && isFinite(v) && !RATIO_KEYS.test(String(key || ''))) return round(v * k, v);
  return v;
}
/** One fixture answer moved to the plan's window. */
export function applySamplePlan(json, plan, name) {
  if (!plan || !json || typeof json !== 'object' || !SCALE_FIXTURES.test(name)) return json;
  const prevDates = dayList(plan.pf, plan.pt);
  const reDate = (arr, dates) => {
    const src = arr.filter(r => r && r.date);
    if (!src.length) return arr;
    const at = d => src.find(r => r.date === d);
    return dates.map((date, i) => {
      const p = plan.days[i] || { pick: i % src.length, k: 1 };
      const row = at(date) || src[Math.min(p.pick, src.length - 1)];
      return { ...scaleObj(row, p.k), date };
    });
  };
  const walk = (v, key) => {
    if (Array.isArray(v)) {
      if (v.length && v.every(r => r && typeof r === 'object' && typeof r.date === 'string')) {
        const prev = /prev/.test(String(key || ''));
        return prev ? reDate(v, prevDates).map(r => scaleObj(r, 1)) : reDate(v, plan.days.map(d => d.date));
      }
      return v.map(x => walk(x, key));
    }
    if (v && typeof v === 'object') {
      const o = {};
      for (const [kk, x] of Object.entries(v)) {
        if (SKIP_KEYS.has(kk)) { o[kk] = x; continue; }
        if (x && typeof x === 'object') o[kk] = walk(x, kk);
        else if (typeof x === 'number' && isFinite(x) && !RATIO_KEYS.test(kk)) o[kk] = round(x * plan.total, x);
        else o[kk] = x;
      }
      return o;
    }
    return v;
  };
  const out = walk(json, '');
  /* the window it answers for */
  if (out.from) out.from = plan.from;
  if (out.to) out.to = plan.to;
  if (json.window && typeof json.window === 'object') out.window = { ...json.window, from: plan.from, to: plan.to, pf: plan.pf, pt: plan.pt, span: plan.n };
  /* NUMBERS AUDIT NUM-10 (2026-12-01): the Google tile is the Google read's days (google-ads, re-dated day by day) and
     Google ROAS is the pass-through read's cur. Scaled by the week factor, cur drifted from its own days (Nov 24 to 30:
     sales $17,944 over the tile's $5,350 is 3.35x, the ROAS tile read 3.21x). The Google pass-through's cur is the sum
     of its re-dated series, the same days the Google read has, and its ratios follow. */
  if (name === 'hub-paid-google' && Array.isArray(out.brands)) {
    for (const b of out.brands) {
      if (!b || !b.cur || !Array.isArray(b.series) || !b.series.length) continue;
      for (const k of ['spend', 'revenue', 'purchases', 'impressions', 'clicks']) if (b.series.some(r => typeof r[k] === 'number')) b.cur[k] = Math.round(b.series.reduce((t, r) => t + (+r[k] || 0), 0) * 100) / 100;
      if (b.cur.spend > 0) b.cur.roas = Math.round((b.cur.revenue / b.cur.spend) * 10000) / 10000;
      if (b.cur.purchases > 0) b.cur.cpa = Math.round((b.cur.spend / b.cur.purchases) * 100) / 100;
    }
  }
  /* totals that rows carry are the sum of the rows, so a total always adds up to its days */
  if (out.totals && Array.isArray(out.rows) && out.rows.length) {
    for (const k of Object.keys(out.totals)) if (out.rows.some(r => typeof r[k] === 'number')) out.totals[k] = Math.round(out.rows.reduce((t, r) => t + (+r[k] || 0), 0) * 100) / 100;
    const t = out.totals;
    if (t.spend > 0) { t.mer = Math.round((t.sales / t.spend) * 100) / 100; if (t.new_rev != null) t.amer = Math.round((t.new_rev / t.spend) * 100) / 100; }
    if (t.orders > 0) t.aov = Math.round((t.sales / t.orders) * 100) / 100;
    if (t.new_orders > 0) { t.cac = Math.round((t.spend / t.new_orders) * 100) / 100; if (t.new_rev != null) t.new_aov = Math.round((t.new_rev / t.new_orders) * 100) / 100; }
  }
  return out;
}

/* One ad's days in the sample world, made from that ad's own row in the Meta tree: each day is the row's week
   times that day's share of the fixture week's sales, the same plan the tree is moved by, so the ad's days add up to
   the ad's row for any window (the sheet's tiles, its chart and its attribution table agree). The last 90 days. */
const AD_DAY_KEYS = ['spend', 'impressions', 'reach', 'clicks', 'revenue', 'purchases', 'platform_revenue', 'platform_purchases', 'leads'];
const sampleAdGap = () => { try { return typeof location !== 'undefined' && new URLSearchParams(location.search).get('adgap') === '1'; } catch { return false; } };
async function sampleAdDays(path, f, now) {
  const q = new URLSearchParams(String(path).split('?')[1] || '');
  const id = q.get('ads') || q.get('ad');
  if (!id) return null;
  const [tree, client] = await Promise.all([fixture('hub-paid-meta'), fixture('client')]);
  /* one ad, or several (a campaign's or an ad set's drill-in asks for its ads comma separated; the worker sums them by day) */
  const ids = String(id).split(',').filter(Boolean);
  const found = [];
  const t0 = trimToAct(tree, f.act);
  for (const one of ids) {
    let hit = null;
    const find = v => { if (hit || !v || typeof v !== 'object') return; if (Array.isArray(v)) return v.forEach(find); if (String(v.id) === one && 'spend' in v) { hit = v; return; } Object.values(v).forEach(find); };
    find(t0);
    if (hit) found.push(hit);
  }
  if (!found.length) return null;
  const row = found.length === 1 ? found[0] : Object.fromEntries(AD_DAY_KEYS.filter(k => found.some(r => typeof r[k] === 'number')).map(k => [k, found.reduce((t, r) => t + (typeof r[k] === 'number' ? r[k] : 0), 0)]));
  if (found.length > 1) row.frequency = found[0].frequency;
  const week = client.rows || [];
  const weekSales = week.reduce((t, r) => t + (+r.sales || 0), 0);
  if (!week.length || !weekSales) return null;
  const today = sampleToday((client.account && client.account.tz) || 'America/Chicago', now);
  const war = await fixture('season-war').catch(() => null);
  const live = war && war.live && Array.isArray(war.live.hours) ? war.live.hours.reduce((t, h) => t + (+h.sales || 0), 0) : null;
  const plan = samplePlan({ from: backDays(today, 89), to: today, week, liveSales: live, today });
  if (!plan) return null;
  const days = plan.days.map(d => {
    const k = d.sales / weekSales, o = { date: d.date, attr_pending: false };
    for (const key of AD_DAY_KEYS) if (typeof row[key] === 'number') o[key] = round(row[key] * k, 0.5);
    if (o.impressions) { o.ctr = o.clicks / o.impressions; o.frequency = row.frequency; }
    return o;
  });
  /* ?sample=1&adgap=1: the ad was off for 3 days (no rows), to show the ad pop-out's On and Off stretches */
  const gap = sampleAdGap() ? [backDays(today, 5), backDays(today, 3)] : null;
  return asModel({ act_id: f.act || null, model: f.model || 'lastPlatformClick', ad: id, days: gap ? days.filter(d => d.date < gap[0] || d.date > gap[1]) : days }, f.model);
}

const wait = ms => new Promise(r => setTimeout(r, ms));
/** A sample answer for a path, moved to the window it asks for (see samplePlan). now: the sample clock (tests). */
export async function sampleAnswer(path, worker = 'profit', opts = {}) {
  const out = await sampleAnswerRaw(path, worker, opts);
  const f = fixtureFor(path, worker);
  return f && /^client/.test(f.name) ? sampleWeb(out) : out;
}
/* NUMBERS AUDIT NUM-1 (2026-12-01): the sample store reads like the real one after the online store split: every
   sales figure carries its online store figure (web_sales, web_orders, web_new_orders). The sample brands sell on
   their online store only, so the online store figure is the store figure and the numbers do not move; the tiles read
   "Online store only" as a real brand's do. The node tests read fixtures through their own reader (no split). */
export function sampleWeb(d) {
  if (!d || typeof d !== 'object') return d;
  const w = r => (r && typeof r === 'object' && typeof r.sales === 'number' ? { ...r, web_sales: r.sales,
    ...(typeof r.orders === 'number' ? { web_orders: r.orders } : {}), ...(typeof r.new_orders === 'number' ? { web_new_orders: r.new_orders } : {}) } : r);
  return { ...d, totals: w(d.totals), mtd: w(d.mtd), rows: Array.isArray(d.rows) ? d.rows.map(w) : d.rows, hours: Array.isArray(d.hours) ? d.hours.map(w) : d.hours };
}
async function sampleAnswerRaw(path, worker = 'profit', { now = Date.now() } = {}) {
  const f = fixtureFor(path, worker);
  if (!f) throw new ApiError('No sample fixture for ' + worker + ' ' + path, 0);
  if (f.name === 'ad-days') { const made = await sampleAdDays(path, f, now); if (made) return made; }
  const j = await fixture(f.name);
  const own = j && j._windows && f.from && f.to && j._windows[f.from + '..' + f.to];
  const out = shapeSample(j, f);
  if (own || !SCALE_FIXTURES.test(f.name) || !f.from || !f.to) return out;
  const [client, war] = await Promise.all([fixture('client'), fixture('season-war').catch(() => null)]);
  const live = war && war.live && Array.isArray(war.live.hours) ? war.live.hours.reduce((t, h) => t + (+h.sales || 0), 0) : null;
  const plan = samplePlan({ from: f.from, to: f.to, week: client.rows || [], liveSales: live, today: sampleToday((client.account && client.account.tz) || 'America/Chicago', now) });
  const moved = applySamplePlan(out, plan, f.name);
  /* the overview keeps each brand's numbers in accounts[].window, a key the scaler skips (elsewhere `window` is the
     dates only): scale it here so the all-brands total for today is today, not the fixture week */
  if (f.name === 'overview' && plan && moved && Array.isArray(moved.accounts)) moved.accounts = moved.accounts.map(a => (a && a.window ? { ...a, window: scaleObj(a.window, plan.total, 'window') } : a));
  /* one day of the store read: its hours, so the hourly chart and the day total agree. Today is the live read's hours;
     a closed day takes the live morning's shape mirrored through the evening, scaled to that day's sales and spend. */
  if (f.name === 'client' && plan && plan.n === 1 && moved && Array.isArray(moved.rows) && moved.rows[0] && war && war.live && Array.isArray(war.live.hours)) {
    const L = war.live.hours, day = moved.rows[0];
    const isToday = plan.days[0].date === sampleToday((client.account && client.account.tz) || 'America/Chicago', now);
    const shape = isToday ? L : Array.from({ length: 24 }, (_, h) => L[Math.min(L.length - 1, Math.min(h, 23 - h))] || L[L.length - 1]);
    const tot = k => shape.reduce((t, x) => t + (+x[k] || 0), 0);
    const fit = (k, want) => { const s = tot(k); return x => (s > 0 && want != null ? Math.round(((+x[k] || 0) * want / s) * 100) / 100 : +x[k] || 0); };
    const fs = fit('sales', day.sales), fp = fit('spend', day.spend);
    moved.hours = shape.map((x, h) => ({ hour: isToday ? x.hour : h, sales: fs(x), spend: fp(x), orders: x.orders || 0 }));
  }
  return moved;
}
async function sampleRead(path, worker) {
  await wait(150);
  return sampleAnswer(path, worker);
}

const which = worker => (worker === 'ah' ? 'ah' : worker === 'engine' ? 'engine' : 'profit');
const refuse = opts => { if (opts && typeof opts === 'object' && ('method' in opts || 'body' in opts)) throw new ApiError('v6 is read only', 0); };
/** One GET over the network (or the test reader, or the sample world). Never cached here. */
async function netRead(path, worker, signal) {
  if (READER) return READER(path, { worker });
  if (SAMPLE) return sampleRead(path, worker);
  const w = which(worker);
  const init = { signal, headers: { Authorization: 'Bearer ' + token() } };
  if (w !== 'engine') {
    const eng = await tryEngine(w, path, init);
    if (eng && eng.ok) return eng.json;
  }
  const res = await fetch(workers()[w] + path, init);
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && hasWin) window.dispatchEvent(new CustomEvent('lx:unauthorized'));
    throw new ApiError(j.error || 'HTTP ' + res.status, res.status, j);
  }
  return j;
}

/* ---------- the session cache (kit/cache.js) ---------- */
const CACHE = createCache({ storage: hasWin ? undefined : null });
const MAX_STALE = 6 * 3600e3;            // a kept answer older than this is not shown: the page waits for a new one
const cacheKey = (path, worker) => (isSample() ? 'sample' : USER) + '|' + which(worker) + '|' + path;
/* the reads asked for lately (cache hits included): what prefetch() moves to other windows */
const RECENT = [];
const remember = (path, worker) => { RECENT.push({ worker: which(worker), path, t: Date.now() }); if (RECENT.length > 400) RECENT.splice(0, RECENT.length - 400); };
/** The reads asked for since a time (ms). */
export const recentReads = (since = 0) => RECENT.filter(r => r.t >= since);
/* a newer answer than the one a page drew from: one lx:fresh per burst; the router draws again */
let freshTimer = null;
const freshAnswer = () => {
  if (!hasWin || freshTimer) return;
  freshTimer = setTimeout(() => { freshTimer = null; try { window.dispatchEvent(new CustomEvent('lx:fresh')); } catch {} }, 250);
};

/** The one network door. GET only. -> the answer. A real read is kept for the session (see readRec); a test
    reader or the sample world answers directly. opts: { worker, signal, maxAge, fresh } */
export async function read(path, opts = {}) {
  refuse(opts);
  if (isSample()) return netRead(path, (opts && opts.worker) || 'profit', opts && opts.signal);
  return (await readRec(path, opts)).data;
}

/** One GET that is never kept: no memory copy, no sessionStorage, no saved copy, not remembered for read ahead.
    For a path that carries a one time token (a client invite). opts: { worker, signal } */
export async function readNoStore(path, opts = {}) {
  refuse(opts);
  return netRead(path, (opts && opts.worker) || 'profit', opts && opts.signal);
}

/** read() with what the screen needs to say how old it is. -> { data, asOf, cached }
    maxAge: older than this, the kept answer still comes back at once and is read again behind (default 30s)
    fresh:  wait for a new answer (a retry, a forced refresh). Sample mode keeps answers in memory only. */
export async function readRec(path, opts = {}) {
  refuse(opts);
  const { worker = 'profit', signal, maxAge = 30e3, fresh = false } = opts || {};
  remember(path, worker);
  const sample = isSample();
  const rec = await CACHE.get(cacheKey(path, worker), async () => {
    const data = await netRead(path, worker, signal);
    if (!sample) putSaved('r|' + which(worker) + '|' + path, data).catch(() => {});
    return data;
  }, {
    maxAge, maxStale: MAX_STALE, wait: fresh, persist: !sample, onChange: freshAnswer,
    /* nothing kept this session: the IndexedDB copy from an earlier visit paints first */
    seed: sample ? null : async () => { const s = await getSaved('r|' + which(worker) + '|' + path); return s && s.asOf >= WRITE_MARK ? s : null; },
  });
  return { data: rec.data, asOf: rec.asOf, cached: rec.cached };
}

/** Read ahead (Cole 11-30): the reads the page on screen made since `since`, moved to other windows (kit/cache.js
    prefetchPlan), two at a time when the browser is idle, GET only, never in sample mode. Skips what is already
    kept and fresh. signal: abort (the brand changed). -> Promise<{ planned, done, failed, skipped }> */
export async function prefetch({ brandId, cur, targets, since = 0, signal = null, concurrency = 2, maxAgeFor = () => 5 * 60e3 } = {}) {
  if (isSample()) return { planned: 0, done: 0, failed: 0, skipped: 0 };
  const plan = prefetchPlan({ recent: recentReads(since), brandId, cur, targets });
  const jobs = plan.map(p => async sig => {
    const key = cacheKey(p.path, p.worker);
    if (CACHE.fresh(key, maxAgeFor(p.target))) return 'skip';
    await CACHE.fetchInto(key, async () => {
      const data = await netRead(p.path, p.worker, sig);
      putSaved('r|' + p.worker + '|' + p.path, data).catch(() => {});
      return data;
    });
  });
  const stats = await runIdle(jobs, { concurrency, signal });
  return { planned: plan.length, ...stats };
}
/** Reads on the way right now (prefetch waits for the page's own reads to finish). */
export const readsInFlight = () => CACHE.inflightCount();

/* ---------- ad media (kit/admedia.js plays a video ad in place) ----------
   Both are GETs to account-health with the session token, read only when Play is pressed, the same reads the
   current app makes:
     adVideo(id)     GET /api/ad-video?ad=<id>     -> { src, preview, reason } (src: Meta's signed mp4, short lived,
                     so it is always read fresh, never from a saved copy)
     adOriginal(id)  GET /api/ad-original?ad=<id>  -> an object URL for the ad's full size still (the answer is an
                     image, and an <img> cannot send the token, so it is read here and handed over as a blob)
   Sample mode has no media: both throw, and the card says the video could not load. A test reader answers both
   (the image one with { worker, as: 'image' }). */
const MEDIA = new Map();
export async function adVideo(adId) {
  const id = String(adId || '');
  if (!id) throw new ApiError('ad is required', 0);
  return read('/api/ad-video?ad=' + encodeURIComponent(id), { worker: 'ah', fresh: true, maxAge: 0 });
}
export async function adOriginal(adId) {
  const id = String(adId || '');
  if (!id) throw new ApiError('ad is required', 0);
  const path = '/api/ad-original?ad=' + encodeURIComponent(id);
  if (READER) return READER(path, { worker: 'ah', as: 'image' });
  if (SAMPLE) throw new ApiError('No sample image for ' + path, 0);
  if (MEDIA.has(path)) return MEDIA.get(path);
  const p = (async () => {
    const res = await fetch(workers().ah + path, { headers: { Authorization: 'Bearer ' + token() } });
    if (!res.ok) {
      if (res.status === 401 && hasWin) window.dispatchEvent(new CustomEvent('lx:unauthorized'));
      throw new ApiError('HTTP ' + res.status, res.status);
    }
    if (!/^image\//i.test(res.headers.get('content-type') || '')) throw new ApiError('Not an image', res.status);
    return URL.createObjectURL(await res.blob());
  })();
  p.catch(() => MEDIA.delete(path));
  MEDIA.set(path, p);
  return p;
}

/* mediaFile(url): a media file Meta signed (a video ad's mp4 from adVideo) as an object URL, so Best ads can save
   it under the ad's name. A plain GET with no token (the link carries its own signature); the caller opens the link
   in a tab when this throws (a link that refuses cross-site reads). The caller revokes the URL. */
export async function mediaFile(url) {
  if (SAMPLE) throw new ApiError('No sample media', 0);
  if (!/^https:\/\//i.test(String(url || ''))) throw new ApiError('Not a file link', 0);
  const res = await fetch(url);
  if (!res.ok) throw new ApiError('HTTP ' + res.status, res.status);
  return URL.createObjectURL(await res.blob());
}

/* ---------- the saved copy ---------- */
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise(resolve => {
    if (isSample() || typeof indexedDB === 'undefined') return resolve(null);
    setTimeout(() => resolve(null), 600);
    try {
      const req = indexedDB.open(LS6.db, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('pages');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbp;
}
const MEM = new Map();
function idb(mode, fn) {
  return db().then(d => d ? new Promise(resolve => {
    setTimeout(() => resolve(undefined), 600);
    try {
      const tx = d.transaction('pages', mode);
      const r = fn(tx.objectStore('pages'));
      tx.oncomplete = () => resolve(r ? r.result : undefined);
      tx.onerror = tx.onabort = () => resolve(undefined);
    } catch { resolve(undefined); }
  }) : undefined);
}

let USER = 'anon';
/** Saved copies and settings are stamped with the signed in person. */
export function setUser(email) { USER = (email || 'anon').toLowerCase(); }
const full = key => (isSample() ? 'sample' : USER) + '|' + key;

export async function getSaved(key) {
  const k = full(key);
  if (MEM.has(k)) return MEM.get(k);
  const v = await idb('readonly', s => s.get(k));
  if (v) MEM.set(k, v);
  return v || null;
}
export async function putSaved(key, data) {
  const rec = { data, asOf: Date.now() };
  /* a page whose See as client ended keeps nothing: its answers belong to no one (config.js previewLatched) */
  if (previewLatched()) return rec;
  MEM.set(full(key), rec);
  await idb('readwrite', s => s.put(rec, full(key)));
  return rec;
}
/** Drop every saved copy kept under one person (an ended See as client login), in memory and on the device. */
export async function purgeSaved(email) {
  const p = String(email || '').toLowerCase() + '|';
  if (p === '|') return;
  for (const k of [...MEM.keys()]) if (k.startsWith(p)) MEM.delete(k);
  await idb('readwrite', s => { const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; if (String(c.key).startsWith(p)) c.delete(); c.continue(); }; return null; });
}
/** Wipe every saved copy (sign out). */
export async function wipeSaved() { MEM.clear(); CACHE.clear(); await idb('readwrite', s => s.clear()); }
/* The write mark: when the memory copies were last forgotten (after every write, write.js). A saved IndexedDB copy
   from before it was read before the write and is never painted again; one saved after it is. Kept in this tab's
   sessionStorage so a reload in the same tab honors it. */
const MARK_KEY = 'lx6_write_mark';
let WRITE_MARK = (() => { try { return +sessionStorage.getItem(MARK_KEY) || 0; } catch { return 0; } })();
/** Forget the memory copies (tests, a hard refresh, and after every write). Saved copies older than now stop seeding. */
export function resetCache() {
  MEM.clear(); INFLIGHT.clear(); CACHE.clear(); RECENT.length = 0;
  WRITE_MARK = Date.now();
  try { sessionStorage.setItem(MARK_KEY, String(WRITE_MARK)); } catch {}
}

const INFLIGHT = new Map();
/** Stale while revalidate, the same contract as v5:
    const { data, asOf, fresh } = await cached(key, fetcher, onFresh, { maxAge })
    The saved copy comes back at once and is refreshed behind when older than maxAge; onFresh({ data, asOf })
    is called when the new answer differs. With no saved copy it waits for the fetcher. */
export async function cached(key, fetcher, onFresh, { maxAge = 20e3 } = {}) {
  const saved = await getSaved(key);
  const refresh = () => {
    const k = full(key);
    if (!INFLIGHT.has(k)) INFLIGHT.set(k, Promise.resolve().then(fetcher).then(data => putSaved(key, data)).finally(() => INFLIGHT.delete(k)));
    return INFLIGHT.get(k);
  };
  if (!saved) { const rec = await refresh(); return { data: rec.data, asOf: rec.asOf, fresh: true }; }
  if (Date.now() - saved.asOf > maxAge) {
    refresh().then(rec => { if (onFresh && JSON.stringify(rec.data) !== JSON.stringify(saved.data)) onFresh({ data: rec.data, asOf: rec.asOf, fresh: true }); },
      e => { if (onFresh && onFresh.error) onFresh.error(e); });
  }
  return { data: saved.data, asOf: saved.asOf, fresh: false };
}

/* ---------- other tabs ---------- */
let bc = null;
if (hasWin) { try { bc = new BroadcastChannel(LS6.channel); } catch {} }
const LOCAL_FNS = new Set();
export function announce(what) {
  const msg = { what, at: Date.now() };
  try { bc && bc.postMessage(msg); } catch {}
  LOCAL_FNS.forEach(fn => { try { fn(msg); } catch {} });
}
/** fn({ what, at }) for a change in this tab or another. Returns an unsubscribe. */
export function onAnnounce(fn) {
  LOCAL_FNS.add(fn);
  const h = e => fn(e.data);
  if (bc) bc.addEventListener('message', h);
  return () => { LOCAL_FNS.delete(fn); if (bc) bc.removeEventListener('message', h); };
}

/* ---------- settings: this person, this browser ---------- */
const MEMSTORE = new Map();
const store = {
  get: k => { try { if (typeof localStorage !== 'undefined') return localStorage.getItem(k); } catch {} return MEMSTORE.has(k) ? MEMSTORE.get(k) : null; },
  set: k => v => { try { if (typeof localStorage !== 'undefined') { localStorage.setItem(k, v); return; } } catch {} MEMSTORE.set(k, v); },
};
const localKey = () => LS6.set + '|' + (isSample() ? 'sample' : USER);
function localAll() { try { return JSON.parse(store.get(localKey()) || '{}') || {}; } catch { return {}; } }

/** The value now, or the fallback. */
export function settingNow(key, fallback) { const v = localAll()[key]; return v === undefined ? fallback : v; }
/** Saves in this browser only (v6 sends nothing to a worker), announces 'setting:<key>' and returns the value. */
export function saveSetting(key, value) {
  const all = localAll();
  if (value === undefined || value === null) delete all[key]; else all[key] = value;
  store.set(localKey())(JSON.stringify(all));
  announce('setting:' + key);
  return value;
}
