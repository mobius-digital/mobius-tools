// node tests/profile-v7.mjs (from profit/v6). Profile in the new look (pages/profile/v7.js, v7-style.js): the one
// question at the top with an answer line drawn from the data; the cards in order (how the app reaches you, what each
// kind sends, on this device, your saved columns); Off is a fourth choice and sends the old look's writes (me.delivery,
// then me.prefs morning_dm false); a cell makes the preset Custom; saved columns list with Remove and Undo; the states
// (error, no access, empty, loading) draw; the old look is unchanged and only isV7() reaches v7.js; CSS scoped.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), the kit parts and the page (the email-v7 test's) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => { cls.add(c); this.attrs.class = ((this.attrs.class || '') + ' ' + c).trim(); }, remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  replaceWith(n) { const p = this.parent; if (!p) return; p.children = p.children.map(c => (c === this ? n : c)); n.parent = p; this.parent = null; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this, ...e }); }
  click() { return this.fire('click'); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
  setPointerCapture() {}
  get clientWidth() { return 680; } get offsetWidth() { return 80; } get offsetLeft() { return 0; }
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
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null, querySelector: () => null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
const MEM = new Map(); globalThis.localStorage = { getItem: k => (MEM.has(k) ? MEM.get(k) : null), setItem: (k, v) => MEM.set(k, String(v)), removeItem: k => MEM.delete(k) };
globalThis.window = globalThis; globalThis.innerWidth = 1440; globalThis.innerHeight = 900; const WL = {}; globalThis.addEventListener = (t, f) => { (WL[t] = WL[t] || []).push(f); }; globalThis.removeEventListener = (t, f) => { WL[t] = (WL[t] || []).filter(x => x !== f); }; globalThis.dispatchEvent = e => { (WL[e.type] || []).slice().forEach(f => f(e)); return true; };

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'profile');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const { APP_NAME, LS } = await import('../config.js');
localStorage.setItem(LS.email, 'anon');
const { setWriter } = await import('../write.js');
const { saveSetting } = await import('../data.js');
const S = await import('../pages/profile/sample.js');
const V = await import('../pages/profile/v7.js');
const { PF7_CSS } = await import('../pages/profile/v7-style.js');
const { isV7 } = await import('../look.js');
const look = (on, extra = '') => { globalThis.location = { search: (on ? '?v7=1' : '?v7=0') + extra, hash: '#/', pathname: '/', href: 'http://x/' + (on ? '?v7=1' : '') + extra, reload() {} }; };
const tick = () => new Promise(r => setTimeout(r, 15));
const all = (root, sel) => root.querySelectorAll(sel);
const one = (root, sel) => root.querySelector(sel);
const byText = (root, sel, t) => all(root, sel).find(x => x.textContent.includes(t));

function render(d) {
  const root = new El('div'); const head = [];
  V.profileV7(root, { setHead: x => head.push(x), brand: null, route: {} }, d);
  return { root, head };
}
const data = () => { const dl = S.sampleDelivery(); return { delivery: { ...dl, preview: false }, power: false, canPower: false, morning: true }; };

await ok('wiring: only the new look reaches v7.js; the old draw stays as it was', () => {
  const ix = src('index.js');
  assert.match(ix, /import \{ isV7 \} from '\.\.\/\.\.\/look\.js';/);
  assert.match(ix, /function draw\(el, ctx, d\) \{\r?\n  if \(isV7\(\)\) \{ profileV7\(el, ctx, d\); return; \}\r?\n  css\(\);/);
  look(true); assert.equal(isV7(), true); look(false); assert.equal(isV7(), false);
});

await ok('the one question, large at the top, then an answer line from the data and who you are', () => {
  look(true); S.resetProfileSample();
  const { root, head } = render(data());
  assert.equal(head[0].title, 'Profile'); assert.equal(head[0].hideTitle, true); assert.equal(head[0].sub, undefined);
  const q = one(root, '.pf7-q');
  assert.equal(q.tagName, 'H2'); assert.equal(q.textContent, 'How should ' + APP_NAME + ' reach you?');
  /* automations off (the sample): one truth, nothing is sent until they are on */
  assert.equal(one(root, '.pf7-say').textContent, 'Urgent alerts and a morning brief will reach you by Slack DM once automations are on. Until then nothing leaves ' + APP_NAME + '. The bell still has every item.');
  assert.ok(!all(root, '.pf7-note').some(n => /Dec 5|copies are coming soon|Automations are off/i.test(n.textContent)), 'no second story about sending');
  assert.match(one(root, '.pf7-who').textContent, /Sam|Signed in/);
});

await ok('cards top to bottom, with plain titles; the kinds table beside device and columns', () => {
  look(true); S.resetProfileSample();
  const { root } = render(data());
  const titles = all(root, '.l7-card').map(c => one(c, 'h2').textContent);
  assert.equal(V.TITLES.kinds, 'Alert types');
  assert.deepEqual(titles, [V.TITLES.reach, V.TITLES.kinds, V.TITLES.device, V.TITLES.cols]);
  assert.ok(one(root, '.pf7-kinds').className.includes('pf7-w7'));
  assert.ok(one(root, '.pf7-side').className.includes('pf7-w5'));
});

await ok('alerts table: one header row, a check per ready channel, Always in the app as one caption; no dead Email or Phone cells', () => {
  look(true); S.resetProfileSample();
  const { root } = render(data());
  const t = one(root, '.pf7-kt');
  assert.equal(t.tagName, 'TABLE');
  assert.deepEqual(all(one(t, 'thead'), 'th').map(x => x.textContent), ['Alert', 'Slack']);
  assert.equal(one(t, 'caption').textContent, 'Always in ' + APP_NAME);
  const rows = all(t, '.pf7-k');
  assert.equal(rows.length, 14);
  assert.equal(all(t, '.pf7-cell').length, 14);
  assert.ok(!/Email|Phone/.test(t.textContent));
  assert.equal(all(root, '.pf7-sw').length, 0, 'no morning brief switch: the presets decide it');
});

await ok('presets: three plus Off as radios, the saved one checked; three channel pills, Always in the app as a plain label, reasons visible', () => {
  look(true); S.resetProfileSample();
  const { root } = render(data());
  const ch = all(root, '.pf7-choice');
  assert.deepEqual(ch.map(b => b.getAttribute('data-id')), ['only_urgent', 'urgent_brief', 'everything', 'off']);
  assert.deepEqual(ch.map(b => b.getAttribute('aria-checked')), ['false', 'true', 'false', 'false']);
  assert.equal(one(root, '.pf7-choices').getAttribute('role'), 'radiogroup');
  const pills = all(one(root, '.pf7-reach'), '.pf7-pill');
  assert.deepEqual(pills.map(p => p.textContent.replace('Not ready', '')), ['Slack DM', 'Email', 'Phone']);
  assert.equal(pills[0].getAttribute('aria-pressed'), 'true');
  assert.equal(pills[1].getAttribute('aria-disabled'), 'true');
  assert.equal(one(root, '.pf7-always').textContent, 'Always in ' + APP_NAME);
  assert.ok(byText(one(root, '.pf7-reach'), '.pf7-note', 'Email starts when the product mailbox is set up. Phone is coming soon.'));
  assert.ok(!byText(one(root, '.pf7-reach'), '.pf7-note', 'Email: Saved'));
  assert.match(byText(root, '.pf7-choice', 'Everything').textContent, /Includes the morning brief\./);
  assert.ok(!/Includes the morning brief/.test(byText(root, '.pf7-choice', 'Only urgent').textContent));
  assert.equal(one(root, '.pf7-power').textContent, 'Not sending yet: automations are off. The workspace owner switches them on.');
  assert.ok(!one(root, '.pf7-custom'), 'no Custom line when nothing below changed');
});

await ok('Off sends me.delivery then me.prefs morning_dm false; the page and the answer line say Off', async () => {
  look(true); S.resetProfileSample();
  const sent = []; setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  const { root } = render(data());
  await byText(root, '.pf7-choice', 'Off').click(); await tick(); await tick(); await tick();
  setWriter(null);
  assert.deepEqual(sent.map(x => x.name), ['me.delivery', 'me.prefs']);
  assert.deepEqual(sent[0].body, { notify: { channels: { slack_dm: false, email: false, push: false } } });
  assert.deepEqual(sent[1].body, { morning_dm: false });
  assert.equal(byText(root, '.pf7-choice', 'Off').getAttribute('aria-checked'), 'true');
  assert.equal(one(one(root, '.pf7-kinds'), '.l7-ans').textContent, 'Off. Pick a preset above to choose kinds.');
  assert.ok(!/becomes Custom/.test(one(root, '.pf7-kinds').textContent));
  assert.match(one(root, '.pf7-say').textContent, /^Nothing leaves .+\. Everything waits in the bell\.$/);
  assert.match(one(root, '.pf7-status').textContent, /^Saved/);
  assert.ok(!one(root, '.pf7-power'), 'no automations notice under Off: it would argue with the choice');
  const cellOff = one(root, '.pf7-cell');
  assert.match(cellOff.getAttribute('aria-label'), /Off\. Pick a preset above to choose kinds\.$/);
  await cellOff.click();
  assert.equal(one(root, '.pf7-status').textContent, 'Off. Pick a preset above to choose kinds.');
});

await ok('Off is not a trap: a preset picked after Off turns the channels back on and says so to the server', async () => {
  look(true); S.resetProfileSample();
  const N = await import('../pages/profile/notify.js');
  const cat = S.sampleDelivery().catalog.types;
  const off = N.applyOff({ preset: 'urgent_brief', channels: { slack_dm: true }, types: {} }, cat);
  let pk = N.pickPreset(off, cat, 'only_urgent', null);
  assert.equal(pk.next.channels.slack_dm, true); assert.equal(pk.next.types.spend_high.slack_dm, true);
  assert.deepEqual(pk.body, { notify: { preset: 'only_urgent', channels: { slack_dm: true, email: false, push: false } } });
  pk = N.pickPreset({ preset: 'everything', channels: { slack_dm: true }, types: {} }, cat, 'only_urgent', null);
  assert.deepEqual(pk.body, { notify: { preset: 'only_urgent' } }, 'not Off: the old body');
  const sent = []; setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  const { root } = render(data());
  await byText(root, '.pf7-choice', 'Off').click(); await tick(); await tick();
  sent.length = 0;
  await byText(root, '.pf7-choice', 'Only urgent').click(); await tick(); await tick();
  setWriter(null);
  assert.deepEqual(sent[0], { name: 'me.delivery', body: { notify: { preset: 'only_urgent', channels: { slack_dm: true, email: false, push: false } } } });
  assert.equal(byText(root, '.pf7-choice', 'Only urgent').getAttribute('aria-checked'), 'true');
  assert.equal(byText(root, '.pf7-choice', 'Off').getAttribute('aria-checked'), 'false');
  assert.equal(all(one(root, '.pf7-reach'), '.pf7-pill')[0].getAttribute('aria-pressed'), 'true');
});

await ok('the presets decide the morning brief; Slack DM back on after Off says which preset came back', async () => {
  look(true); S.resetProfileSample();
  const sent = []; setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  const { root } = render(data());
  const picked = () => all(root, '.pf7-choice').find(b => b.getAttribute('aria-checked') === 'true').getAttribute('data-id');
  await byText(root, '.pf7-choice', 'Only urgent').click(); await tick(); await tick();
  assert.deepEqual(sent.map(x => x.body), [{ notify: { preset: 'only_urgent' } }, { morning_dm: false }]);
  assert.match(one(root, '.pf7-say').textContent, /^Urgent alerts will reach you/);
  sent.length = 0;
  await byText(root, '.pf7-choice', 'Everything').click(); await tick(); await tick();
  assert.deepEqual(sent.map(x => x.body), [{ notify: { preset: 'everything' } }, { morning_dm: true }]);
  assert.ok(!one(root, '.pf7-custom'));
  /* Off, then the Slack DM chip: the last preset comes back, and the status says so */
  await byText(root, '.pf7-choice', 'Off').click(); await tick(); await tick();
  await all(one(root, '.pf7-reach'), '.pf7-pill')[0].click(); await tick(); await tick();
  setWriter(null);
  assert.equal(picked(), 'everything');
  assert.match(one(root, '.pf7-status').textContent, /^Slack DM is on again with "Everything that needs me"\./);
});

await ok('Slack DM off and on again brings back the custom picks', async () => {
  look(true); S.resetProfileSample();
  setWriter(async () => ({ ok: true }));
  const { root } = render(data());
  const row = id => all(root, '.pf7-k').find(r => r.getAttribute('data-type') === id);
  await one(row('ad_calls'), '.pf7-cell').click(); await tick();
  assert.equal(one(row('ad_calls'), '.pf7-cell').getAttribute('aria-checked'), 'true');
  const slack = () => all(one(root, '.pf7-reach'), '.pf7-pill')[0];
  await slack().click(); await tick(); await tick();
  assert.equal(one(row('ad_calls'), '.pf7-cell').getAttribute('aria-checked'), 'false');
  await slack().click(); await tick(); await tick();
  setWriter(null);
  assert.equal(one(row('ad_calls'), '.pf7-cell').getAttribute('aria-checked'), 'true');
  assert.equal(one(row('spend_high'), '.pf7-cell').getAttribute('aria-checked'), 'true');
  assert.ok(one(root, '.pf7-custom'));
  assert.match(one(root, '.pf7-status').textContent, /your custom picks/);
});

await ok('one toast at a time: a second Remove replaces the first toast', async () => {
  look(true);
  saveSetting('table:t1:cols', ['a']); saveSetting('table:t2:cols', ['a']);
  const c = V.columnsCard();
  const rm = () => all(c, '.l7-btn').find(b => /^Remove /.test(b.getAttribute('aria-label') || ''));
  await rm().click(); await rm().click();
  const live = document.body.all(x => x.className.split(' ').includes('l7-toast') && !x.className.split(' ').includes('out'));
  assert.equal(live.length, 1);
  saveSetting('table:t1:cols', null); saveSetting('table:t2:cols', null);
});

await ok('a cell makes the preset Custom and sends only that kind', async () => {
  look(true); S.resetProfileSample();
  const sent = []; setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  const { root } = render(data());
  const row = all(root, '.pf7-k').find(r => r.getAttribute('data-type') === 'spend_high');
  await one(row, '.pf7-cell').click(); await tick();
  setWriter(null);
  assert.deepEqual(sent, [{ name: 'me.delivery', body: { notify: { preset: 'custom', types: { spend_high: { slack_dm: false, email: false, push: false } } } } }]);
  assert.ok(one(root, '.pf7-custom'));
});

await ok('unticking every kind says nothing leaves the app, not that the picks reach Slack', async () => {
  look(true); S.resetProfileSample();
  setWriter(async () => ({ ok: true }));
  const { root } = render(data());
  for (const c of all(root, '.pf7-cell')) if (c.getAttribute('aria-checked') === 'true') { await c.click(); await tick(); }
  setWriter(null);
  assert.equal(all(root, '.pf7-cell').filter(c => c.getAttribute('aria-checked') === 'true').length, 0);
  assert.equal(one(root, '.pf7-say').textContent, 'No kinds picked, so nothing leaves ' + APP_NAME + '. The bell still has every item.');
});

await ok('the top bar Data only / Suggestions switch redraws the page Suggestions control (one value)', async () => {
  look(true); S.resetProfileSample();
  const M = await import('../modes.js');
  M.setMode('rules');
  const { root } = render(data());
  const picked = () => one(root, '.pf7-device').all(x => x.getAttribute('role') === 'radiogroup' && x.getAttribute('aria-label') === 'Suggestions')[0].all(b => b.getAttribute('aria-checked') === 'true')[0].getAttribute('data-id');
  assert.equal(picked(), 'on', 'Suggestions on, as in the top bar (audit 12-06)');
  assert.equal(one(root, '.pf7-device').all(x => x.getAttribute('role') === 'radiogroup' && x.getAttribute('aria-label') === 'AI notes')[0].all(b => b.getAttribute('aria-checked') === 'true')[0].getAttribute('data-id'), 'rules', 'rules only');
  M.setMode('data');   /* what the top bar's Data only button calls */
  assert.equal(picked(), 'data');
  assert.match(one(root, '.pf7-device').textContent, /Numbers against the goal\. No suggestions\./);
  M.setMode(null);
});

await ok('a failed save puts the choice back and says so as an alert', async () => {
  look(true); S.resetProfileSample();
  setWriter(async () => { throw new Error('delivery is down'); });
  const d = data(); const { root } = render(d);
  /* the sample world answers in the tab even when the writer throws first: bellWrite throws, so nothing is applied */
  await byText(root, '.pf7-choice', 'Everything').click(); await tick();
  setWriter(null);
  const st = one(root, '.pf7-status');
  assert.match(st.textContent, /^Not saved: delivery is down/);
  assert.equal(st.getAttribute('role'), 'alert');
  assert.equal(byText(root, '.pf7-choice', 'Only urgent +').getAttribute('aria-checked'), 'true');
});

await ok('saved columns: listed with Remove; Remove takes it away and Undo puts it back', async () => {
  look(true); S.resetProfileSample();
  saveSetting('table:ads.meta.campaigns:cols', ['spend', 'roas', 'cpa']);
  const c = V.columnsCard();
  assert.equal(all(c, '.pf7-c').length, 1);
  assert.match(one(c, '.pf7-c').textContent, /Ads, meta, campaigns.*3 columns/);
  const rm = all(c, '.l7-btn').find(b => /^Remove /.test(b.getAttribute('aria-label') || ''));
  assert.equal(rm.getAttribute('aria-label'), 'Remove Ads, meta, campaigns');
  await rm.click();
  assert.equal(all(c, '.pf7-c').length, 0);
  assert.ok(one(c, '.l7-sbox'));
  const toast = document.body.all(x => x.className.split(' ').includes('l7-toast')).pop();
  await byText(toast, '.l7-btn', 'Undo').click();
  assert.equal(all(c, '.pf7-c').length, 1);
  saveSetting('table:ads.meta.campaigns:cols', null);
  assert.equal(all(V.columnsCard({ preview: true }), '.l7-btn').length, 0);
});

await ok('many saved sets: the first six show, with the count and Show all', async () => {
  look(true);
  for (let i = 0; i < 9; i++) saveSetting('table:t' + i + ':cols', ['a']);
  const c = V.columnsCard();
  assert.equal(one(c, '.pf7-count').textContent, '9 saved sets');
  assert.equal(all(c, '.pf7-c').length, 6);
  await byText(c, '.l7-btn', 'Show all 9').click();
  assert.equal(all(c, '.pf7-c').length, 9);
  for (let i = 0; i < 9; i++) saveSetting('table:t' + i + ':cols', null);
});

await ok('arrow keys move focus along the presets and save nothing (Space or Enter picks)', async () => {
  look(true); S.resetProfileSample();
  const sent = []; setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  const { root } = render(data());
  const first = all(root, '.pf7-choice')[1];
  for (let i = 0; i < 3; i++) await first.fire('keydown', { key: 'ArrowRight' });
  await tick();
  assert.equal(sent.length, 0);
  setWriter(null);
});

await ok('states: error with Retry, the client page in See as client, a server without the list, loading', () => {
  look(true); S.resetProfileSample();
  let { root } = render({ delivery: null, error: new Error('down') });
  assert.ok(one(root, '.l7-sbox').className.includes('error')); assert.ok(byText(root, '.l7-btn', 'Retry'));
  assert.match(one(root, '.pf7-say').textContent, /did not load/);
  ({ root } = render({ delivery: { ok: true, notify: {} }, morning: null }));
  assert.ok(one(root, '.l7-sbox').className.includes('empty'));
  look(true, '&state=noaccess'); ({ root } = render(data()));
  assert.ok(one(root, '.l7-sbox').className.includes('noaccess'));
  look(true, '&state=loading'); ({ root } = render(data()));
  assert.equal(all(root, '.l7-skel').length, 2);
  look(true);
});

await ok('answer line: every preset, Off, a client, See as client', () => {
  const cat = S.sampleDelivery().catalog;
  const st = p => ({ preset: p, channels: { slack_dm: true, email: false, push: false }, types: {} });
  assert.equal(V.answerLine(st('everything'), cat), 'Everything that needs you reaches you by Slack DM. The bell still has every item.');
  assert.match(V.answerLine(st('only_urgent'), cat, { power: false }), /^Urgent alerts will reach you by Slack DM once automations are on\./);
  assert.match(V.answerLine({ preset: 'urgent_brief', channels: {}, types: {} }, cat), /^Nothing leaves .+ Everything waits in the bell\./);
  assert.match(V.answerLine(st('urgent_brief'), cat, { client: true }), /Every item still shows here\./);
  assert.equal(V.reasonOf({ name: 'Email', note: 'Saved. Email starts when the product mailbox is set up.' }), 'Email starts when the product mailbox is set up.');
  assert.equal(V.reasonOf({ name: 'Phone', note: 'Coming soon' }), 'Phone is coming soon.');
  assert.match(V.answerLine(st('urgent_brief'), cat, { preview: true }), /read only/);
});

await ok('CSS: every rule scoped under .l7.pf7, tokens only, no em dashes anywhere in the page files', () => {
  const css = PF7_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = css.split('}').map(r => r.trim()).filter(r => r && !r.startsWith('@')).map(r => r.replace(/^@media[^{]*\{/, '').trim());
  for (const r of rules) { const sel = r.split('{')[0].trim(); if (!sel) continue; for (const s of sel.split(',')) assert.match(s.trim(), /^\.l7\.pf7(\s|\.|$|:|>)/, 'unscoped: ' + s); }
  assert.doesNotMatch(css, /#[0-9a-f]{6}\b/i, 'no raw hex colors');
  assert.doesNotMatch(css, /font-size:\s*\d/, 'type only from the scale tokens');
  /* idle control borders clear 3:1: --muted, never the kit's --line-strong */
  assert.match(css, /\.pf7-radio \{[^}]*border: 1\.5px solid var\(--muted\)/);
  assert.match(css, /\.pf7-cell i \{[^}]*border: 1\.5px solid var\(--muted\)/);
  /* ember on two things only: the picked preset (card + radio) and the switch */
  const ember = css.split('}').filter(r => r.includes('var(--ember)')).map(r => r.split('{')[0].trim());
  for (const sel of ember) assert.match(sel, /pf7-choice\[aria-checked="true"\]|pf7-radio::after/, 'ember on ' + sel);
  for (const f of ['v7.js', 'v7-style.js']) assert.ok(!src(f).includes(String.fromCharCode(8212)), 'em dash in ' + f);
  assert.doesNotMatch(strip(src('v7.js')), /purple|--email|--meta\b/);
});

await ok('writes are the old look\'s own: v7.js reuses index.js saves and adds no new write name', () => {
  const s = strip(src('v7.js'));
  assert.match(s, /import \{ saveAccount, saveOff, saveChannel, saveMorning, channelsBeforeOff \} from '\.\/index\.js';/);
  assert.doesNotMatch(s, /bellWrite|fetch\(|write\(/);
  assert.doesNotMatch(s, /\balert\(|\bconfirm\(|\bprompt\(/);
});

done('profile-v7.mjs');
