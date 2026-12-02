/* Customer paths (v6 Customers > Channel overlap, 2026-12-01). GET /api/hub/paths?act=&from=&to= (hub.js).
 *
 * What an order touched before it happened, from Triple Whale's order touches (tw_order_touch, model linearAll: every
 * paid ad click on the journey, not only the one credited). Read it as:
 *  - Only PAID AD CLICKS are touches. Email, SMS and organic never appear in tw_order_touch; they show up only as the
 *    order's own last click source (tw_orders.source, column 3 of the flow), so the screens say "last click only".
 *  - An order's touches are put in click order (click_date, else the order date), and repeats in a row collapse:
 *    Meta, Meta, Google, Meta is the path Meta > Google > Meta. click_date is a DAY (the sync keeps no time), so clicks
 *    on the same day have no true order: they are put in a fixed order (channel name, then ad id) so the same rows
 *    always give the same answer, and the page says "Clicks on the same day are in no set order". The full click time
 *    is a later sync change.
 *  - The answer never carries a customer id or an order id: only counts, dollars, channels and ad ids and names.
 *
 * pathsFrom is pure (tested in test-paths.mjs); hub.js does the reads. */

export const PATHS_CAP_ROWS = 50000;
export const PATHS_MAX_DAYS = 92;
const TOP_PATHS = 12, TOP_ADS = 8;

const CHANNEL = { meta: 'Meta', facebook: 'Meta', instagram: 'Meta', google: 'Google', youtube: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest', snapchat: 'Snapchat', reddit: 'Reddit', bing: 'Microsoft', microsoft: 'Microsoft', applovin: 'AppLovin' };
/** A touch's platform (twPlatform in account-health/worker/src/worker.js: meta, google, tiktok, pinterest or the raw
 *  source in lower case) as a channel name. */
export function channelOf(platform) {
  const s = String(platform || '').toLowerCase();
  if (!s) return 'Other ads';
  for (const k of Object.keys(CHANNEL)) if (s.includes(k)) return CHANNEL[k];
  return 'Other ads';
}
/** An order's own last click source (tw_orders.source: twPlatform's value, a raw source, or 'organic'). */
export function sourceOf(source) {
  const s = String(source || 'organic').toLowerCase();
  if (/^(meta|facebook|instagram)/.test(s)) return 'Meta';
  if (/google|youtube/.test(s)) return 'Google';
  if (/tiktok/.test(s)) return 'TikTok';
  if (/pinterest|snapchat|reddit|microsoft|bing|applovin|taboola|outbrain|criteo/.test(s)) return 'Other ads';
  if (/klaviyo|attentive|postscript|sms|email|notify|mailchimp|omnisend|yotpo/.test(s)) return 'Email and SMS';
  return 'Organic and direct';
}

/** The paths window: at most PATHS_MAX_DAYS, the last days kept. w: { from, to, span }. -> { from, to, cut } */
export function pathsWindow(w, addDays) {
  if (!(w.span > PATHS_MAX_DAYS)) return { from: w.from, to: w.to, cut: null };
  return { from: addDays(w.to, -(PATHS_MAX_DAYS - 1)), to: w.to, cut: { asked_from: w.from, days: PATHS_MAX_DAYS } };
}
/** The memo key: the brand and the window read (who may read it is checked before, in hub.js). */
export const pathsKey = (act, from, to) => `paths|${act}|${from}|${to}`;
/** Rows read newest order first with LIMIT cap + 1. Over the cap: keep the first cap rows and drop the last order,
    which may be split, so every kept order is whole. -> { rows, capped } */
export function trimRows(rows, cap = PATHS_CAP_ROWS) {
  if (!rows || rows.length <= cap) return { rows: rows || [], capped: false };
  const lastId = rows[cap].order_id;
  return { rows: rows.slice(0, cap).filter(r => r.order_id !== lastId), capped: true };
}

const num = v => (v == null || !isFinite(+v) ? 0 : +v);

/** The touches grouped by order, each in click order. Rows: { order_id, platform, ad_id, click_date, date, total, source }. */
function ordersOf(rows) {
  const by = new Map();
  rows.forEach(r => {
    if (!r || r.order_id == null) return;
    const k = String(r.order_id);
    let o = by.get(k);
    if (!o) { o = { total: num(r.total), source: sourceOf(r.source), touches: [] }; by.set(k, o); }
    const ch = channelOf(r.platform);
    o.touches.push({ at: String(r.click_date || r.date || ''), channel: ch, ad: r.ad_id != null ? String(r.ad_id) : '', platform: ch });
  });
  /* same day: no true order, so a fixed one (channel name, then ad id), never the row order the database hands back */
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  for (const o of by.values()) {
    o.touches.sort((a, b) => cmp(a.at, b.at) || cmp(a.channel, b.channel) || cmp(a.ad, b.ad));
    o.path = [];
    for (const t of o.touches) if (o.path[o.path.length - 1] !== t.channel) o.path.push(t.channel);
    o.set = [...new Set(o.path)];
    o.first = o.touches[0];
    o.last = o.touches[o.touches.length - 1];
  }
  return [...by.values()];
}

/** The ads that most often open or close an order, best first (hub.js reads their names before pathsFrom). */
export function topAds(rows, n = TOP_ADS) {
  const count = new Map();
  for (const o of ordersOf(rows || [])) for (const t of new Set([o.first, o.last])) if (t.ad) count.set(t.ad, (count.get(t.ad) || 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(x => x[0]);
}

/** The /api/hub/paths answer from touch rows. opts: { storeOrders, adNames: { id: name }, topAds, capped, act_id, from, to, cut } */
export function pathsFrom(rows, opts = {}) {
  const orders = ordersOf(rows || []);
  const n = orders.length;
  const head = { act_id: opts.act_id || null, from: opts.from || null, to: opts.to || null, model: 'linearAll',
    store_orders: opts.storeOrders == null ? null : num(opts.storeOrders), orders: n, revenue: orders.reduce((s, o) => s + o.total, 0),
    capped: !!opts.capped, cut: opts.cut || null };

  /* channels by orders touched, most first */
  const touched = new Map();
  for (const o of orders) for (const c of o.set) touched.set(c, (touched.get(c) || 0) + 1);
  const channels = [...touched.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(x => x[0]);
  const at = new Map(channels.map((c, i) => [c, i]));

  const matrix = channels.map(() => channels.map(() => 0));
  const solo = channels.map(c => ({ channel: c, orders: 0, solo: 0, shared: 0, revenue: 0 }));
  const roles = channels.map(c => ({ channel: c, opens: 0, assists: 0, closes: 0 }));
  const paths = new Map(), flow = new Map(), adFlow = new Map();
  /* exact channel sets (the Venn regions): orders whose paid clicks were exactly these channels, in channel order */
  const sets = new Map();
  const link = (m, key, make) => { const x = m.get(key) || make(); x.orders++; m.set(key, x); };

  const keep = new Set(opts.topAds || topAds(rows || []));
  const names = opts.adNames || {};
  const adNode = (col, t) => (t.ad && keep.has(t.ad)
    ? { col, id: t.ad, name: names[t.ad] || `${t.platform} ad ${String(t.ad).slice(-4)}`, platform: t.platform }
    : { col, id: 'other', name: 'Other ads', platform: null });

  for (const o of orders) {
    for (const c of o.set) {
      const i = at.get(c), s = solo[i];
      s.orders++; s.revenue += o.total;
      if (o.set.length === 1) s.solo++; else s.shared++;
      for (const d of o.set) matrix[i][at.get(d)]++;
    }
    const sk = [...o.set].sort((x, y) => at.get(x) - at.get(y)).join('+');
    const st = sets.get(sk) || { set: sk.split('+'), orders: 0, revenue: 0 };
    st.orders++; st.revenue += o.total; sets.set(sk, st);
    const first = o.path[0], last = o.path[o.path.length - 1];
    roles[at.get(first)].opens++;
    roles[at.get(last)].closes++;
    for (const c of o.set) if (c !== first && c !== last) roles[at.get(c)].assists++;
    const pk = o.path.join('>');
    const p = paths.get(pk) || { path: o.path, orders: 0, revenue: 0 };
    p.orders++; p.revenue += o.total; paths.set(pk, p);
    link(flow, `1|${first}|2|${last}`, () => ({ from: { col: 1, name: first }, to: { col: 2, name: last }, orders: 0 }));
    link(flow, `2|${last}|3|${o.source}`, () => ({ from: { col: 2, name: last }, to: { col: 3, name: o.source }, orders: 0 }));
    const a = adNode(1, o.first), b = adNode(2, o.last);
    link(adFlow, `${a.id}|${b.id}`, () => ({ from: a, to: b, orders: 0 }));
  }

  const byOrders = (x, y) => y.orders - x.orders;
  return { ...head, channels, matrix, solo, roles, sets: [...sets.values()].sort(byOrders),
    top_paths: [...paths.values()].sort((x, y) => y.orders - x.orders || y.revenue - x.revenue).slice(0, TOP_PATHS),
    flow: [...flow.values()].sort(byOrders), ad_flow: [...adFlow.values()].sort(byOrders) };
}
