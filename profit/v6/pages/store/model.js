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
