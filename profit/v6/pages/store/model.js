/* Store pages: table and view shaping only. No number is worked out here: every value comes from metrics.js. */

export const STATUS = Object.freeze({
  out: { word: 'Out of stock', icon: 'alert', tone: 'bad' },
  low: { word: 'Low', icon: 'clock', tone: 'warn' },
  ok: { word: 'In stock', icon: 'check', tone: 'good' },
});
export const statusOf = s => STATUS[s] || STATUS.ok;

/** A landing page's plain name: its Analytics title, else words from its address. */
export function pageName(r) {
  if (r && r.title) return String(r.title);
  const p = r && r.page;
  if (!p || p === '/') return 'Home page';
  const last = String(p).split('/').filter(Boolean).pop() || p;
  const t = decodeURIComponent(last).replace(/[-_]+/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : String(p);
}
/** What kind of page an address is. */
export const pageKind = p => (!p || p === '/' ? 'Home page' : /^\/products\//.test(p) ? 'Product page' : /^\/collections\//.test(p) ? 'Collection'
  : /^\/pages\//.test(p) ? 'Landing page' : /^\/blogs?\//.test(p) ? 'Blog post' : /^[^/]/.test(p) ? 'Another site' : 'Page');

/** The Website page's view from the address (?view=funnel|pages). */
export const viewOf = v => (v === 'pages' ? 'pages' : 'funnel');

/** Products: the three column bands. stock / ads false leave that band out. */
export function productColumns({ stock = true, ads = true } = {}) {
  const sales = [
    { id: 'orders', label: 'Orders', format: 'count', source: 'triple_whale', group: 'Sales' },
    { id: 'sales', label: 'Sales', format: 'money', source: 'triple_whale', group: 'Sales' },
    { id: 'share', label: 'Share', format: 'pct', source: 'triple_whale', group: 'Sales' },
  ];
  const st = [
    { id: 'onHand', label: 'On hand', format: 'count', source: 'shopify', group: 'Stock' },
    { id: 'daysLeft', label: 'Days left', format: 'count', source: 'shopify', group: 'Stock' },
    { id: 'statusWord', label: 'Stock', format: 'text', source: 'shopify', group: 'Stock', sortable: false },
    { id: 'restock', label: 'Next restock', format: 'text', source: 'shopify', group: 'Stock' },
  ];
  const ad = [
    { id: 'adSpend30', label: 'Meta spend', format: 'money', source: 'meta', group: 'Ads, last 30 days' },
    { id: 'ads', label: 'Ads', format: 'count', source: 'meta', group: 'Ads, last 30 days' },
  ];
  return [{ id: 'title', label: 'Product', format: 'text', pinned: true }, ...sales, ...(stock ? st : []), ...(ad && ads ? ad : [])];
}

/** One products table row from the sales row, the stock row and the Meta spend of the same product id. */
export function productRow(p, s, sp) {
  const ad = sp && sp.state === 'ok' ? sp.byId[(p || s).id] || { adSpend30: 0, ads: 0, adIds: [] } : null;
  return { id: p ? p.id : s.id, name: (p && p.title) || (s && s.title), title: (p && p.title) || (s && s.title), orders: p ? p.orders : null, sales: p ? p.sales : null, share: p ? p.share : null,
    onHand: s ? s.onHand : null, daysLeft: s ? s.daysLeft : null, status: s ? s.status : null, statusWord: s ? statusOf(s.status).word : null, restock: s ? s.restock : null, incoming: s ? s.incoming : null,
    adSpend30: ad ? ad.adSpend30 : null, ads: ad ? ad.ads : null, adIds: ad ? ad.adIds : [], variants: s ? s.variants : [], stock: s || null };
}
/** Every product in either read, sales order first, stock only rows after. spend: metrics.productSpendFrom. */
export function productTable(products, stock, spend = null) {
  const byId = new Map(((stock && stock.rows) || []).map(r => [r.id, r]));
  const rows = ((products && products.rows) || []).map(p => productRow(p, byId.get(p.id), spend));
  const seen = new Set(rows.map(r => r.id));
  ((stock && stock.rows) || []).forEach(s => { if (!seen.has(s.id)) rows.push(productRow(null, s, spend)); });
  return rows;
}

/* ---------- Store > Sales, the new look (sales7.js): the sentence at the top ----------
   Cole, Dec 1: "decent but unclear what to look at". One plain sentence says what moved, built only from the
   tiles' own numbers (each Metric's compare.deltaPct from metrics.js); a number that did not come in is left out,
   never guessed. Under 2% either way reads as flat. */
export const FLAT = 0.02;
const fin = v => v != null && v !== '' && isFinite(+v);

/** A change as words: { dir: 'up' | 'down' | 'flat', pct (whole percent), abs } or null when it did not come in. */
export function moveOf(d) {
  if (!fin(d)) return null;
  const abs = Math.abs(+d);
  return { dir: abs < FLAT ? 'flat' : +d > 0 ? 'up' : 'down', pct: Math.round(abs * 100), abs };
}
const signed = m => (m.dir === 'up' ? '+' : '−') + m.pct + '%';

/** What the compare period is called in the sentence. win: the page window; cw: the compare window (window.js). */
export function compareWords(win, cw) {
  const n = win && win.days;
  const kind = cw && cw.kind;
  if (kind === 'previous') return cw.sameHours ? 'the same hours yesterday' : n === 1 ? 'the day before' : n === 7 ? 'the week before' : n ? `the previous ${n} days` : 'the period before';
  if (kind === 'week') return cw.sameHours ? 'the same hours last week' : n === 1 ? 'the same day last week' : 'the same days a week earlier';
  if (kind === 'year') return cw.sameHours ? 'the same hours last year' : n === 1 ? 'the same day last year' : 'the same days last year';
  return 'the compare period';
}

/** The sentence. d: salesRead's answer ({ sales, orders, aov, nc } Metrics); win: the page window.
    -> a string, or null when the store is not connected. */
export function salesSentence(d, win, { money = v => '$' + Math.round(v).toLocaleString('en-US'), count = v => Math.round(v).toLocaleString('en-US') } = {}) {
  const s = d && d.sales;
  if (!s || s.state === 'not_connected') return null;
  if (!fin(s.value)) return s.state === 'error' ? 'Store sales did not load for these dates.' : 'No store sales have come in for these dates yet.';
  const late = s.state === 'pending' ? ' Not every day has synced yet.' : '';
  /* the Include switch put Amazon or TikTok Shop into Store sales, but orders and AOV stay the online store's: say only
     the headline then, never which part drove it */
  const mixed = Array.isArray(s.channelsIncluded) && s.channelsIncluded.length > 0;
  const o = mixed ? null : d.orders, a = mixed ? null : d.aov, n = mixed ? null : d.nc;
  const c = s.compare;
  const mv = c ? moveOf(c.deltaPct) : null;
  if (!mv) {
    const parts = ['Store sales were ' + money(+s.value)];
    if (o && fin(o.value)) parts.push(' from ' + count(+o.value) + (+o.value === 1 ? ' order' : ' orders'));
    if (a && fin(a.value)) parts.push(', an AOV of ' + money(+a.value));
    return parts.join('') + '.' + late;
  }
  const when = compareWords(win, c.window);
  const head = mv.dir === 'flat' ? `Sales are flat on ${when}` : `Sales are ${mv.dir} ${mv.pct}% on ${when}`;
  const om = o && o.compare ? moveOf(o.compare.deltaPct) : null;
  const am = a && a.compare ? moveOf(a.compare.deltaPct) : null;
  const nm = n && n.compare ? moveOf(n.compare.deltaPct) : null;
  if (!om || !am) return head + '.' + late;
  const more = up => (up ? 'more' : 'fewer');
  if (mv.dir === 'flat') {
    if (om.dir !== 'flat' && am.dir !== 'flat' && om.dir !== am.dir) return `${head}: ${more(om.dir === 'up')} orders (${signed(om)}) and a ${am.dir === 'up' ? 'higher' : 'lower'} AOV (${signed(am)}) evened out.` + late;
    return head + '.' + late;
  }
  const same = m => m.dir === mv.dir;
  const driver = same(om) && (!same(am) || om.abs >= am.abs) ? 'orders' : same(am) ? 'aov' : null;
  if (!driver) return head + '.' + late;
  const up = mv.dir === 'up';
  let by, other;
  if (driver === 'orders') {
    by = `${more(up)} orders (${signed(om)})` + (nm && same(nm) ? ` and ${more(up)} new customers (${signed(nm)})` : '');
    other = am.dir === 'flat' ? 'AOV is flat' : `AOV is ${am.dir} ${am.pct}%`;
  } else {
    by = `a ${up ? 'higher' : 'lower'} AOV (${signed(am)})`;
    other = om.dir === 'flat' ? 'orders are flat' : `orders are ${om.dir} ${om.pct}%`;
  }
  return `${head}, driven by ${by}; ${other}.` + late;
}

/** A split of one whole into parts for a split bar: [{ id, label, value }] -> [{ ...part, share }] with the shares
    over the parts' own sum (so they always make 100%), parts with no value left out; [] when nothing came in. */
export function splitParts(parts) {
  const ok = (parts || []).filter(p => p && fin(p.value) && +p.value > 0);
  const total = ok.reduce((t, p) => t + +p.value, 0);
  return total > 0 ? ok.map(p => ({ ...p, value: +p.value, share: +p.value / total })) : [];
}
