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
  assert.deepEqual(T.menuPresets('7d'), ['today', 'yesterday', '7d', 'last-week', '30d', 'mtd', 'last-month']);
  assert.deepEqual(T.menuPresets('90d'), ['today', 'yesterday', '7d', 'last-week', '30d', '90d', 'mtd', 'last-month'], 'a saved 90 days is still in the list, after Last 30 days');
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
  assert.deepEqual(labels.slice(0, 8), ['Today', 'Yesterday', 'Last 7 days', 'Last week', 'Last 30 days', 'Month to date', 'Last month', 'Pick dates…']);
  assert.ok(labels.includes('The period before') && labels.includes('Same days last year'), 'Compare to sits in the same menu');
  assert.equal(pop.byClass('tbm-h').map(words)[0], 'Compare to');
  await items[4].fire('click');
  await settle();
  assert.equal(W.choice().preset, '30d', 'one click applied Last 30 days');
  W.setChoice({ preset: '7d' });
});

await ok('the kit calendar starts weeks on Monday, so Mon Dec 7 to Sun Dec 13 is one row; keys still move', async () => {
  const { calendar, presetRange } = await import('../kit/dates.js');
  const cal = calendar({ from: '2026-12-07', to: '2026-12-13', months: 1, today: '2026-12-18' });
  const grid = cal.querySelector('table');
  assert.deepEqual(grid.querySelectorAll('th').map(words), ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
  const rows = grid.querySelectorAll('tr').filter(r => r.querySelectorAll('td').length);
  const day = td => (td.byClass('day')[0] || null);
  /* Dec 1 2026 is a Tuesday: one blank before it */
  assert.equal(day(rows[0].querySelectorAll('td')[0]), null, 'one leading blank');
  assert.equal(day(rows[0].querySelectorAll('td')[1]).dataset.d, '2026-12-01');
  const wk = rows.find(r => r.querySelectorAll('td').some(td => day(td) && day(td).dataset.d === '2026-12-07'));
  assert.deepEqual(wk.querySelectorAll('td').map(td => day(td).dataset.d), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'], 'the whole picked week is one row');
  assert.ok(wk.querySelectorAll('td').every(td => /\bin\b/.test(td.className)), 'all seven days read as in the range');
  const body = cal.byClass('cal-m')[0];
  const focused = () => body.byClass('day').find(b => b.getAttribute('tabindex') === '0').dataset.d;
  const key = async (k, d) => body.fire('keydown', { key: k, target: { closest: () => ({ dataset: { d } }) } });
  await key('Home', '2026-12-10'); assert.equal(focused(), '2026-12-07', 'Home goes to Monday');
  await key('End', '2026-12-10'); assert.equal(focused(), '2026-12-13', 'End goes to Sunday');
  await key('ArrowRight', '2026-12-13'); assert.equal(focused(), '2026-12-14', 'right from Sunday wraps to the next Monday');
  await key('ArrowUp', '2026-12-14'); assert.equal(focused(), '2026-12-07');
  await key('PageUp', '2026-12-07'); assert.equal(focused(), '2026-11-07', 'PageUp moves a month and redraws November');
  assert.equal(words(cal.querySelector('caption')), 'November 2026');
  /* the design sheet fallback agrees with window.js on Last week */
  const lw = presetRange('last-week', '2026-12-17');
  assert.equal(lw.from, '2026-12-07'); assert.equal(lw.to, '2026-12-13'); assert.equal(lw.label, 'Last week');
  assert.equal(presetRange('last-week', '2026-12-14').from, '2026-12-07');
  assert.equal(presetRange('last-week', '2026-12-13').from, '2026-11-30');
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
  assert.doesNotMatch(read('shell.js'), /allBrandsMer/, 'the shell no longer reads the War Room check-in');
});

await ok('a brand MER: met, under, no goal, and a plain reason when a brand is not read', () => {
  const b = { id: 'a', slug: 'a', name: 'Alpha' };
  assert.equal(T.stripRow(b, { mer: 3.1, goal: 2.5 }).status, 'met');
  assert.equal(T.stripRow(b, { mer: 2.1, goal: 2.5 }).status, 'under');
  assert.equal(T.stripRow(b, { mer: 2.1, goal: null }).status, 'nogoal');
  const miss = T.stripRow(b, { mer: null, note: 'No ad spend in these dates' });
  assert.equal(miss.status, 'none'); assert.equal(miss.mer, null); assert.equal(miss.note, 'No ad spend in these dates');
  assert.equal(T.stripRow(b, undefined).note, 'Not in the store read for these dates');
  assert.equal(T.stripState([miss]).line, 'Store MER could not be read for these dates.');
  assert.equal(T.stripState([T.stripRow(b, { mer: 3 }), miss]).state, 'some');
  assert.deepEqual(T.merCell(T.stripRow(b, { mer: 3.1, goal: 2.5 })), { text: '3.10x', status: 'met', title: 'Goal 2.50x, on goal' });
  assert.equal(T.merCell(T.stripRow(b, { mer: 2.1, goal: 2.5 })).title, 'Goal 2.50x, under goal');
  assert.equal(T.merCell(miss).text, 'No spend');
  assert.equal(T.merCell(T.stripRow(b, { mer: null, note: 'Store sales not read for these dates' })).text, 'Not read');
  assert.equal(T.merCell(undefined).text, 'Not read');
});

await ok('Cole Dec 7: the caption says what Store MER is and the exact dates of the date button', () => {
  assert.equal(T.merCaption({ label: 'Last 7 days', dates: 'Nov 30 to Dec 6' }, 'all'), 'Store MER = all store sales / all ad spend, for the picked dates (Last 7 days, Nov 30 to Dec 6)');
  assert.equal(T.merCaption({ label: 'Nov 3 to 9', dates: 'Nov 3 to 9' }, 'web'), 'Store MER = online store sales / all ad spend, for the picked dates (Nov 3 to 9)');
  assert.equal(T.stripScope([{ scope: 'web' }]), 'web'); assert.equal(T.stripScope([{ scope: 'web' }, { scope: 'all' }]), 'all');
  for (const x of [T.merCaption({ label: 'Today', dates: 'Dec 7' }, 'all'), T.STRIP_FORMULA.long]) assert.ok(!x.includes(EM));
});

await ok('storeMerAll: two reads for every brand (overview + brands), 5 minutes, never one read per brand', async () => {
  const M = await import('../metrics.js');
  const src = read('metrics.js');
  const body = src.slice(src.indexOf('export async function storeMerAll'), src.indexOf("/* Meta's raw status words"));
  assert.equal((body.match(/\bload\(/g) || []).length, 2, 'exactly two reads');
  assert.match(body, /\/api\/overview\?from=/); assert.match(body, /'\/api\/brands', 'ah'/);
  assert.doesNotMatch(body, /storeMer\(|adSpend\(|google/i, 'no per-brand metric, no Google Ads read');
  assert.equal((body.match(/maxAge: 5 \* 60e3/g) || []).length, 2, 'no 60 second re-read on Today');
  assert.doesNotMatch(read('topbar7.js'), /M\.storeMer\(/, 'never loops storeMer per brand');
  const r = await M.storeMerAll(W.windowFor(null, { preset: '7d' }));
  assert.equal(r.state, 'ok');
  const nl = r.rows.find(x => x.name === 'Northlake Golf');
  assert.equal(+nl.mer.toFixed(2), 3.62); assert.equal(nl.goal, 2.5); assert.equal(nl.scope, 'all');
  assert.equal(await M.storeMerAll(W.windowFor(null, { preset: '7d' }), { cancelled: () => true }), null, 'a cancelled read returns nothing');
});

await ok('brandMers: every brand from the one read, for the date button dates, never $0, null or NaN', async () => {
  const M = await import('../metrics.js');
  W.setChoice({ preset: '7d' });
  const brands = session().brands || [];
  let seenWin = null;
  const M2 = { storeMerAll: (win, o) => { seenWin = win; return M.storeMerAll(win, o); } };
  const r = await T.brandMers({ brands, brand: brands[0], W, M: M2 });
  assert.equal(seenWin.from, W.windowFor(brands[0], W.choice()).from, 'the read follows the picked dates');
  assert.match(r.caption, /^Store MER = all store sales \/ all ad spend, for the picked dates \(Last 7 days, /);
  const nl = Object.values(r.byId).find(x => x.name === 'Northlake Golf');
  assert.equal(T.merCell(nl).text, '3.62x');
  const all = Object.values(r.byId).map(x => T.merCell(x).text).join(' ');
  assert.doesNotMatch(all, /null|undefined|NaN|\$0/);
  W.setChoice({ preset: '30d' });
  await T.brandMers({ brands, brand: brands[0], W, M: M2 });
  assert.equal(seenWin.from, W.windowFor(brands[0], W.choice()).from, 'a new date pick reads the new dates');
  W.setChoice({ preset: '7d' });
  assert.equal(await T.brandMers({ brands, W, M, cancelled: () => true }), null, 'a closed menu drops the read');
});

await ok('Cole Dec 7: no MER strip on screen; Store MER sits in the brand menu, hidden until asked, every time', () => {
  const sh = read('shell.js');
  assert.doesNotMatch(sh, /mstrip|drawStrip|liveStrip/, 'no strip in the frame, no read on a page draw or a date change');
  assert.match(sh, /const mer = \{ on: false, res: null, my: 0 \};/, 'hidden each time the menu opens');
  assert.match(sh, /'Show Store MER'/);
  assert.match(sh, /const team = ss\.role !== 'client' && !ss\.asClient && !!ss\.me/, 'never a client or See as client');
  assert.match(sh, /brandMers\(\{ brands, brand: cur, W: Win, M,/, 'read only on the press, for the date button dates');
  assert.match(sh, /onClose: \(\) => \{ pop = null; mer\.my\+\+;/, 'closing the menu drops a read in flight');
});

await ok('Cole Dec 7 flicker: the bar is drawn in one go, an unchanged redraw is skipped', async () => {
  const sh = read('shell.js');
  assert.match(sh, /^import \* as Win from '\.\/window\.js';\r?$/m, 'window.js is not awaited inside the bar');
  const dc = sh.slice(sh.indexOf('function drawControls7'), sh.indexOf('/** ⋯: Ad sales credit'));
  assert.doesNotMatch(dc, /await|async/, 'the date controls go in the same task as the bar');
  const d7 = sh.slice(sh.indexOf('function drawTop7()'), sh.indexOf('function drawTop7Phone'));
  assert.ok(d7.indexOf('drawControls7(') < d7.indexOf('swap(S.top'), 'the controls are in before the bar is swapped in');
  assert.match(d7, /if \(key === TOP_KEY && S\.top\.firstChild && S\.slot\)/);
  assert.match(d7, /S\.top\.classList\.toggle\('tb-wait', !S\.route\)/, 'before the first frame the bar holds its height, empty');
  assert.match(read('v7-system.css'), /\.top\.tb7\.tb-wait > \* \{ visibility: hidden; \}/);
  assert.ok(d7.indexOf('S.slot, r.top') > 0, 'the page actions sit by the gap, so they never push the right side');
  const { topKey } = await import('../shell.js');
  const base = { route: 'r', ctlIds: ['range'], choice: { preset: '7d' }, head: { sources: [{ id: 'tw', state: 'ok' }] } };
  assert.equal(topKey(base), topKey({ ...base, head: { sources: [{ id: 'tw', state: 'ok', asOf: 5 }], actions: [1] } }), 'a new read time or new actions is the same bar');
  assert.notEqual(topKey(base), topKey({ ...base, choice: { preset: '30d' } }), 'a date pick redraws');
  assert.notEqual(topKey(base), topKey({ ...base, head: { sources: [{ id: 'tw', state: 'behind' }] } }), 'a source falling behind redraws');
});

await ok('Cole Dec 7: Refresh says Refresh with its time, no green dot; Ask has its word; Edit home says what it does', async () => {
  const { refreshWords } = await import('../shell.js');
  assert.equal(refreshWords('9:42 AM', false), 'Refresh data (updated 9:42 AM)');
  assert.equal(refreshWords('9:42 AM', true), 'Refresh data (updated 9:42 AM). Some data is behind');
  const sh = read('shell.js');
  assert.match(sh, /'aria-label': refreshWords\(upd, behind\)/);
  assert.match(sh, /behind \? h\('span', \{ class: 'v7-dot behind'/, 'a dot only when something is behind');
  assert.match(sh, /h\('span', \{ class: 'ask-x', 'aria-hidden': 'true' \}, 'Ask'\)/);
  assert.match(read('pages/home/v7.js'), /tooltip\(b, this\.editing \? 'Done: keep this Home layout' : 'Edit home: move, add or remove the cards on this page'\)/);
});

await ok('the bar: one row with the date button, Compare and ⋯; no store scope chip; no em dashes', () => {
  const sh = read('shell.js'), tb = read('topbar7.js'), css = read('v7-system.css');
  assert.match(sh, /function drawTop7\(\)/);
  assert.match(sh, /if \(isV7\(\)\) return drawTop7\(\);/);
  assert.match(sh, /dateMenuButton\(\{ W: Win, brand, compare: ids\.includes\('compare'\) \}\)/);
  assert.match(sh, /nodes\.push\(compareSwitch\(\{ W: Win, brand \}\)\)/);
  assert.doesNotMatch(sh, /scopeChip|scopeNow|SCOPES/, 'the store scope chip is gone (a brand setting since #556)');
  assert.match(css, /\.top\.tb7 \.tb-c,[\s\S]*?height: 32px/, 'every control is 32px');
  assert.match(css, /@media \(pointer: coarse\)[\s\S]*?inset: -6px -3px/, '44px to the finger on touch');
  for (const s of [tb]) assert.ok(!s.includes(EM));
});

done('topbar-v7');
