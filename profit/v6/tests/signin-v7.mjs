// node tests/signin-v7.mjs (from profit/v6). The sign in page in the new look (pages/signin/signin7.js), the old look
// unchanged:
//   1. the switch: ?v7=1, a saved pick, or the first paint's html[data-look="v7"] (the page draws before app.js applies
//      the look); ?v7=0 and nothing saved is the old look;
//   2. both looks draw the same page: the same headings, words, buttons and fields, plain and invite; the new look only
//      adds the glow panel (the one line, said once per width) and the .si7 .l7 root;
//   3. the old look draws no glow panel, no .si7, no .l7, and loads no new look rules;
//   4. the rules: tokens only (no raw colors), every selector under .si7, 44px or more for every control, a phone width.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* a tiny DOM, enough for h(), field(), button() and svgNode() (as tests/overlap-v7.mjs) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null; this.id = '';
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
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  get isConnected() { return true; }
  get parentNode() { return this.parent; }
  get offsetWidth() { return 360; }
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
const html = new El('html');
const head = new El('head');
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }),
  getElementById: id => head.children.find(c => c.id === id) || null,
  body: new El('body'), head, documentElement: html, addEventListener() {}, removeEventListener() {}, activeElement: null, contains: () => false };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.history = { state: null, pushState() {}, replaceState() {}, back() {} };
const LOOK = { v7: '?v7=1&sample=1', v6: '?v7=0&sample=1', none: '?sample=1' };
const look = name => { globalThis.location = { search: LOOK[name], hash: '', pathname: '/v6/', href: 'http://x/v6/' + LOOK[name], reload() {} }; };
look('v6');

const { ok, done } = await import('./_fixtures.mjs');
const page = (await import('../pages/signin/index.js')).default;
const { signinV7 } = await import('../pages/signin/index.js');
const { LEDE, SIDE_LINES } = await import('../pages/signin/model.js');
const S7 = await import('../pages/signin/signin7.js');
const { APP_NAME } = await import('../config.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
const dump = n => (n && n.nodeType === 1 ? n.children.map(dump).join(' ') : n ? n.text || '' : '');
const INVITE = { ok: true, token: 'inv_1', name: 'Pat Lee', email: 'pat@example.com', brands: ['Northlake Golf'] };

async function draw(name, ctx = {}) {
  look(name);
  if (name === 'v6') delete html.dataset.look;
  const el = new El('div');
  await page.render(el, { sample: true, ...ctx });
  const main = el.children[0];
  const text = dump(main);
  const buttons = main.all(n => n.tagName === 'BUTTON').map(b => dump(b).replace(/\s+/g, ' ').trim());
  const inputs = main.all(n => n.tagName === 'INPUT').map(i => i.attrs.name);
  const styles = head.children.map(c => c.id);
  look('v6'); delete html.dataset.look;
  return { main, text, buttons, inputs, styles };
}

await ok('the switch: ?v7=1, or the first paint\'s html flag; ?v7=0 with nothing saved is the old look', () => {
  look('v6'); delete html.dataset.look;
  assert.equal(signinV7(), false);
  look('v7'); assert.equal(signinV7(), true);
  look('none'); assert.equal(signinV7(), true, 'nothing saved: the new look is the default');
  html.dataset.look = 'v7'; assert.equal(signinV7(), true, 'a signed out browser has only the first paint copy');
  delete html.dataset.look; look('v6');
});

await ok('the old look is untouched (drawn first, before any new look): no glow panel, no .si7, no .l7, no new look rules', async () => {
  const a = await draw('v6');
  assert.equal(a.main.className, 'si');
  assert.equal(a.main.all(n => n.has('l7-hero') || n.has('si7-pane') || n.has('plain')).length, 0);
  assert.deepEqual(a.styles, ['lx6-signin']);
  assert.ok(a.text.includes(LEDE));
});

await ok('both looks draw the same page: words, buttons and fields, plain and invite', async () => {
  for (const ctx of [{}, { invite: INVITE }, { message: 'Your sign in ran out. Sign in again to carry on.' }]) {
    const a = await draw('v6', ctx), b = await draw('v7', ctx);
    assert.deepEqual(b.buttons, a.buttons, 'the same buttons, in the same order');
    assert.deepEqual(b.inputs, a.inputs, 'the same fields');
    const card = r => r.main.all(n => n.has('si-card'))[0];
    assert.ok(card(a) && card(b));
    assert.equal(dump(card(b)), dump(card(a)), 'the card says exactly what the old card says');
  }
});

await ok('the new look adds the glow panel with the line, the .si7 .l7 root, and the pill Google button', async () => {
  const b = await draw('v7');
  assert.ok(b.main.has('si') && b.main.has('si7') && b.main.has('l7'));
  const hero = b.main.children[0];
  assert.ok(hero.has('l7-hero'), 'the glow panel comes first');
  assert.ok(dump(hero).includes(LEDE));
  assert.ok(b.main.all(n => n.has('lede') && n.has('plain')).length === 1, 'the card line is marked plain, so a wide screen says it once');
  const inv = await draw('v7', { invite: INVITE });
  assert.equal(inv.main.all(n => n.has('plain')).length, 0, 'an invite keeps its own line in the card at every width');
  assert.ok(b.styles.includes('lx6-signin') && b.styles.includes('lx6-signin7'));
  assert.equal(S7.GOOGLE_SHAPE, 'pill');
  assert.match(read('pages/signin/index.js'), /shape: V \? V\.GOOGLE_SHAPE : 'rectangular'/, 'the old look keeps the rectangle');
});

await ok('the glow panel shows what is inside: a still picture of the app (decoration only) and the three lines', async () => {
  const b = await draw('v7');
  const hero = b.main.children[0];
  const stage = hero.all(n => n.has('si7-stage'))[0];
  assert.ok(stage, 'the picture is there');
  assert.equal(stage.attrs['aria-hidden'], 'true', 'the picture is never read out');
  assert.ok('inert' in stage.attrs, 'nothing in the picture can be focused or pressed');
  assert.equal(stage.all(n => ['BUTTON', 'A', 'INPUT'].includes(n.tagName) || 'tabindex' in n.attrs).length, 0, 'no real controls in the picture');
  for (const part of ['si7-sales', 'si7-mer', 'si7-ai', 'si7-fat']) assert.equal(stage.all(n => n.has(part)).length, 1, part);
  const pic = dump(stage);
  for (const w of ['Store sales', 'MER', 'On goal', 'Apply', 'fatigued']) assert.ok(pic.includes(w), w);
  assert.ok(!/Northlake|Lucky|Dartee|Grunk|Bonk/.test(pic), 'no brand names in the picture');
  assert.equal(SIDE_LINES.length, 3);
  const list = hero.all(n => n.has('si7-list'))[0];
  for (const l of SIDE_LINES) assert.ok(dump(list).includes(l.text), l.text);
  const under = b.main.all(n => n.has('si7-under'));
  assert.equal(under.length, 1, 'the phone gets the three lines under the card');
  assert.equal(b.main.all(n => n.has('si-card'))[0].all(n => n.has('si7-under')).length, 0, 'not inside the card');
  assert.match(S7.CSS, /@media \(min-width:1000px\)\{\.si7 \.si7-under\{display:none\}\}/, 'said once per width');
  assert.match(S7.CSS, /zoom:min\(var\(--zw\),var\(--zh\)\)/, 'the picture shrinks to the room it has');
  assert.doesNotMatch(S7.CSS, /@keyframes|animation/, 'no motion');
});

await ok('the rules: tokens only, every selector under .si7, 44px controls, a phone width', () => {
  const css = S7.CSS;
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, 'no raw colors');
  const sels = [...css.replace(/@media[^{]+\{/g, '').matchAll(/(^|\})\s*([^{}@]+)\{/g)].map(m => m[2].trim()).filter(Boolean);
  assert.ok(sels.length > 20);
  for (const s of sels) for (const one of s.split(',')) assert.match(one.trim(), /^\.si(\.si7|7)/, 'scoped: ' + one);
  assert.match(css, /\.si7 \.si-stack \.btn\{height:48px/);
  assert.match(css, /\.si7 \.inp\{height:48px/);
  assert.match(css, /\.si7 \.si-foot a\{[^}]*min-height:44px/);
  assert.match(css, /@media \(max-width:480px\)/);
  assert.match(css, /font-size:16px/, 'phone inputs never zoom the page');
});

await ok('the words: no product name typed (tests/public.mjs checks the dashes)', () => {
  for (const f of ['pages/signin/signin7.js', 'pages/signin/index.js']) {
    const s = read(f);
    assert.ok(!new RegExp('\\b' + APP_NAME + '\\b').test(s), f + ' types the product name');
  }
});

done('signin-v7');
