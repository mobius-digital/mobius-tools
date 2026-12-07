// node tests/topbar-v7.mjs (from profit/v6). The v7 top bar (topbar7.js, shell drawTop7; Cole Dec 7): a short date
// list where one click applies, "Pick dates…" opens the calendar alone, Compare to at the bottom of the same menu
// with real dates, a Compare switch that remembers its kind, the ⋯ menu (Ad sales credit, the tour, Old look; no Old
// look for a client), and the Store MER strip read live for the page's dates (never the War Room check-in), saying
// plainly when a brand is not read. No em dashes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { useFixtures, ok, done } from './_fixtures.mjs';
const EM = String.fromCharCode(8212);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* a tiny DOM (tests/settings-v7.mjs's) */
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
globalThis.location = { search: '?v7=1&sample=1', hash: '#/brand/all/home', pathname: '/v6/', href: 'http://x/v6/' };
globalThis.history = { state: null, replaceState() {}, pushState() {} };
globalThis.window = globalThis; globalThis.dispatchEvent = () => true; globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
const T = await import('../topbar7.js');
const W = await import('../window.js');
const { saveSetting } = await import('../data.js');
const { session } = await import('../session.js');
const tick = () => new Promise(r => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 60; i++) await tick(); };
const words = n => n.textContent.replace(/\s+/g, ' ').trim();

await ok('the date menu lists a short set of presets, and a saved longer one stays findable', () => {
  assert.deepEqual(T.menuPresets('7d'), ['today', 'yesterday', '7d', '30d', 'mtd', 'last-month']);
  assert.ok(T.menuPresets('90d').includes('90d'), 'a saved 90 days is still in the list');
  assert.deepEqual(T.menuPresets('custom'), T.SHORT_PRESETS, 'a picked range shows on Pick dates, not as a preset');
});

await ok('Compare to: the period before and the same days last year, each with its real dates', () => {
  const win = W.windowFor(null, { preset: '7d' }, Date.parse('2026-12-07T15:00:00Z'));
  const rows = T.compareOptions(win, 'previous', W.compareWindow);
  assert.deepEqual(rows.map(r => r.id), ['previous', 'year']);
  assert.equal(rows[0].label, 'The period before'); assert.equal(rows[0].dates, 'Nov 23 to 29');
  assert.equal(rows[1].label, 'Same days last year'); assert.match(rows[1].dates, /2025/);
  assert.deepEqual(T.compareOptions(win, 'week', W.compareWindow).map(r => r.id), ['previous', 'week', 'year'], 'A week back only while it is the pick');
  const today = W.windowFor(null, { preset: 'today' }, Date.parse('2026-12-07T15:00:00Z'));
  assert.equal(T.compareOptions(today, 'previous', W.compareWindow)[0].label, 'Same hours yesterday');
});

await ok('the Compare switch turns on the kind picked last (The period before when none was)', () => {
  saveSetting(T.LAST_KEY, null);
  assert.equal(T.lastCompare(), 'previous');
  saveSetting(T.LAST_KEY, 'year');
  assert.equal(T.lastCompare(), 'year');
  saveSetting(T.LAST_KEY, 'junk');
  assert.equal(T.lastCompare(), 'previous');
  assert.equal(T.compareWords('none'), 'Off');
  assert.equal(T.compareWords('year', { preset: '7d' }), 'vs the same days last year');
});

await ok('the switch flips compare on and off through window.js and remembers the kind', async () => {
  saveSetting(T.LAST_KEY, 'year');
  W.setChoice({ preset: '7d', compare: 'none' });
  const sw = T.compareSwitch({ W, brand: null });
  assert.equal(sw.getAttribute('role'), 'switch'); assert.equal(sw.getAttribute('aria-checked'), 'false');
  await sw.fire('click');
  assert.equal(W.choice().compare, 'year');
  const sw2 = T.compareSwitch({ W, brand: null });
  assert.equal(sw2.getAttribute('aria-checked'), 'true');
  await sw2.fire('click');
  assert.equal(W.choice().compare, 'none');
  assert.equal(T.lastCompare(), 'year', 'turning it off keeps the kind for next time');
  W.setChoice({ compare: 'previous' }); saveSetting(T.LAST_KEY, 'previous');
});

await ok('the date button: range name and its days, one click on a preset applies and closes', async () => {
  W.setChoice({ preset: '7d' });
  const btn = T.dateMenuButton({ W, brand: null, compare: true });
  assert.ok(btn.className.includes('db'), 'keeps .db (the D key and the tour find it)');
  assert.match(words(btn), /^Last 7 days ?\w{3} \d+ to/);
  await btn.fire('click');
  const pop = document.body.children[document.body.children.length - 1];
  const items = pop.byClass('tbm-i');
  const labels = items.map(i => words(i.querySelector('.tbm-l') || i));
  assert.deepEqual(labels.slice(0, 7), ['Today', 'Yesterday', 'Last 7 days', 'Last 30 days', 'Month to date', 'Last month', 'Pick dates…']);
  assert.ok(labels.includes('The period before') && labels.includes('Same days last year'), 'Compare to sits in the same menu');
  assert.equal(pop.byClass('tbm-h').map(words)[0], 'Compare to');
  await items[3].fire('click');
  await settle();
  assert.equal(W.choice().preset, '30d', 'one click applied Last 30 days');
  W.setChoice({ preset: '7d' });
});

await ok('Pick dates opens the kit calendar alone (no second preset column) and applies a custom range', async () => {
  const { datePicker } = await import('../kit/dates.js');
  let got = null;
  const dp = datePicker({ value: { from: '2026-11-16', to: '2026-11-22' }, presets: [], onApply: v => { got = v; } });
  assert.ok(dp.className.includes('dp-solo'));
  assert.equal(dp.byClass('dp-pre').length, 0);
  assert.ok(read('topbar7.js').includes("W.setChoice({ preset: 'custom', from: v.from, to: v.to })"));
});

await ok('⋯ holds Ad sales credit (Last click marked as the default), the tour and Old look; a client gets no Old look', async () => {
  const Src = await import('../sources.js');
  const anchor = new El('button');
  let tour = 0, old = 0;
  const pop = T.moreMenu(anchor, { Src, onTour: () => tour++, onOldLook: () => old++ });
  const w = words(pop.el);
  assert.match(w, /Ad sales credit/); assert.match(w, /First click/); assert.match(w, /Last click ?Triple Whale’s default/);
  assert.match(w, /Show the tour again/); assert.match(w, /Old look/);
  const tourItem = pop.el.byClass('tbm-i').find(i => words(i) === 'Show the tour again');
  await tourItem.fire('click');
  assert.equal(tour, 1);
  const pc = T.moreMenu(new El('button'), { Src, client: true });
  assert.doesNotMatch(words(pc.el), /Old look/);
  const own = T.moreMenu(new El('button'), { Src, ownModel: true });
  assert.match(words(own.el), /This page always counts this way/);
});

await ok('the strip head names the dates; never a check-in', () => {
  assert.equal(T.stripHead({ label: 'Last 7 days', dates: 'Nov 30 to Dec 6' }), 'Store MER, Last 7 days, Nov 30 to Dec 6');
  assert.equal(T.stripHead({ label: 'Nov 3 to 9', dates: 'Nov 3 to 9' }), 'Store MER, Nov 3 to 9');
  assert.doesNotMatch(T.STRIP_FORMULA.long, /check-in/);
  const sh = read('shell.js');
  assert.doesNotMatch(sh, /allBrandsMer/, 'the shell no longer reads the War Room check-in');
  assert.match(sh, /if \(ev === 'lx:range'\) drawStrip\(\)/, 'a date change redraws the strip');
});

await ok('a strip chip: met, under, no goal, and a plain reason when a brand is not read', () => {
  const b = { id: 'a', slug: 'a', name: 'Alpha' };
  assert.equal(T.stripRow(b, { mer: 3.1, goal: 2.5 }).status, 'met');
  assert.equal(T.stripRow(b, { mer: 2.1, goal: 2.5 }).status, 'under');
  assert.equal(T.stripRow(b, { mer: 2.1, goal: null }).status, 'nogoal');
  const miss = T.stripRow(b, { mer: null, note: 'No ad spend in these dates' });
  assert.equal(miss.status, 'none'); assert.equal(miss.mer, null); assert.equal(miss.note, 'No ad spend in these dates');
  assert.equal(T.stripRow(b, undefined).note, 'Not in the store read for these dates');
  assert.equal(T.stripState([miss]).line, 'Store MER could not be read for these dates.');
  assert.equal(T.stripState([T.stripRow(b, { mer: 3 }), miss]).state, 'some');
});

await ok('one row: only brands with a number, the current brand first, the rest behind +N; the scope said', () => {
  const r = (id, mer, note) => T.stripRow({ id, slug: id, name: id.toUpperCase() }, { mer, note, goal: 2.5, scope: 'all' });
  const rows = [r('a', 3), r('lucky', 3.32), r('df', null, 'No ad spend in these dates'), r('sp', null, 'Store sales not read for these dates'), r('c', 2)];
  const p = T.stripPick(rows, id => id === 'lucky');
  assert.deepEqual(p.shown.map(x => x.id), ['lucky', 'a', 'c']);
  assert.deepEqual(p.noSpend, ['DF']); assert.deepEqual(p.notRead, ['SP']);
  assert.equal(T.fitCount([100, 100, 100], 400), 3, 'all fit: no +N');
  assert.equal(T.fitCount([100, 100, 100, 100], 300, 6, 40), 2, 'room left for the +N chip');
  assert.equal(T.fitCount([100, 100], 0), 2, 'not laid out yet: all');
  assert.equal(T.stripScope([{ scope: 'web' }]), 'web'); assert.equal(T.stripScope([{ scope: 'web' }, { scope: 'all' }]), 'all');
  assert.equal(T.stripHead({ label: 'Last 7 days', dates: 'Dec 1 to 7' }, 'all'), 'Store MER, all store sales, Last 7 days, Dec 1 to 7');
  assert.equal(T.STRIP_LABEL.all, 'Store MER, all store sales');
  assert.equal(T.STRIP_LABEL_SHORT.all, 'MER, all sales', 'the phone keeps the scope, never cut');
  const tb = read('topbar7.js');
  assert.match(tb, /rest\.querySelector\('a'\)\?\.focus\(\)/, 'the +N list takes focus like the other menus');
  assert.ok(tb.indexOf("more.textContent = '+' + items.length") < tb.indexOf('more.offsetWidth'), '+N measured with its widest text');
  assert.match(tb, /list\.clientWidth \|\| 0\) - pad/, 'the list padding is taken off the room');
  const css = read('v7-system.css');
  assert.match(css, /\.mstrip \.ms-list \{[^}]*flex-wrap: nowrap/, 'the row never wraps');
  assert.doesNotMatch(css.slice(css.indexOf('.main > .mstrip')), /\.mstrip \.ms-list \{[^}]*flex-wrap: wrap/);
});

await ok('storeMerAll: two reads for every brand (overview + brands), 5 minutes, never one read per brand', async () => {
  const M = await import('../metrics.js');
  const src = read('metrics.js');
  const body = src.slice(src.indexOf('export async function storeMerAll'), src.indexOf("/* Meta's raw status words"));
  assert.equal((body.match(/\bload\(/g) || []).length, 2, 'exactly two reads');
  assert.match(body, /\/api\/overview\?from=/); assert.match(body, /'\/api\/brands', 'ah'/);
  assert.doesNotMatch(body, /storeMer\(|adSpend\(|google/i, 'no per-brand metric, no Google Ads read');
  assert.equal((body.match(/maxAge: 5 \* 60e3/g) || []).length, 2, 'no 60 second re-read on Today');
  assert.doesNotMatch(read('topbar7.js'), /M\.storeMer\(/, 'the strip never loops storeMer per brand');
  const r = await M.storeMerAll(W.windowFor(null, { preset: '7d' }));
  assert.equal(r.state, 'ok');
  const nl = r.rows.find(x => x.name === 'Northlake Golf');
  assert.equal(+nl.mer.toFixed(2), 3.62); assert.equal(nl.goal, 2.5); assert.equal(nl.scope, 'all');
  assert.equal(await M.storeMerAll(W.windowFor(null, { preset: '7d' }), { cancelled: () => true }), null, 'a cancelled read returns nothing');
});

await ok('the live strip draws every brand from the one read and never shows $0, null or NaN', async () => {
  const M = await import('../metrics.js');
  const el = new El('div');
  W.setChoice({ preset: '7d' });
  await T.liveStrip(el, { brands: session().brands || [], W, M, mine: 1, token: () => 1, hrefOf: s => '#/brand/' + s + '/home', isCurrent: () => false });
  const w = words(el);
  assert.match(w, /^Store MER, all store sales/, 'the row says its sales are all store sales (no online store split in the all-brands read)');
  assert.ok(el.byClass('ms-i').length >= 2);
  assert.doesNotMatch(w, /Not read/, 'brands with no number are left out of the row, never a "Not read" chip');
  assert.match(w, /\d\.\d\dx/);
  assert.doesNotMatch(w, /null|undefined|NaN|\$0/);
  assert.ok(!w.includes(EM));
});

await ok('a strip read is dropped the moment a newer one started (checked inside the read, not after it)', async () => {
  const M = await import('../metrics.js');
  const el = new El('div');
  let calls = 0;
  const M2 = { storeMerAll: (win, o) => { calls++; assert.equal(typeof o.cancelled, 'function'); assert.equal(o.cancelled(), true); return M.storeMerAll(win, o); } };
  await T.liveStrip(el, { brands: session().brands || [], W, M: M2, mine: 1, token: () => 2, hrefOf: s => s, isCurrent: () => false });
  assert.equal(calls, 1); assert.equal(el.children.length, 0);
  assert.match(read('shell.js'), /addEventListener\('lx:fresh', \(\) => drawStrip\(\)\)/, 'a fresh answer behind redraws the strip');
});

await ok('the bar: one row with the date button, Compare and ⋯; no store scope chip; no em dashes', () => {
  const sh = read('shell.js'), tb = read('topbar7.js'), css = read('v7-system.css');
  assert.match(sh, /function drawTop7\(\)/);
  assert.match(sh, /if \(isV7\(\)\) return drawTop7\(\);/);
  assert.match(sh, /dateMenuButton\(\{ W, brand, compare: ids\.includes\('compare'\) \}\)/);
  assert.match(sh, /nodes\.push\(compareSwitch\(\{ W, brand \}\)\)/);
  assert.doesNotMatch(sh, /scopeChip|scopeNow|SCOPES/, 'the store scope chip is gone (a brand setting since #556)');
  assert.match(css, /\.top\.tb7 \.tb-c,[\s\S]*?height: 32px/, 'every control is 32px');
  assert.match(css, /@media \(pointer: coarse\)[\s\S]*?inset: -6px -3px/, '44px to the finger on touch');
  for (const s of [tb]) assert.ok(!s.includes(EM));
});

done('topbar-v7');
