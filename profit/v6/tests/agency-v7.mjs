// node tests/agency-v7.mjs (from profit/v6). Agency settings (pages/settings/agency7.js) drawn for real in the sample
// world: every tab and every sheet renders, none throws, none comes back empty or as "This did not load" (review of #547).
import assert from 'node:assert/strict';
import { useFixtures, ok, done } from './_fixtures.mjs';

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
globalThis.location = { search: '?v7=1&sample=1', hash: '#/agency/all/settings/index', pathname: '/v6/', href: 'http://x/v6/' };
globalThis.history = { state: null, replaceState() {}, pushState() {} };
const A = await import('../pages/settings/agency7.js');
const { TABS } = await import('../pages/settings/agency-model.js');
const { session } = await import('../session.js');
const tick = () => new Promise(r => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 40; i++) await tick(); };
const words = n => n.textContent.replace(/\s+/g, ' ').trim();
const brands = () => session().brands || [];

for (const t of TABS) {
  await ok('tab ' + t.id + ': draws, is not empty, did not fail', async () => {
    const node = await A.AGENCY_PARTS.SECTIONS[t.id]({ fresh: false, brands: brands(), redraw() {} });
    const w = words(node);
    assert.ok(w.length > 40, 'too little on ' + t.id + ': ' + w);
    assert.ok(!/This did not load|undefined|NaN|\bnull\b/.test(w), t.id + ': ' + w.slice(0, 300));
  });
}

await ok('the whole page through renderAgencySettings, each ?s= tab', async () => {
  for (const t of TABS) {
    globalThis.location.hash = '#/agency/all/settings/index?s=' + t.id;
    const root = new El('div');
    const stop = A.renderAgencySettings(root, {});
    await settle();
    const body = root.byClass('st7-body')[0];
    assert.ok(body && body.children.length, 'empty body on ' + t.id);
    assert.ok(!/This did not load/.test(words(body)), t.id + ' failed: ' + words(body).slice(0, 200));
    stop();
  }
});

const lastSheet = () => { const s = document.body.byClass('l7-sheet')[0]; return s ? words(s) : ''; };
await ok('sheets: invite or change a person, add a client login, change or remove a client login', async () => {
  const team = { domain: 'example.com', live: [] };
  A.AGENCY_PARTS.personSheet(null, team, brands(), () => {});
  assert.match(lastSheet(), /Invite someone/);
  A.AGENCY_PARTS.personSheet({ email: 'sam@example.com', viewer: false, brands: [] }, team, brands(), () => {});
  assert.match(lastSheet(), /sam@example\.com[\s\S]*Remove access/);
  A.AGENCY_PARTS.inviteSheet(null, brands(), () => {});
  assert.match(lastSheet(), /Add a client login[\s\S]*Brands they can open/);
  A.AGENCY_PARTS.removeSheet({ name: 'Northlake Golf', people: [{ email: 'owner@example.com', name: 'Jordan', readOnly: true }] }, () => {});
  assert.match(lastSheet(), /Look and approve only[\s\S]*Remove from Northlake Golf/);
});

await ok('the v5 features have a v6 home: senders, quiet jobs, pause a brand, Messages, look and approve, usage by day', async () => {
  const S = A.AGENCY_PARTS.SECTIONS, b = brands();
  const send = words(await S.sending({ brands: b, redraw() {} }));
  assert.match(send, /Who each message comes from[\s\S]*Client daily/);
  assert.match(send, /Quiet jobs[\s\S]*Task reminders/);
  const cl = words(await S.clients({ brands: b, redraw() {} }));
  assert.match(cl, /Running brands[\s\S]*Summit Sticks/);
  assert.ok(!/Harborline/.test(cl), 'no demo brand to pause');
  assert.match(words(await S.messages({})), /Every message .* sends[\s\S]*Client daily update/);
  const ai = await S.ai({ redraw() {} });
  assert.equal(ai.byClass('ag8-bars')[0].children.length, 30, 'one bar per day');
});

done('agency-v7');
process.exit(process.exitCode || 0);
