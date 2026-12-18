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
    { id: 'orders', label: 'Orders', format: 'count', source: 'shopify', group: 'Sales' },
    { id: 'sales', label: 'Sales', format: 'money', source: 'shopify', group: 'Sales' },
    { id: 'share', label: 'Share of product sales', format: 'pct', source: 'shopify', group: 'Sales' },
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
  return { id: p ? p.id : s.id, name: (p && p.title) || (s && s.title), title: (p && p.title) || (s && s.title), orders: p ? p.orders : null, qty: p && p.qty != null ? p.qty : null, sales: p ? p.sales : null, share: p ? p.share : null,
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

/** A share of a whole in words that never rounds a part to 100% or 0% while other parts sold: 'over 99%', 'under 1%', '62%'. */
export const shareWords = v => (!fin(v) ? null : v >= 0.995 && v < 1 ? 'over 99%' : v > 0 && v < 0.005 ? 'under 1%' : Math.round(v * 100) + '%');
const isOnline = p => p && (['web', 'shopify', 'online_store'].includes(String(p.id).toLowerCase()) || /online store/i.test(p.label || ''));
/** The channel line on Store > Overview (Cole's walk, Dec 18: Party Patch read "Online store only" beside "Amazon took
    100% of sales"). The channel split counts every channel, so its line says so; when store sales count the online
    store only (webOnly), it also names the online store's own share, the part the store sales figure counts.
    parts: splitParts() output. -> string | null (one channel or none: no line) */
export function channelSays(parts, { webOnly = false } = {}) {
  if (!Array.isArray(parts) || parts.length < 2) return null;
  const top = [...parts].sort((a, b) => b.value - a.value)[0];
  const line = top.label + ' took ' + shareWords(top.share) + ' of sales across every channel.';
  const web = webOnly && !isOnline(top) ? parts.find(isOnline) : null;
  return web ? line + ' The online store, the part store sales count, took ' + shareWords(web.share) + '.' : line;
}

/* ---------- Store > Website and Store > Products, the new look (website7.js, products7.js) ----------
   Cole, Dec 1: "unclear purpose". Each page opens with one sentence that says what it is for and what stands out,
   built only from the numbers the page already prints (metrics.websiteFunnelFrom steps and devices; the products and
   stock reads). A number that did not come in is left out, never guessed. */
const pctW = v => Math.round(v * 100) + '%';
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** One device's conversion against another's as words: "half the rate of", "a third of the rate of", "62% of the rate of". */
export function rateWords(r) {
  if (!fin(r) || r <= 0) return null;
  if (r >= 0.42 && r <= 0.58) return 'half the rate of';
  if (r >= 0.29 && r < 0.38) return 'a third of the rate of';
  if (r >= 0.22 && r < 0.29) return 'a quarter of the rate of';
  if (r >= 0.62 && r <= 0.72) return 'two thirds of the rate of';
  return pctW(r) + ' of the rate of';
}

/** Website: where visits drop, and how phones convert against computers. f: metrics.websiteFunnelFrom. -> string | null */
export function websiteSentence(f, { pct: pctW = v => Math.round(v * 100) + '%' } = {}) {
  if (!f || f.state !== 'ok' || !f.steps || !f.steps.length) return null;
  const st = id => f.steps.find(s => s.id === id) || null;
  const c = st('carts'), o = st('orders');
  const parts = [];
  if (c && fin(c.rate)) parts.push(pctW(1 - c.rate) + ' of visits leave before adding to cart');
  else if (o && fin(o.rate)) parts.push(pctW(o.rate) + ' of visits end in an order');
  const dv = id => (f.devices || []).find(d => String(d.id).toLowerCase() === id) || null;
  const m = dv('mobile'), d = dv('desktop');
  if (m && d && fin(m.conversion) && fin(d.conversion) && +d.conversion > 0 && +m.conversion > 0) {
    const r = m.conversion / d.conversion;
    if (Math.abs(r - 1) <= 0.1) parts.push('mobile and desktop convert at about the same rate');
    else if (r < 1) parts.push('mobile converts at ' + rateWords(r) + ' desktop');
    else parts.push('desktop converts at ' + rateWords(1 / r) + ' mobile');
  } else if (c && o && fin(o.rate) && parts.length) parts.push(pctW(o.rate) + ' end in an order');
  return parts.length ? cap(parts.join('; ')) + '.' : null;
}

/** Products: how much the top product carries, and what is running out. -> string | null */
export function productsSentence(products, stock, { money = v => '$' + Math.round(v).toLocaleString('en-US'), pct: pctW = v => Math.round(v * 100) + '%' } = {}) {
  if (!products || !products.rows || !products.rows.length) return null;
  const parts = [];
  const top = products.top;
  /* "of product sales": the share is of every product line's own sales (Shopify order lines), not of store sales */
  if (top && top.title && fin(top.share)) parts.push(top.title + ' makes ' + pctW(top.share) + (products.basis === 'shopify_lines' ? ' of product sales' : ' of the products read'));
  if (stock && stock.state === 'ok' && fin(stock.lowOrOut)) {
    const n = +stock.lowOrOut;
    if (n > 0) parts.push(n + (n === 1 ? ' product is' : ' products are') + ' low or out of stock'
      + (fin(stock.spendOnLow) && +stock.spendOnLow > 0 ? ', with ' + money(+stock.spendOnLow) + ' of Meta spend on ' + (n === 1 ? 'it' : 'them') + ' in the last 30 days' : ''));
    else parts.push('nothing is low on stock');
  }
  return parts.length ? cap(parts.join('; ')) + '.' : null;
}

/* The landing page preview (checked live 2026-12-02): Shopify stores send X-Frame-Options: DENY and CSP
   frame-ancestors 'none' (luckygolf.com, grunkdolfer.com), so a frame shows a blank box, and no screenshot route or
   browser rendering binding exists in account-health or profit/worker. The pop-up opens the page in a new tab. */
export const LANDING_PREVIEW = 'link';

/** A landing row's full address: the store's own host (the one most ad links point at) plus the path; another site's
    row already carries its host. -> url string | null when the store's address is not known. */
export function pageUrl(L, r) {
  if (!r || !r.page) return null;
  if (r.outside) return 'https://' + String(r.page).replace(/^\/+/, '');
  const site = L && L.site ? String(L.site).replace(/\/+$/, '') : null;
  return site ? site + (String(r.page).startsWith('/') ? r.page : '/' + r.page) : null;
}
