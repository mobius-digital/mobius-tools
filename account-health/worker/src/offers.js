/* Store > Offers and Store > Bought together (Hiro game plan step 6, 2026-12-10). Read only: two GET routes that ask
   Triple Whale's warehouse (the same SQL door as the Strategist's store_sql and Bonk's Amazon line) and this worker's
   own tw_orders for the last click before each order. Nothing here writes, and nothing is kept but caches.

     GET /api/store/offers?act&from&to
       Every order of the range, the period before and the trend's own 12 weeks (one row each), joined to its last
       click, counted by offerscore.js offersOf.
     GET /api/store/together?act&from&to&by=product|type
       Every order of the range and the period before, plus one row per product line (with its SKU, so an Amazon line
       can be matched to the store product: offerscore.js linkAmazon), grouped by offerscore.js.

   SQL SAFETY (review 2026-12-10): the SQL uses only what Locus's working reads already use against orders_table
   (worker.js amazonOrdersByDay: event_date BETWEEN, toString(event_date), uniq(order_id), gross_product_sales,
   discount_amount_for_product, lower(source_name), cancelled_at IS NULL, GROUP BY d) plus ARRAY JOIN products_info
   AS p with p.field (the Strategist's schema note, stratdata.js). Every value whose type is not certain is read as
   toString and judged here (gift card: '1' or 'true'). No lambdas, no tupleElement, no arrays built in SQL.
   LIVE CHECK, once after deploy (it has never run against Triple Whale): open Store > Offers and Bought together for
   one brand with Triple Whale; if a note says a read failed, the worker log line "store offers" holds the
   warehouse's words.

   Reads come in 14 day slices, four at a time. A slice of days that are all closed (3 or more days old) is cached for
   a day per brand; a count per day is read beside the rows, and a slice that came back with fewer orders than its
   count is named in the answer (truncated). A slice that fails is named too, and the rest still shows.

   Everyone may read their own brand (brandguard.js CLIENT_RULES). A brand with no Triple Whale shop, or a worker with
   no key, answers { have: false, reason } so the page says why instead of drawing a zero. The warehouse's own error
   words go to the log, never to the page. */

import { offersOf, togetherFrom, groupTogether, ordersWithItems, periodBefore, trendWindow, readSpan, addDays, daysBetween, isDay, orderKey, MAX_DAYS } from './offerscore.js';

const SLICE_DAYS = 14;
const CACHE_S = 30 * 60, SLICE_CACHE_S = 24 * 3600;
const CLOSED_AFTER = 3;
/* Triple Whale refuses reads that come too fast (live 2026-12-10: 5 of 14 slices failed at four at a time): two at a
   time, and a failed slice is tried twice more, 1s then 3s later, while the read is under RETRY_BUDGET_MS. */
const AT_ONCE = 2;
export const RETRY_WAITS = [1000, 3000];
const RETRY_BUDGET_MS = 60000;
const wait = ms => new Promise(r => setTimeout(r, ms));

/** The range asked for, made safe: real days, never past yesterday, a year at most. -> { from, to, cut } | { error } */
export function rangeOf(from, to, today) {
  if (!isDay(from) || !isDay(to)) return { error: 'from and to must be dates (YYYY-MM-DD).' };
  const last = addDays(today, -1);
  let a = from, b = to > last ? last : to, cut = false;
  if (b < a) a = b;
  if (daysBetween(a, b) + 1 > MAX_DAYS) { a = addDays(b, -MAX_DAYS + 1); cut = true; }
  return { from: a, to: b, cut };
}

/** The days to read as [from, to] spans: the range with its period before, and the trend window; one span when they
    touch, two when they do not. */
export function spansOf(from, to, trend) {
  const a = { from: periodBefore(from, to).from, to };
  if (!trend) return [a];
  if (trend.from <= addDays(a.to, 1) && trend.to >= addDays(a.from, -1)) return [{ from: a.from < trend.from ? a.from : trend.from, to: a.to > trend.to ? a.to : trend.to }];
  return [a, trend];
}
/** A span cut into slices of 14 days. */
export function slicesOf(spans, size = SLICE_DAYS) {
  const out = [];
  for (const s of spans) for (let f = s.from; f <= s.to; f = addDays(f, size)) { const t = addDays(f, size - 1); out.push({ from: f, to: t > s.to ? s.to : t }); }
  return out;
}

/* ---------- the SQL (one SELECT each; the dates come from the period, never from the address) ---------- */
const PAID = `event_date BETWEEN @startDate AND @endDate AND cancelled_at IS NULL AND gross_product_sales > 0`;
/** One row per order: the line Locus's Amazon read uses for sales (gross product sales minus product discounts). */
export const ORDERS_SQL = `SELECT toString(order_id) AS id, toString(event_date) AS d, toString(is_new_customer) AS n,
  gross_product_sales AS g, discount_amount_for_product AS x, toString(discount_code) AS c, lower(source_name) AS s
FROM orders_table WHERE ${PAID}`;
/** Orders per day, to tell a cut short answer from a quiet day. */
export const ORDERS_COUNT_SQL = `SELECT toString(event_date) AS d, uniq(order_id) AS n FROM orders_table WHERE ${PAID} GROUP BY d ORDER BY d`;
/** One row per product line; types not certain are read as text. */
export const LINES_SQL = `SELECT toString(order_id) AS id, toString(p.product_id) AS k, toString(p.product_name) AS n, toString(p.product_type) AS t,
  toString(p.product_name_price) AS pr, toString(p.is_gift_card) AS gc, toString(p.product_sku) AS sku
FROM orders_table ARRAY JOIN products_info AS p WHERE ${PAID}`;
export const LINES_COUNT_SQL = `SELECT toString(event_date) AS d, count() AS n FROM orders_table ARRAY JOIN products_info AS p WHERE ${PAID} GROUP BY d ORDER BY d`;
export const ALL_SQL = [ORDERS_SQL, ORDERS_COUNT_SQL, LINES_SQL, LINES_COUNT_SQL];

const NO_TW = { have: false, reason: 'no_tw', note: 'This brand has no Triple Whale shop connected, so its orders cannot be read here yet.' };
const NO_KEY = { have: false, reason: 'no_key', note: 'Triple Whale is not set up on this server yet.' };
const TW_FAIL = { have: false, reason: 'tw_error', note: 'Triple Whale did not answer the order read. Try again in a few minutes.' };

const cache = () => (typeof caches !== 'undefined' && caches.default ? caches.default : null);
async function cacheGet(key) {
  const c = cache(); if (!c) return null;
  const hit = await c.match(new Request('https://locus.cache/' + key)).catch(() => null);
  return hit ? hit.json().catch(() => null) : null;
}
async function cachePut(key, value, seconds) {
  const c = cache(); if (!c) return;
  await c.put(new Request('https://locus.cache/' + key), new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=' + seconds } })).catch(() => {});
}
const logFail = (what, act, e) => { try { console.log(`store offers ${what} ${act}: ${String(e).slice(0, 400)}`); } catch { /* logging never breaks a read */ } };

/** Reads one SQL over slices, two at a time, each failed slice tried again up to twice. Closed slices come from the
    cache when they can, so a reload reads only the slices that were missing.
    deps.sleep(ms) and deps.now() stand in for the clock in tests.
    -> { rows, failed: [{ from, to }], truncated: [{ from, to }] } */
export async function readSlices(deps, a, { sql, countSql, kind, slices, today }) {
  const closed = addDays(today, -CLOSED_AFTER);
  const sleep = deps.sleep || wait, now = deps.now || Date.now, start = now();
  const rows = [], failed = [], truncated = [];
  /* the count per day, one read per span; a failed count only skips the check */
  const counts = new Map();
  if (countSql && slices.length) {
    const from = slices.reduce((m, s) => (s.from < m ? s.from : m), slices[0].from), to = slices.reduce((m, s) => (s.to > m ? s.to : m), slices[0].to);
    const got = await deps.twSql(a.tw_shop, countSql, from, to).catch(e => ({ error: e }));
    if (got && Array.isArray(got.rows)) for (const r of got.rows) counts.set(String(r.d || '').slice(0, 10), +r.n || 0);
    else logFail(kind + ' count', a.act_id, got && got.error);
  }
  const readOne = async s => {
    for (let t = 0; ; t++) {
      const r = await deps.twSql(a.tw_shop, sql, s.from, s.to).catch(e => ({ error: e }));
      if (r && !r.error && Array.isArray(r.rows)) return r.rows;
      logFail(kind + (t ? ' retry ' + t : ''), a.act_id, (r && r.error) || 'no rows');
      if (t >= RETRY_WAITS.length || now() - start + RETRY_WAITS[t] > RETRY_BUDGET_MS) return null;
      await sleep(RETRY_WAITS[t]);
    }
  };
  for (let i = 0; i < slices.length; i += AT_ONCE) {
    await Promise.all(slices.slice(i, i + AT_ONCE).map(async s => {
      const key = `tw/${a.act_id}/${kind}/${s.from}/${s.to}/v3`;
      const isClosed = s.to <= closed;
      let got = isClosed ? await cacheGet(key) : null;
      if (!got) {
        got = await readOne(s);
        if (!got) { failed.push(s); return; }
        if (counts.size) {
          let want = 0;
          for (let d = s.from; d <= s.to; d = addDays(d, 1)) want += counts.get(d) || 0;
          const have = kind === 'orders' ? new Set(got.map(x => orderKey(x.id))).size : got.length;
          if (have < want) { truncated.push(s); logFail(kind + ' cut short', a.act_id, `${s.from}..${s.to} ${have} of ${want}`); }
          else if (isClosed) await cachePut(key, got, SLICE_CACHE_S);
        } else if (isClosed) await cachePut(key, got, SLICE_CACHE_S);
      }
      for (const x of got) rows.push(x);
    }));
  }
  const byDay = (p, q) => (p.from < q.from ? -1 : 1);
  return { rows, failed: failed.sort(byDay), truncated: truncated.sort(byDay) };
}

/** What a page says when part of a read is missing. */
export function partialOf(failed, truncated, periods = {}) {
  if (!failed.length && !truncated.length) return null;
  const list = xs => xs.map(s => (s.from === s.to ? s.from : s.from + ' to ' + s.to)).join(', ');
  /* which periods a missing or short slice touches: { now, before, trend }. A period that is not whole is never
     compared against (the page leaves its change pills blank). */
  const hit = {};
  for (const [k, w] of Object.entries(periods)) hit[k] = !!w && [...failed, ...truncated].some(s => s.from <= w.to && s.to >= w.from);
  return { failed, truncated, ...hit,
    note: [failed.length ? `Triple Whale did not answer for ${list(failed)}, so those days are missing here.` : '',
      truncated.length ? `Triple Whale sent fewer orders than it holds for ${list(truncated)}, so those days are short.` : ''].filter(Boolean).join(' ') + ' Try again in a few minutes.' };
}

/** The brand's row. deps: { db, hasKey, twSql(shop, sql, from, to), today(tz) } */
async function brandOf(deps, act) {
  return deps.db.prepare(`SELECT act_id, name, tw_shop, tz FROM brand_accounts WHERE act_id = ?1`).bind(act).first().catch(() => null);
}
async function ready(deps, act, from, to) {
  const a = await brandOf(deps, act);
  if (!a) return { out: { have: false, reason: 'no_brand', note: 'No brand with that id.' } };
  if (!a.tw_shop) return { out: NO_TW };
  if (!deps.hasKey) return { out: NO_KEY };
  const today = deps.today(a.tz);
  const r = rangeOf(from, to, today);
  if (r.error) return { out: { have: false, reason: 'bad_range', note: 'Pick a range at the top.' } };
  return { a, today, r };
}
async function cached(key, make) {
  const hit = await cacheGet(key);
  if (hit) return hit;
  const out = await make();
  if (out && out.have && !out.partial) await cachePut(key, out, CACHE_S);
  return out;
}

/** GET /api/store/offers */
export async function storeOffers(deps, act, from, to) {
  const { a, today, r, out } = await ready(deps, act, from, to);
  if (out) return out;
  const trend = trendWindow(addDays(today, -1));
  return cached(`offers/${act}/${r.from}/${r.to}/${trend.to}/v3`, async () => {
    const slices = slicesOf(spansOf(r.from, r.to, trend));
    const got = await readSlices(deps, a, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices, today });
    if (got.failed.length === slices.length) return TW_FAIL;
    const span = readSpan(r.from, r.to, trend);
    /* tw_orders dates may be UTC: one day of slack each side (the join is by order number) */
    const clicks = new Map();
    const { results } = await deps.db.prepare(`SELECT order_id, source FROM tw_orders WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3`)
      .bind(act, addDays(span.from, -1), addDays(span.to, 1)).all().catch(() => ({ results: [] }));
    for (const c of results || []) clicks.set(orderKey(c.order_id), c.source || 'organic');
    const ans = offersOf(got.rows, { from: r.from, to: r.to, trend, clicks, read: span });
    return { ...ans, partial: partialOf(got.failed, got.truncated, { now: r, before: periodBefore(r.from, r.to), trend }), cut: r.cut, asOf: new Date().toISOString() };
  });
}

/** GET /api/store/together */
export async function storeTogether(deps, act, from, to, by) {
  const { a, today, r, out } = await ready(deps, act, from, to);
  if (out) return out;
  const kind = by === 'type' ? 'type' : 'product';
  return cached(`together/${act}/${r.from}/${r.to}/${kind}/v4`, async () => {
    const slices = slicesOf(spansOf(r.from, r.to, null));
    /* one after the other, so Triple Whale never has more than two reads from here at once */
    const o = await readSlices(deps, a, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices, today });
    const l = await readSlices(deps, a, { sql: LINES_SQL, countSql: LINES_COUNT_SQL, kind: 'lines', slices, today });
    if (o.failed.length === slices.length || l.failed.length === slices.length) return TW_FAIL;
    const orders = ordersWithItems(o.rows, l.rows);
    const ans = togetherFrom(groupTogether(orders, { from: r.from, to: r.to, by: kind }), { from: r.from, to: r.to, by: kind });
    const dedupe = xs => [...new Map(xs.map(s => [s.from, s])).values()];
    return { ...ans, partial: partialOf(dedupe([...o.failed, ...l.failed]), dedupe([...o.truncated, ...l.truncated]), { now: r, before: periodBefore(r.from, r.to) }), cut: r.cut, asOf: new Date().toISOString() };
  });
}

/** The routes. -> a Response, or null when the path is not ours. */
export async function handleStoreOffers(request, url, path, json, { isAdmin, deps }) {
  if (path !== '/api/store/offers' && path !== '/api/store/together') return null;
  if (request.method !== 'GET') return json({ error: 'GET only' }, 405);
  if (!(await isAdmin())) return json({ error: 'unauthorized' }, 401);
  const q = k => url.searchParams.get(k) || '';
  const act = q('act');
  if (!act || act === 'all') return json({ error: 'Pick a brand (act).' }, 400);
  const d = deps();
  try {
    if (path === '/api/store/offers') return json(await storeOffers(d, act, q('from'), q('to')));
    return json(await storeTogether(d, act, q('from'), q('to'), q('by')));
  } catch (e) {
    logFail('failed', act, (e && e.stack) || e);
    return json({ have: false, reason: 'failed', note: 'Something went wrong reading the orders. Try again in a few minutes.' });
  }
}
