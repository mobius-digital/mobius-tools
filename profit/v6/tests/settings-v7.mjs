// node tests/settings-v7.mjs (from profit/v6). Brand settings in the new look (pages/settings/v7.js, v7-style.js):
// wired behind ?v7=1 only (the old look draws as before); one question at the top; one tile row; every card title is a
// plain sentence; the fixed cost total and the Shopify scope words; writes only through the reads.js saves (never a
// fetch, never alert or confirm); the CSS scoped under the page class; no em dashes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), svgNode() and the shared tooltip wiring (the adpop-v7 test's) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => { cls.add(c); this.attrs.class = ((this.attrs.class || '') + ' ' + c).trim(); }, remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this, ...e }); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
  get clientWidth() { return 680; }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const e = new El('svg'); e._html = this._html; return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  byClass(c) { return this.all(x => x.className.split(' ').includes(c)); }
  querySelector(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1))[0] || null : this.all(c => c.tagName === sel.toUpperCase())[0] || null; }
  querySelectorAll(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1)) : this.all(c => c.tagName === sel.toUpperCase()); }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'settings');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const V = await import('../pages/settings/v7.js');
const { ST7_CSS } = await import('../pages/settings/v7-style.js');
const { session } = await import('../session.js');
const brand = id => session().brands.find(b => b.id === id);
const look = (on, extra = '') => { globalThis.location = { search: on ? '?v7=1' : '', hash: '#/brand/northlake-golf/settings' + extra, pathname: '/', href: 'http://x/' }; globalThis.history = { state: null, replaceState() {} }; };
const tick = () => new Promise(r => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 40; i++) await tick(); };
const texts = root => root.all(() => true).map(n => n.textContent);

await ok('wiring: index.js draws the new look only behind isV7(), after the sample writer is set, and keeps the old path', () => {
  const ix = src('index.js');
  assert.match(ix, /import \{ renderV7 \} from '\.\/v7\.js';/);
  /* the agency view (no brand) draws Agency settings first (audit 12-06), then a brand draws the new look */
  assert.match(ix, /if \(isSample\(\)\) setWriter\(sampleWrite\);[\s\S]{0,400}?renderAgencySettings\(root, ctx\)[\s\S]{0,200}?\n\s*if \(isV7\(\)\) \{ STOP = renderV7\(root, ctx\); return; \}/);
  assert.match(ix, /class: 'st6'/, 'the old page is still drawn when the new look is off');
});

await ok('the one question, the measure keys and the exports', () => {
  assert.equal(V.ASK, 'What are we aiming for on this brand, and is everything connected?');
  assert.deepEqual(V.MEASURE_KEY, { cpa: 'target_cpa', roas: 'target_roas', ncpa: 'goal_ncpa', cpl: 'goal_cpl' });
  for (const f of ['renderV7', 'numIn', 'switch7', 'ask7', 'fixedTotal', 'scopeText']) assert.equal(typeof V[f], 'function', f);
});

await ok('fixed costs: monthly total from every running line, percent lines named, ended and future lines left out', () => {
  const r = V.fixedTotal([
    { name: 'Rent', kind: 'monthly', amount: 1200 },
    { name: 'Tool', kind: 'yearly', amount: 1200 },
    { name: 'Old', kind: 'monthly', amount: 999, end_date: '2026-01-31' },
    { name: 'Later', kind: 'monthly', amount: 999, start_date: '2027-06-01' },
  ], '2026-12-05');
  assert.equal(r.monthly, 1300);
  assert.equal(r.other, 0);
  assert.deepEqual(V.fixedTotal([], '2026-12-05'), { monthly: 0, pct: [], other: 0 });
});

await ok('Shopify scopes are named in plain words, no scope id', () => {
  assert.equal(V.scopeText('read_analytics'), 'store analytics');
  assert.equal(V.scopeText('read_all_orders'), 'orders older than 60 days');
  assert.equal(V.scopeText('read_weird'), 'read_weird', 'an unknown scope shows as is, never invented words');
});

const TITLES = ['Goals', 'Ad call rules', 'Goals in use', 'Cost sources', 'Fixed costs', 'Connections',
  'Store source', 'Attribution', 'Ad calls', 'Who can edit'];
await ok('every card title is a plain sentence in the page source', () => {
  const s = src('v7.js');
  /* the rules heading sits on the page ground (no card), so it is an h3 rather than a card title */
  for (const t of TITLES) assert.ok(s.includes("title: '" + t + "'") || s.includes("}, '" + t + "')"), 'missing title: ' + t);
});

await ok('copy: cost per sale, never CPA; the agency standard, never the server default', () => {
  const s = src('v7.js');
  assert.ok(!/Server default|server default applies|\(read_|No joined orders|may change on/.test(s));
  assert.equal(V.saleWords('Goal CPA $35'), 'Goal cost per sale $35');
  assert.equal(V.saleWords('Sales, ROAS and CPA credited by Triple Whale.'), 'Sales, ROAS and cost per sale credited by Triple Whale.');
  assert.equal(V.RULE_STD.cr_cut_cpa_x, '1.5');
});

await ok('render: the question, one tile row, the section tabs, then the goals cards (sample world)', async () => {
  look(true);
  const root = new El('div');
  const stop = V.renderV7(root, { brand: brand(NL) });
  await settle();
  const page = root.byClass('st7')[0];
  assert.ok(page && page.className.includes('l7'), 'page class l7 st7');
  assert.equal(root.byClass('st7-q')[0].textContent, V.ASK);
  assert.equal(root.byClass('st7-krow').length, 1, 'one tile row');
  assert.ok(root.byClass('st7-say')[0].textContent.length > 10, 'an answer sentence under the question');
  const all = texts(root).join(' | ');
  for (const t of ['Goals', 'Ad call rules', 'Goals in use']) assert.ok(all.includes(t), 'goals card: ' + t);
  assert.ok(!/\bnull\b|undefined|NaN/.test(root.byClass('st7')[0].textContent), 'no null, undefined or NaN on screen');
  stop();
  delete globalThis.location;
});

await ok('the unsaved count counts edits: a measure change is one change, the platform goal it clears is said apart', async () => {
  const M = await import('../pages/settings/model.js');
  const before = { goal_metric: 'roas', target_roas: 2.5, target_cpa: 35, goal_meta: 2.2, cr_judge_x: null };
  /* one edit: the measure. goalChanges lists 2 rows (the measure + the Meta goal it clears); the count says 1 */
  let after = { ...before, goal_metric: 'cpa', goal_meta: null };
  assert.equal(M.goalChanges(before, after).length, 2);
  assert.deepEqual(V.changeCount(M.goalChanges(before, after)), { made: 1, cleared: 1 });
  /* the second edit makes 2, never 3 */
  after = { ...after, cr_judge_x: '4' };
  assert.deepEqual(V.changeCount(M.goalChanges(before, after)), { made: 2, cleared: 1 });
  /* the page paints the count from changeCount, not the raw list length */
  assert.ok(/changeCount\(goalChanges\(before, after\)\)/.test(src('v7.js')));
});

await ok('render: two rule edits read "2 changes not saved yet"', async () => {
  look(true);
  const root = new El('div');
  const stop = V.renderV7(root, { brand: brand(NL) });
  await settle();
  const boxes = root.byClass('st7-ni');
  assert.ok(boxes.length >= 2, 'rule boxes drawn');
  boxes[0].value = '4'; await boxes[0].fire('input');
  boxes[1].value = '5'; await boxes[1].fire('input');
  assert.equal(root.byClass('st7-count')[0].textContent, '2 changes not saved yet');
  stop();
  delete globalThis.location;
});

await ok('render: no brand draws the empty state, never a blank page', () => {
  look(true);
  const root = new El('div');
  V.renderV7(root, { brand: null });
  assert.ok(root.textContent.includes('Pick a brand'));
  delete globalThis.location;
});

await ok('render: ?state=error draws the error box with Retry', async () => {
  look(true, '?state=error');
  globalThis.location.search = '?v7=1&state=error';
  const root = new El('div');
  const stop = V.renderV7(root, { brand: brand(NL) });
  await settle();
  assert.ok(root.textContent.includes('This section did not load'), root.textContent.slice(0, 200));
  stop();
  delete globalThis.location;
});

await ok('writes: only the reads.js saves, no fetch, no native alert, confirm or prompt', () => {
  const s = strip(src('v7.js'));
  assert.ok(!/\bfetch\(/.test(s), 'no fetch');
  assert.ok(!/\b(alert|confirm|prompt)\(/.test(s.replace(/\bask7\(|\.confirm\(/g, '')), 'no native dialogs');
  for (const w of ['saveGoals', 'saveExpenses', 'saveStore', 'saveAttr', 'saveHandsOff']) assert.ok(s.includes(w + '('), 'uses ' + w);
  assert.ok(s.includes('Sample world: saved in this tab only'), 'the sample world line');
});

await ok('CSS: every rule scoped under the page class or its sheets, tokens only, no em dashes', () => {
  const css = ST7_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = [];
  const walk = s => { const re = /([^{}]+)\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g; let m; while ((m = re.exec(s))) { const sel = m[1].trim(); if (sel.startsWith('@media') || sel.startsWith('@supports')) walk(m[2]); else if (!sel.startsWith('@')) sels.push(sel); } };
  walk(css);
  assert.ok(sels.length > 40, 'rules parsed: ' + sels.length);
  for (const sel of sels) for (const part of sel.split(',')) {
    const p = part.trim();
    assert.ok(/^\.(l7\.st7|st7[ .>:-]|l7-sheet[ .])/.test(p) || /^\.l7-sheet/.test(p), 'unscoped selector: ' + p);
  }
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css), 'no raw hex colors');
  for (const f of ['v7.js', 'v7-style.js']) assert.ok(!src(f).includes('\u2014'), 'em dash in ' + f);
});

/* ---------- worst case (break-ui): every source down, 40 long and huge cost lines, no lines at all ---------- */
const LONG_ERR = 'Meta says the system user token for this ad account was revoked by a Business Manager admin on Nov 30; reconnect in Business settings.';
await ok('worst case: every source disconnected reads 0 of 5 with each error in words, never null', async () => {
  await useFixtures();
  /* a brand the sample world does not hold: the page reads its connections from the brand itself */
  const worst = { ...brand(NL), id: 'brand_worst_case', slug: 'worst-case', name: 'Wiśniewska-Kowalczyk Golf & Leisure Holdings', connections: ['shopify', 'triple_whale', 'meta', 'google', 'klaviyo'].map(k => ({ kind: k, status: 'disconnected', last_error: LONG_ERR })) };
  look(true, '?s=connections');
  const root = new El('div');
  const stop = V.renderV7(root, { brand: worst });
  await settle();
  const t = root.textContent;
  assert.ok(/0 of \d|need a look|not reading/i.test(t) || t.includes('Disconnected') || t.includes('disconnected'), t.slice(0, 400));
  assert.ok(t.includes(LONG_ERR), 'the error is shown in full');
  assert.ok(!/\bnull\b|undefined|NaN/.test(t), 'no null, undefined or NaN');
  stop(); delete globalThis.location;
});
await ok('worst case: 40 cost lines with long names and huge amounts show thousands marks and no "From null"', async () => {
  await useFixtures();
  const { sampleWrite } = await import('../pages/settings/sample.js');
  const { setWriter } = await import('../write.js');
  setWriter(sampleWrite);
  const names = ['Shopify Plus subscription and point of sale hardware lease (annual contract, billed monthly)', 'Rent', 'QuickBooksOnlineAdvancedWithPayrollAndTimeTrackingAddOn'];
  const items = Array.from({ length: 40 }, (_, i) => ({ name: names[i % 3] + ' ' + (i + 1), category: 'software', kind: i % 2 ? 'monthly' : 'weekly', amount: i === 0 ? 98765432.1 : i * 137 + 1, start_date: i % 4 ? '2026-01-01' : null }));
  await sampleWrite('expenses.save', { act: NL, items });
  look(true, '?s=costs'); const root = new El('div');
  const stop = V.renderV7(root, { brand: brand(NL) });
  await settle();
  const t = root.textContent;
  assert.ok(t.includes('$98,765,432.10 every week'), 'thousands marks on a huge amount: ' + t.slice(t.indexOf('Fixed costs', 400), t.indexOf('Fixed costs', 400) + 300));
  assert.ok(!t.includes('From null') && !/\bnull\b|undefined|NaN/.test(t), 'no null on screen');
  assert.ok(t.includes('40 of 60 lines'));
  assert.ok(V.amountText({ kind: 'monthly', amount: 1200 }).startsWith('$1,200 '), V.amountText({ kind: 'monthly', amount: 1200 }));
  assert.equal(V.runsText({ start_date: null }), 'Since it was added');
  await sampleWrite('expenses.save', { act: NL, items: [] });
  stop();
  const root2 = new El('div'); const stop2 = V.renderV7(root2, { brand: brand(NL) }); await settle();
  assert.ok(root2.textContent.includes('No fixed costs yet'), 'zero lines draw the empty state');
  stop2(); delete globalThis.location;
});

done('settings-v7');
