/* Store > Offers and Store > Bought together (Hiro game plan step 6, 2026-12-10). Read only: two GET routes that ask
   Triple Whale's warehouse (the same SQL door as the Strategist's store_sql and Bonk's Amazon line) and this worker's
   own tw_orders for the last click before each order. Nothing here writes, and nothing is kept but a short cache.

     GET /api/store/offers?act&from&to
       Every paying order of the range, the period before and the trend's own 12 weeks (one row each, read in 14 day
       slices so no answer is cut short), joined to its last click, counted by offerscore.js offersOf.
     GET /api/store/together?act&from&to&by=product|type
       Grouped in the warehouse: orders with 2 or more different products as their sorted combination (5 or more
       orders), every pair (3 or more), orders per product, and the totals for the range and the period before.

   Everyone may read their own brand (brandguard.js CLIENT_RULES). A brand with no Triple Whale shop, or a worker with
   no key, answers { have: false, reason } so the page says why instead of drawing a zero. */

import { offersOf, togetherFrom, periodBefore, trendWindow, addDays, daysBetween, isDay, orderKey, MAX_DAYS, MIN_COMBO, MIN_PAIR, GIFT_UNDER, NO_TYPE } from './offerscore.js';

const SLICE_DAYS = 14;
const CACHE_S = 30 * 60;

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
export const ORDERS_SQL = `SELECT toString(order_id) AS id, toString(event_date) AS d, toUInt8(is_new_customer) AS n,
  round(order_revenue, 2) AS r, round(gross_product_sales, 2) AS g, round(discount_amount_for_product, 2) AS x,
  toString(discount_code) AS c, lower(toString(source_name)) AS s
FROM orders_table
WHERE event_date BETWEEN @startDate AND @endDate AND order_revenue > 0 AND cancelled_at IS NULL`;

/* each product once per order: gift cards and items under $5 (free gifts, add-ons) left out; by type, the store's
   product type ('No type' when blank) */
const keyOf = by => (by === 'type' ? `if(tupleElement(p, 'product_type') = '', '${NO_TYPE}', toString(tupleElement(p, 'product_type')))` : `toString(tupleElement(p, 'product_id'))`);
const IDS = by => `arraySort(arrayDistinct(arrayMap(p -> ${keyOf(by)}, arrayFilter(p -> NOT tupleElement(p, 'is_gift_card') AND tupleElement(p, 'product_name_price') >= ${GIFT_UNDER}, products_info))))`;
const PAID = `order_revenue > 0 AND cancelled_at IS NULL`;
/** The four SELECTs for Bought together. from: the range's first day (the totals split the range from the period
    before on it); checked to be a date before it gets here. */
export function togetherSql(by, from) {
  if (!isDay(from)) throw new Error('bad date');
  const base = `SELECT ${IDS(by)} AS ids, order_revenue AS r, event_date AS d FROM orders_table WHERE event_date BETWEEN @startDate AND @endDate AND ${PAID}`;
  return {
    totals: `SELECT if(d >= toDate('${from}'), 'now', 'was') AS p, count() AS o, round(sum(r), 2) AS s, countIf(length(ids) >= 2) AS m, round(sumIf(r, length(ids) >= 2), 2) AS ms FROM (${base}) GROUP BY p`,
    combos: `SELECT arrayStringConcat(ids, '|') AS k, count() AS o, round(sum(r), 2) AS s FROM (${base}) WHERE length(ids) >= 2 GROUP BY k HAVING o >= ${MIN_COMBO} ORDER BY o DESC LIMIT 60`,
    pairs: `SELECT a, b, count() AS o FROM (SELECT ids FROM (${base}) WHERE length(ids) >= 2) ARRAY JOIN ids AS a ARRAY JOIN ids AS b WHERE a != b GROUP BY a, b HAVING o >= ${MIN_PAIR} ORDER BY o DESC LIMIT 3000`,
    items: by === 'type'
      ? `SELECT k AS id, k AS n, count() AS o, round(sum(r), 2) AS s FROM (${base}) ARRAY JOIN ids AS k GROUP BY k ORDER BY o DESC LIMIT 300`
      : `SELECT toString(tupleElement(p, 'product_id')) AS id, any(toString(tupleElement(p, 'product_name'))) AS n, uniq(order_id) AS o, round(sum(order_revenue), 2) AS s FROM orders_table ARRAY JOIN products_info AS p WHERE event_date BETWEEN @startDate AND @endDate AND ${PAID} AND NOT tupleElement(p, 'is_gift_card') AND tupleElement(p, 'product_name_price') >= ${GIFT_UNDER} GROUP BY id ORDER BY o DESC LIMIT 300`,
  };
}

const NO_TW = { have: false, reason: 'no_tw', note: 'This brand has no Triple Whale shop connected, so its orders cannot be read here yet.' };
const NO_KEY = { have: false, reason: 'no_key', note: 'Triple Whale is not set up on this server yet.' };

async function cached(key, make) {
  const c = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const req = c ? new Request('https://locus.cache/' + key) : null;
  if (c) { const hit = await c.match(req).catch(() => null); if (hit) return hit.json(); }
  const out = await make();
  if (c && out && out.have) await c.put(req, new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=' + CACHE_S } })).catch(() => {});
  return out;
}

/** The brand's row. deps: { db, hasKey, twSql(shop, sql, from, to), today(tz) } */
async function brandOf(deps, act) {
  return deps.db.prepare(`SELECT act_id, name, tw_shop, tz FROM brand_accounts WHERE act_id = ?1`).bind(act).first().catch(() => null);
}

/** GET /api/store/offers */
export async function storeOffers(deps, act, from, to) {
  const a = await brandOf(deps, act);
  if (!a) return { have: false, reason: 'no_brand', note: 'No brand with that id.' };
  if (!a.tw_shop) return NO_TW;
  if (!deps.hasKey) return NO_KEY;
  const today = deps.today(a.tz);
  const r = rangeOf(from, to, today);
  if (r.error) return { have: false, reason: 'bad_range', note: r.error };
  const trend = trendWindow(addDays(today, -1));
  return cached(`offers/${act}/${r.from}/${r.to}/${trend.to}`, async () => {
    const slices = slicesOf(spansOf(r.from, r.to, trend));
    const rows = [];
    /* four slices at a time, so a long range never holds every request open at once */
    for (let i = 0; i < slices.length; i += 4) {
      const got = await Promise.all(slices.slice(i, i + 4).map(s => deps.twSql(a.tw_shop, ORDERS_SQL, s.from, s.to)));
      for (const g of got) {
        if (!g || g.error || !Array.isArray(g.rows)) return { have: false, reason: 'tw_error', note: 'Triple Whale did not answer the order read. Try again in a few minutes.', error: g && g.error ? String(g.error).slice(0, 300) : null };
        for (const x of g.rows) rows.push(x);
      }
    }
    const first = slices.reduce((m, s) => (s.from < m ? s.from : m), r.from);
    const last = slices.reduce((m, s) => (s.to > m ? s.to : m), r.to);
    const clicks = new Map();
    const { results } = await deps.db.prepare(`SELECT order_id, source FROM tw_orders WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3`).bind(act, first, last).all().catch(() => ({ results: [] }));
    for (const c of results || []) clicks.set(orderKey(c.order_id), c.source || 'organic');
    const out = offersOf(rows, { from: r.from, to: r.to, trend, clicks });
    return { ...out, cut: r.cut, asOf: new Date().toISOString() };
  });
}

/** GET /api/store/together */
export async function storeTogether(deps, act, from, to, by) {
  const a = await brandOf(deps, act);
  if (!a) return { have: false, reason: 'no_brand', note: 'No brand with that id.' };
  if (!a.tw_shop) return NO_TW;
  if (!deps.hasKey) return NO_KEY;
  const today = deps.today(a.tz);
  const r = rangeOf(from, to, today);
  if (r.error) return { have: false, reason: 'bad_range', note: r.error };
  const kind = by === 'type' ? 'type' : 'product';
  return cached(`together/${act}/${r.from}/${r.to}/${kind}`, async () => {
    const q = togetherSql(kind, r.from), was = periodBefore(r.from, r.to);
    const [totals, items, combos, pairs] = await Promise.all([deps.twSql(a.tw_shop, q.totals, was.from, r.to), deps.twSql(a.tw_shop, q.items, r.from, r.to), deps.twSql(a.tw_shop, q.combos, r.from, r.to), deps.twSql(a.tw_shop, q.pairs, r.from, r.to)]);
    const bad = [totals, items, combos, pairs].find(g => !g || g.error || !Array.isArray(g.rows));
    if (bad) return { have: false, reason: 'tw_error', note: 'Triple Whale did not answer the order read. Try again in a few minutes.', error: bad && bad.error ? String(bad.error).slice(0, 300) : null };
    const out = togetherFrom({ totals: totals.rows, items: items.rows, combos: combos.rows, pairs: pairs.rows }, { from: r.from, to: r.to, by: kind });
    return { ...out, cut: r.cut, asOf: new Date().toISOString() };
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
    return json({ have: false, reason: 'failed', note: 'Something went wrong reading the orders. Try again in a few minutes.', error: String((e && e.message) || e).slice(0, 300) });
  }
}
