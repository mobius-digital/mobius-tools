// node tests/customers-audit-v7.mjs (from profit/v6). Customers > Value after the 2026-12-06 audit and its review, by behavior:
//   1. the range tiles are Home's one store read (new customers, new customer sales over that same count, orders, CAC);
//   2. cost to win and payback are Plan > Profit's own loader and function, its hold included;
//   3. no Email ideas in Data only; Second order products opens on the top product still sold; whole-day medians.
import assert from 'node:assert/strict';
/* a tiny DOM, enough for h(), the kit blocks and the Venn (as tests/globals-v7.mjs) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: (...c) => c.forEach(x => cls.add(x)), remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  appendChild(c) { this.append(c); return c; }
  prepend(...k) { this.children.unshift(...k); }
  insertBefore(c) { this.append(c); return c; }
  before() {} after() {}
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() {}
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  focus() {}
  contains() { return false; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  get isConnected() { return true; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get content() { return { firstChild: new El('svg') }; }
  get className() { return this.attrs.class || ''; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  has(cls) { return (this.attrs.class || '').split(' ').includes(cls); }
  querySelector(q) { return /^[a-z]+$/.test(q) ? this.all(n => n.tagName === q.toUpperCase())[0] || null : null; }
  querySelectorAll() { return []; }
}
const html = new El('html'); html.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null,
  body: new El('body'), head: new El('head'), documentElement: html, addEventListener() {}, removeEventListener() {}, activeElement: null, contains: () => false };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.history = { state: null, pushState() {}, replaceState() {}, back() {} };
const LOOK = { v7: { search: '?v7=1', hash: '#/', pathname: '/v6/', href: 'http://x/v6/?v7=1#/' }, v6: { search: '?v7=0', hash: '#/', pathname: '/v6/', href: 'http://x/v6/?v7=0#/' } };
const look = name => { globalThis.location = { ...LOOK[name] }; };
look('v6');

const { useFixtures, ok, done, NL } = await import('./_fixtures.mjs');
await useFixtures();
const M = await import('../metrics.js');
const S = await import('../session.js');
const R = await import('../pages/customers/reads.js');
const V = await import('../pages/customers/value7.js');
const page = (await import('../pages/customers/value.js')).default;
const { loadProfit } = await import('../pages/plan/reads.js');
const { sampleCustomers } = await import('../pages/customers/sample.js');
const brand = (S.session().brands || []).find(b => b.id === NL);
const WIN = { from: '2026-11-21', to: '2026-11-27', dates: 'Nov 21 to 27', days: 7, preset: '7d' };
const dump = n => (n && n.nodeType === 1 ? Object.values(n.attrs).join(' ') + ' ' + n.children.map(dump).join(' ') : n ? n.text || '' : '');

await ok('range tiles: new customers, AOV, cost and returning share all from Home\'s one store read', async () => {
  look('v7');
  const d = await page.load({ brand, win: WIN });
  look('v6');
  const O = { compare: 'none', goal: false, series: false };
  const nc = await M.newCustomers(brand, WIN, O), orders = await M.orders(brand, WIN, { ...O, breakdown: false }), cac = await M.cac(brand, WIN, { ...O, breakdown: false });
  const ncm = await M.newCustomerMer(brand, WIN, O);
  const T = V.rangeTilesFrom(d.range);
  assert.equal(T.newCustomers, nc.value, 'the tile is Home\'s new customers');
  assert.equal(T.cac, cac.value, 'the tile is Home\'s cost per new customer');
  assert.equal(T.newAov, ncm.breakdown.rows[0].value / nc.value, 'AOV divides by the same count the tile shows');
  assert.equal(T.returningShare, (orders.value - nc.value) / orders.value);
  assert.equal(T.src.nc, 'shopify', 'new customers carry their own source');
  assert.equal(T.src.aov, 'tw', 'the new customer sales split is Triple Whale\'s, said on its own tile');
  const F = V.rangeTilesFrom({ nc: { value: null, state: 'error' }, newRev: { value: 100, state: 'ok' }, orders: { value: 10, state: 'ok' }, cac: null });
  assert.equal(F.newCustomers, null); assert.equal(F.newAov, null, 'no count, no AOV (never a stand in)'); assert.equal(F.returningShare, null);
  /* drawn: the four tiles carry those numbers */
  look('v7');
  const el = new El('div');
  page.render(el, { brand, win: WIN, setHead: () => {} }, d);
  look('v6');
  const tiles = el.all(n => n.has('cu7-tiles'))[0];
  assert.ok(tiles && dump(tiles).includes('New customers, ' + Math.round(nc.value).toLocaleString('en-US')), dump(tiles).slice(0, 300));
});

await ok('cost to win and payback: Plan > Profit\'s loader and function, the hold included', async () => {
  const p = await loadProfit(brand, WIN, 'none');
  const F = await R.profitFirstOrder(brand, WIN);
  const noAt = x => ({ ...x, asOf: null });
  assert.deepEqual(noAt(F), noAt(p.firstOrder), 'the same answer Plan > Profit draws (the sample stamps its read time per call)');
  look('v7');
  const d = await page.load({ brand, win: WIN });
  look('v6');
  assert.equal(d.cost.value, p.firstOrder.cac, 'Value\'s cost to win is Profit\'s');
  const held = { ...p.firstOrder, state: 'held', stateNote: 'Held back until the costs pass their check', left: null };
  const seen = [];
  const H = await R.profitFirstOrder(brand, WIN, async (b, w, c) => { seen.push(c); return { firstOrder: held }; });
  assert.deepEqual(seen, ['none']);
  assert.equal(V.paybackChip(H).tone, undefined, 'held: a note, never a green or red chip');
  assert.match(V.paybackChip(H).text, /held back, as on Plan > Profit: Held back until the costs pass their check/);
  assert.equal(R.costToWin(H, { value: 1 }).value, p.firstOrder.cac, 'the cost per new customer does not wait on product costs');
  assert.equal(R.costToWin({ state: 'error', cac: null }, { value: 92.94 }).value, 92.94, 'Home\'s 90 days when Profit has no number');
  assert.deepEqual(V.paybackChip({ state: 'ok', left: 13.52 }), { tone: 'good', text: 'The first order pays back its cost: $13.52 left after costs, as on Plan > Profit' });
  assert.equal(V.paybackChip({ state: 'ok', left: -4 }).tone, 'bad');
  assert.equal(V.paybackChip(null).tone, undefined);
  /* drawn: the worth card says Profit's payback and never "Pays back their cost within 90 days" */
  look('v7');
  const el = new El('div');
  page.render(el, { brand, win: WIN, setHead: () => {} }, d);
  look('v6');
  const text = dump(el);
  assert.ok(text.includes(V.paybackChip(p.firstOrder).text), 'Profit\'s payback on the card');
  assert.doesNotMatch(text, /within 90 days/);
  assert.ok(text.includes('costs ' + '$' + p.firstOrder.cac.toFixed(2).replace(/\.00$/, '') + ' to win'), 'the sentence uses Profit\'s cost');
});

await ok('Data only: no Email ideas card; every other mode keeps it', async () => {
  look('v7');
  const d = await page.load({ brand, win: WIN });
  const titles = mode => { const el = new El('div'); page.render(el, { brand, win: WIN, setHead: () => {}, mode }, d); return el.all(n => n.tagName === 'H2').map(n => n.textContent); };
  const data = titles('data'), rules = titles('rules');
  look('v6');
  assert.ok(!data.includes('Email ideas'), data.join(', '));
  assert.ok(rules.includes('Email ideas'), rules.join(', '));
});

await ok('Second order products opens on the top product still sold, not a retired one', () => {
  const rows = [{ key: 'a', name: 'LGW01 Gold wedge', retired: true, customers: 900 }, { key: 'b', name: 'Carver 02', retired: false, customers: 700 },
    { key: 'c', name: 'Retired product (123)', retired: false, customers: 800 }, { key: 'd', name: 'Eclipse', retired: false, customers: 300 }];
  assert.equal(V.firstPick(rows).key, 'b');
  assert.equal(V.firstPick([rows[0]]).key, 'a', 'only retired: still opens');
  const pj = M.productJourneyFrom(sampleCustomers(NL), {}, { by: 'product' });
  const top = V.firstPick(pj.rows);
  assert.ok(!top.retired && pj.rows.filter(r => !r.retired).every(r => r.customers <= top.customers));
});

await ok('timing medians read in whole days', () => {
  const line = V.timingLine({ orders: [{ order: 2, median: 40.4 }, { order: 3, median: 20.5 }, { order: 4, median: 12.5 }] });
  assert.doesNotMatch(line, /\.\d/);
  assert.match(line, /4th within 13 days/);
});

done('customers-audit-v7.mjs');
