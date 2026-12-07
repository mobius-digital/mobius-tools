// node tests/ask-v7.mjs (from profit/v6). The Ask panel in the new look (pages/ask/ask7.js), the old look unchanged:
//   1. the new look panel is the same panel (the same head, context, suggestions, composer, buttons) with the classes
//      ask7 and l7, and its rules load once, after the folder's own;
//   2. the old look panel has neither class and never loads the new look rules;
//   3. the rules: tokens only (no raw colors), every selector under .ask7 or the new look's html, 44px or more for
//      every control, the page makes room for the floating card on a wide screen, a phone sheet, reduced motion.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* a tiny DOM (as tests/signin-v7.mjs) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null; this.id = ''; this.hidden = false;
    const cls = new Set(); this.classList = { add: (...c) => c.forEach(x => cls.add(x)), remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  appendChild(c) { this.append(c); return c; }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() {}
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  dispatchEvent() { return true; }
  focus() {}
  contains() { return false; }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  get isConnected() { return true; }
  get scrollHeight() { return 0; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get content() { return { firstChild: new El('svg') }; }
  get className() { return this.attrs.class || ''; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  has(cls) { return (this.attrs.class || '').split(' ').includes(cls); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}
const html = new El('html'), head = new El('head'), body = new El('body');
body.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }),
  getElementById: id => head.children.find(c => c.id === id) || null, querySelector: () => null,
  body, head, documentElement: html, addEventListener() {}, removeEventListener() {}, activeElement: null, contains: () => false };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {}; globalThis.dispatchEvent = () => true;
globalThis.window = globalThis;
globalThis.history = { state: null, pushState() {}, replaceState() {}, back() {} };
const LOOK = { v7: '?v7=1&sample=1', v6: '?v7=0&sample=1' };
const look = name => { globalThis.location = { search: LOOK[name], hash: '#/northlake-golf/home', pathname: '/v6/', href: 'http://x/v6/' + LOOK[name] + '#/northlake-golf/home', reload() {} }; };
look('v6');

const { ok, done, useFixtures } = await import('./_fixtures.mjs');
const { APP_NAME } = await import('../config.js');
const A7 = await import('../pages/ask/ask7.js');
const { PANEL_W, DOCK_MIN } = await import('../pages/ask/styles.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
const dump = n => (n && n.nodeType === 1 ? n.children.map(dump).join(' ') : n ? n.text || '' : '');
const shape = n => (n && n.nodeType === 1 ? n.tagName + '(' + n.children.map(shape).join(',') + ')' : '');
await useFixtures();

/* a fresh copy of the panel module per look (the panel is built once per page load) */
let copy = 0;
async function panelIn(name) {
  look(name);
  const P = await import('../pages/ask/panel.js?look=' + name + (++copy));
  P.mountAsk();
  const p = P.openAsk();
  if (P.loadLook7 && name === 'v7') await P.loadLook7();
  look('v6');
  return p.el;
}

await ok('the old look: no ask7, no l7, and the new look rules never load', async () => {
  const el = await panelIn('v6');
  assert.equal(el.className, 'ask-panel');
  assert.equal(head.children.filter(c => c.id === 'ask-panel-v7').length, 0);
  assert.equal(head.children.filter(c => c.id === 'ask-panel').length, 1);
});

await ok('the new look: the same panel with ask7 and l7, its rules after the folder\'s own', async () => {
  const a = await panelIn('v6'), b = await panelIn('v7');
  assert.equal(b.className, 'ask-panel ask7 l7');
  assert.equal(shape(b), shape(a), 'the same parts in the same order');
  assert.equal(dump(b), dump(a), 'the same words');
  const ids = head.children.map(c => c.id);
  assert.ok(ids.indexOf('ask-panel-v7') > ids.indexOf('ask-panel'), 'the new look rules come after, so they win at equal weight');
});

await ok('the rules: tokens only, scoped, 44px controls', () => {
  const css = A7.CSS;
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, 'no raw colors');
  const sels = [...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]+\{/g, '').replace(/@keyframes[^{]+\{[^}]*\{[^}]*\}\s*\}/g, '').matchAll(/(^|\})\s*([^{}@]+)\{/g)].map(m => m[2].trim()).filter(Boolean);
  assert.ok(sels.length > 30);
  for (const s of sels) for (const one of s.split(',')) assert.match(one.trim(), /^(\.ask-panel\.ask7|\.ask7 |:root\[data-look="v7"\] |html\[data-motion="reduced"\] \.ask-panel\.ask7|html\.still \.ask-panel\.ask7)/, 'scoped: ' + one);
  for (const re of [/\.ask7 \.ask-h \.btn\.icon \{ width: 44px; height: 44px/, /\.ask7 \.ask-try \{ min-height: 44px/, /\.ask7 \.ask-card \.btn, \.ask7 \.ask-f \.btn \{ height: 44px/, /\.ask7 \.ask-row \.btn\.ask-send \{[^}]*height: 48px/, /\.ask7 \.ask-in \{ min-height: 48px/, /\.ask7 \.ask-open \{[^}]*min-height: 44px/])
    assert.match(css, re);
});

await ok('the room, the phone sheet and reduced motion', () => {
  const css = A7.CSS;
  assert.ok(css.includes(`@media (min-width: ${DOCK_MIN}px)`));
  assert.ok(css.includes(`:root[data-look="v7"] body.lx-ask-on .main { padding-right: ${PANEL_W + A7.INSET}px; }`), 'the page narrows by the card and its gap');
  assert.match(css, /@media \(max-width: 767px\) \{\s*\.ask-panel\.ask7 \{ top: auto;/);
  assert.match(css, /\.ask7 \.ask-in \{ font-size: 16px; \}/, 'the phone composer never zooms the page');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.ask-panel\.ask7 \{ animation: none; \} \}/);
  assert.match(read('pages/ask/panel.js'), /class: 'ask-panel' \+ \(isV7\(\) \? ' ask7 l7' : ''\)/);
});

await ok('the words: no product name typed (tests/public.mjs checks the dashes)', () => {
  for (const f of ['pages/ask/ask7.js', 'pages/ask/panel.js']) {
    const s = read(f);
    assert.ok(!new RegExp('\\b' + APP_NAME + '\\b').test(s), f + ' types the product name');
  }
});

done('ask-v7');
/* the panel's cross tab channel (data.js) keeps node waiting: the tests are over */
process.exit(process.exitCode || 0);
