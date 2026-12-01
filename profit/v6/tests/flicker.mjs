// node tests/flicker.mjs (from profit/v6). Cole 12-01: "it loads, goes blank, loads, goes blank". One navigation paints
// the skeleton once; a newer answer behind (lx:fresh, kit/cache.js onChange) swaps the page in place: no skeleton, no
// empty frame, no second frame build, and fresh answers that land while a load runs fold into one more update.
// A tiny fake DOM (no jsdom): it records what the page body held after every change.
import assert from 'node:assert/strict';

class Node_ {
  constructor(tag) { this.tagName = String(tag || '').toUpperCase(); this.children = []; this.attrs = {}; this.style = {}; this.dataset = {}; this.className = ''; this.id = ''; this.textContent = ''; this.onChange = null;
    this.classList = { add: (...c) => { this.className = (this.className + ' ' + c.join(' ')).trim(); }, remove: () => {}, toggle: () => {}, contains: c => this.className.split(/\s+/).includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, f) { (this.ls ||= []).push([t, f]); } removeEventListener(t, f) { this.ls = (this.ls || []).filter(x => x[0] !== t || x[1] !== f); }
  fire(t) { for (const [k, f] of [...(this.ls || [])]) if (k === t) f({ type: t, target: this }); }
  contains(n) { return n === this || this.children.some(c => c.contains && c.contains(n)); }
  append(...n) { for (const x of n.flat()) if (x != null && x !== false) this.children.push(typeof x === 'object' ? x : Object.assign(new Node_('#text'), { textContent: String(x) })); if (this.onChange) this.onChange(this); }
  appendChild(n) { this.append(n); return n; }
  replaceChildren(...n) { this.children = []; this.append(...n); }
  querySelector() { return null; } querySelectorAll() { return []; }
  get firstChild() { return this.children[0] || null; }
  get content() { return this._content || (this._content = new Node_("#fragment")); }
  get isSkeleton() { return this.children.some(c => /\bskel\b/.test(c.className || c.attrs.class || '')); }
}
const win = new EventTarget();
Object.assign(win, { scrollY: 0, scrollTo() {}, location: null });
const app = new Node_('div'); app.id = 'app';
globalThis.window = win;
globalThis.location = { hash: '', search: '?sample=1', hostname: '127.0.0.1' };
globalThis.history = { replaceState: (_s, _t, url) => { location.hash = url; } };
globalThis.document = { title: '', createElement: t => new Node_(t), createElementNS: (_ns, t) => new Node_(t), createTextNode: t => Object.assign(new Node_('#text'), { textContent: t }), getElementById: id => (id === 'app' ? app : null), querySelector: () => null, querySelectorAll: () => [], activeElement: null, body: new Node_('body') };
globalThis.BroadcastChannel = undefined;
globalThis.scrollTo = () => {};

const { ok, done, useFixtures } = await import('./_fixtures.mjs');
await useFixtures();
const R = await import('../router.js');

const tick = ms => new Promise(r => setTimeout(r, ms));
let loads = 0, renders = 0, version = 1, slow = 0, fail = false;
const plan = [];   // per load, in order: { ms, fail } (else slow / fail)
const HOME = {
  title: 'Home',
  async load() {
    loads++; const p = plan.shift() || { ms: slow, fail };
    if (p.fail && !p.ms) throw new Error('offline');
    const v = version; if (p.ms) await tick(p.ms);
    if (p.fail) throw new Error('offline');
    return { v };
  },
  render(el, _ctx, data) { renders++; const p = document.createElement('p'); p.textContent = 'v' + data.v; el.append(p); },
};
R._usePage('home/index', HOME);

/* what the page body held after every change: 'blank', 'skeleton' or the page's text */
const seen = [];
const watch = () => { const body = app.children.find(c => c.id === 'content'); if (!body) return null; body.onChange = b => seen.push(!b.children.length ? 'blank' : b.isSkeleton ? 'skeleton' : b.children.map(c => c.textContent).join('')); return body; };

location.hash = '#/brand/northlake-golf/home/index';
const plainFrame = app.replaceChildren.bind(app);
let frames = 0;
app.replaceChildren = (...n) => { frames++; plainFrame(...n); watch(); };
R.start(null);
await tick(30);

await ok('one navigation: the frame is built once and the page drawn once', () => {
  assert.equal(frames, 1, 'frame builds');
  assert.equal(loads, 1); assert.equal(renders, 1);
  assert.equal(seen.at(-1), 'v1');
});

await ok('a newer answer (lx:fresh) swaps the page in place: no blank, no skeleton, no new frame', async () => {
  seen.length = 0; version = 2;
  window.dispatchEvent(new CustomEvent('lx:fresh'));
  await tick(30);
  assert.equal(frames, 1, 'the frame is not rebuilt');
  assert.equal(renders, 2);
  const shown = seen.filter(s => s !== 'blank');
  assert.deepEqual(shown, ['v2']);
  assert.ok(!seen.includes('skeleton'), 'no skeleton on a fresh answer: ' + seen.join(','));
  /* the only empty moment is inside the same synchronous swap (render straight after), never left on screen */
  assert.ok(seen.indexOf('blank') === -1 || seen[seen.indexOf('blank') + 1] === 'v2');
});

await ok('fresh answers in a burst (each read landing on its own) never blank the page, and fold into few redraws', async () => {
  seen.length = 0; slow = 200;
  const r0 = renders;
  for (let i = 0; i < 4; i++) { version = 3 + i; window.dispatchEvent(new CustomEvent('lx:fresh')); await tick(10); }
  await tick(700);
  slow = 0;
  assert.equal(frames, 1, 'the frame is not rebuilt');
  assert.ok(!seen.includes('skeleton'), 'no skeleton: ' + seen.join(','));
  const painted = seen.filter(s => s !== 'blank');
  assert.ok(renders - r0 <= 2, 'at most 2 in place redraws for one burst, got ' + (renders - r0));
  assert.equal(painted.at(-1), 'v6', 'the newest answer wins');
});

await ok('a failed load behind leaves the page as it is', async () => {
  const before = renders; fail = true; seen.length = 0;
  window.dispatchEvent(new CustomEvent('lx:fresh'));
  await tick(30);
  fail = false;
  assert.deepEqual(seen, [], 'nothing on screen changed: ' + seen.join(','));
  assert.equal(renders, before);
});

const body = () => app.children.find(c => c.id === 'content');

/* Fable 12-01: loads overlap. A superseded load must not mark the router idle while a newer one still runs, or the
   next fresh answer cancels that newer page load and (if it fails) leaves the skeleton up for good. */
await ok('two page loads in a row, then a fresh answer that fails: the page still ends drawn, not on the skeleton', async () => {
  version = 10; seen.length = 0;
  plan.push({ ms: 40 }, { ms: 150 }, { ms: 20, fail: true });
  R.refresh();                       // load 1 (superseded)
  await tick(10);
  R.refresh();                       // load 2, the one that counts
  await tick(70);                    // load 1 has finished (dropped); load 2 still running
  window.dispatchEvent(new CustomEvent('lx:fresh'));
  await tick(400);
  assert.equal(plan.length, 0, 'every planned load ran');
  assert.equal(seen.at(-1), 'v10', 'ends on the page, got: ' + seen.join(','));
});

await ok('an update, then a page load, then a fresh answer that fails: the page still ends drawn', async () => {
  version = 20; seen.length = 0;
  plan.push({ ms: 40 }, { ms: 150 }, { ms: 20, fail: true });
  window.dispatchEvent(new CustomEvent('lx:fresh'));   // update
  await tick(10);
  R.refresh();                                         // page load, the one that counts
  await tick(70);                                      // the update finished (dropped); the page load still runs
  window.dispatchEvent(new CustomEvent('lx:fresh'));   // fails
  await tick(400);
  assert.equal(seen.at(-1), 'v20', 'ends on the page, got: ' + seen.join(','));
});

await ok('someone typing in the page: the fresh answer waits until they leave the field, then swaps in', async () => {
  plan.length = 0; version = 30; seen.length = 0;
  const input = document.createElement('input'); body().children.push(input);
  document.activeElement = input;
  const r0 = renders;
  window.dispatchEvent(new CustomEvent('lx:fresh'));
  await tick(30);
  assert.equal(renders, r0, 'no swap while typing');
  assert.ok(body().contains(input), 'the field stays on screen');
  document.activeElement = null;
  body().fire('focusout');
  await tick(30);
  assert.equal(renders, r0 + 1, 'swapped once they left the field');
  assert.equal(seen.at(-1), 'v30');
});

await ok('a page module that failed to import is not kept: it shows an error, and the next visit imports again', async () => {
  plan.length = 0; version = 40;
  const page = await (async () => { let n = 0; return { calls: () => n, fn: async () => { n++; if (n === 1) throw new Error('Failed to fetch dynamically imported module'); return { default: HOME }; } }; })();
  R._setImporter(page.fn);
  const r0 = renders;
  R.refresh();
  await tick(40);
  assert.equal(page.calls(), 1);
  assert.equal(renders, r0, 'nothing drawn from a failed import');
  assert.ok(!seen.length || seen.at(-1) !== 'skeleton', 'not left on the skeleton');
  R.refresh();                       // the next visit (or Try again)
  await tick(40);
  assert.equal(page.calls(), 2, 'imported again, not the kept failure');
  assert.equal(renders, r0 + 1);
  assert.equal(seen.at(-1), 'v40');
});

done('flicker.mjs');
