// node tests/requests-v7.mjs (from profit/v6). Requests in this app (pages/requests): who an item waits on, what each
// side may do (the team answers and marks done, a client login answers, approves and asks, See as client only looks),
// the conversation shows a changes note once, the answer line, a saved answer shows at once, the page draws in sample
// mode with the right buttons for each reader, and every door that used to open the old app's Requests page
// (Agency > Clients Answer, the bell) now opens this one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';

class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null; this.value = '';
    const cls = new Set(); this.classList = { add: c => { cls.add(c); this.attrs.class = ((this.attrs.class || '') + ' ' + c).trim(); }, remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); }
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
  click() { return this.fire('click'); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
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
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    return sel.split(',').map(x => x.trim()).flatMap(one => one.startsWith('.') ? this.byClass(one.slice(1).split(' ')[0]) : this.all(c => c.tagName === one.toUpperCase()));
  }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, contains: () => true, activeElement: null, querySelector: () => null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.location = { hash: '#/brand/northlake-golf/requests/index', pathname: '/profit/v6/', search: '', href: 'http://x/' };
globalThis.history = { state: null, replaceState(_, __, url) { globalThis.location.hash = '#' + String(url).split('#')[1]; } };

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = await import('../pages/requests/model.js');
const P = await import('../pages/requests/index.js');
const { sampleRequests } = await import('../pages/requests/sample.js');
const { session, setSession } = await import('../session.js');
const { hrefFor, fromRequests } = await import('../bell-model.js');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const TODAY = '2026-11-28';
const items = () => sampleRequests(NL, TODAY).items;
const find = id => items().find(i => i.id === id);
const TEAM = { role: 'owner', realRole: 'owner', asClient: false, me: { name: 'Cole' } };
const VIEWER = { role: 'team', realRole: 'team', asClient: false, me: { name: 'Vi', access: 'viewer' } };
const CLIENT = { role: 'client', realRole: 'client', asClient: false, me: { name: 'Pat' } };
const ASCLIENT = { role: 'client', realRole: 'owner', asClient: true, me: { name: 'Cole' } };

/* ---------- the model ---------- */
await ok('who it waits on: open request and sent-back approval on the team, open approval and ask on the client', () => {
  assert.equal(M.waitsOn(find('rq_s2')), 'us');
  assert.equal(M.waitsOn(find('rq_s5')), 'us');
  assert.equal(M.waitsOn(find('rq_s1')), 'client');
  assert.equal(M.waitsOn(find('rq_s3')), 'client');
  assert.equal(M.waitsOn(find('rq_s4')), 'done');
  assert.equal(M.waitsOn(find('rq_s6')), 'done');
});
await ok('the team answers and marks done; a client login answers and approves; See as client and a viewer only look', () => {
  const ap = find('rq_s1'), rq = find('rq_s2'), dn = find('rq_s6'), okd = find('rq_s4');
  assert.deepEqual(M.canDo(ap, TEAM), { reply: true, decide: false, done: true, reopen: false });
  assert.deepEqual(M.canDo(dn, TEAM), { reply: true, decide: false, done: false, reopen: true });
  assert.equal(M.canDo(okd, TEAM).reopen, false, 'an approved approval is not reopened from here');
  assert.deepEqual(M.canDo(ap, CLIENT), { reply: true, decide: true, done: false, reopen: false });
  assert.equal(M.canDo(rq, CLIENT).decide, false, 'only approvals are decided');
  assert.equal(M.canDo(rq, CLIENT).done, false, 'a client login has no Mark done (the worker refuses it too)');
  assert.deepEqual(M.canDo(ap, ASCLIENT), { reply: false, decide: false, done: false, reopen: false });
  assert.deepEqual(M.canDo(ap, VIEWER), { reply: false, decide: false, done: false, reopen: false });
  assert.equal(M.canAsk(CLIENT), true); assert.equal(M.canAsk(TEAM), false); assert.equal(M.canAsk(ASCLIENT), false);
});
await ok('a changes note shows once in the conversation (the worker also writes it as a reply)', () => {
  const t = M.threadOf(find('rq_s5'));
  assert.equal(t.filter(m => m.text.includes('Dec 18, not Dec 16')).length, 1);
  const bare = { ...find('rq_s5'), thread: [] };
  assert.equal(M.threadOf(bare).at(-1).text, 'Changes: Can the last order date be Dec 18, not Dec 16?');
});
await ok('the answer line, for the team and for the client; nothing reads null or undefined', () => {
  const team = M.requestsModel({ items: items() }, { brandName: 'Northlake Golf', today: TODAY });
  assert.equal(team.answer, '2 things wait on us, the oldest opened 4 days ago. 2 things wait on Northlake Golf.');
  assert.deepEqual(team.items.map(i => i.wait), ['us', 'us', 'client', 'client', 'done', 'done']);
  const cl = M.requestsModel({ items: items() }, { client: true, today: TODAY });
  assert.equal(cl.answer, '2 things wait on you, 1 to approve.');
  assert.equal(M.requestsModel({ items: [] }, { brandName: 'Northlake Golf' }).answer, 'Nothing is open with Northlake Golf.');
  assert.ok(M.requestsModel(null).error, 'no answer is an error, never an empty page');
  assert.doesNotMatch(team.answer + cl.answer, /null|undefined|NaN/);
});
await ok('a saved answer shows at once: reply, approve, ask for changes, done, open again', () => {
  const it = find('rq_s1');
  M.applyLocal(it, 'reply', { text: 'Looks good', team: true, who: 'Cole', at: '2026-11-28T10:00:00Z' });
  assert.equal(it.thread.at(-1).text, 'Looks good');
  M.applyLocal(it, 'decide', { decision: 'changes', text: 'Swap ad 4', at: '2026-11-28T11:00:00Z' });
  assert.equal(it.status, 'changes'); assert.equal(M.waitsOn(it), 'us');
  const rq = find('rq_s2');
  M.applyLocal(rq, 'done'); assert.equal(M.waitsOn(rq), 'done');
  M.applyLocal(rq, 'reopen'); assert.equal(M.waitsOn(rq), 'us');
  const dn = find('rq_s6');
  M.applyLocal(dn, 'reply', { text: 'One more thing', team: false });
  assert.equal(dn.status, 'open', 'a client reply opens a done request again (as the worker does)');
});
await ok('the address of a brand\'s Requests page, and one item in it', () => {
  assert.equal(M.requestsHref('bonk-golf'), '#/brand/bonk-golf/requests/index');
  assert.equal(M.requestsHref('brand_x', 'r 1'), '#/brand/brand_x/requests/index?item=r%201');
});

/* ---------- the page ---------- */
const brand = session().brands.find(b => b.id === NL);
const texts = root => root.all(x => x.tagName === 'BUTTON').map(b => b.textContent.trim());
await ok('the team sees the answer, the list in order, the first thread open, Mark done and a reply box; no Ask the team', () => {
  location.hash = '#/brand/northlake-golf/requests/index';
  const root = new El('div');
  P.draw(root, { brand, session: TEAM }, sampleRequests(NL, TODAY));
  const all = root.textContent;
  assert.match(all, /What is waiting between us and Northlake Golf\?/);
  assert.match(all, /2 things wait on us/);
  const rows = root.byClass('rq7-row');
  assert.equal(rows.length, 4, 'Open shows the 4 open items');
  assert.equal(rows[0].dataset.id === 'rq_s5' || rows[0].dataset.id === 'rq_s2', true, 'waiting for us comes first');
  const b = texts(root);
  assert.ok(b.includes('Mark done') && b.includes('Send'), b.join('|'));
  assert.ok(!b.includes('Ask the team') && !b.includes('Approve'));
  assert.doesNotMatch(all, new RegExp('null|undefined|NaN|' + String.fromCharCode(0x2014)));
});
await ok('the item in the address opens; a client login sees Approve, Ask for changes and Ask the team, never Mark done', () => {
  location.hash = '#/brand/northlake-golf/requests/index?item=rq_s1';
  const root = new El('div');
  P.draw(root, { brand, session: CLIENT }, sampleRequests(NL, TODAY));
  assert.match(root.textContent, /What is waiting between you and the team\?/);
  assert.match(root.byClass('rq7-pane')[0].textContent, /Holiday belt ads, 8 stills/);
  assert.match(root.byClass('rq7-pane')[0].textContent, /The ads, 2 of 8 approved/);
  const b = texts(root);
  for (const want of ['Approve', 'Ask for changes', 'Ask the team', 'Send']) assert.ok(b.includes(want), want + ' in ' + b.join('|'));
  assert.ok(!b.includes('Mark done'));
});
await ok('See as client shows the client\'s page and says it only looks: no buttons that write', () => {
  location.hash = '#/brand/northlake-golf/requests/index?item=rq_s1';
  const root = new El('div');
  P.draw(root, { brand, session: ASCLIENT }, sampleRequests(NL, TODAY));
  const b = texts(root);
  for (const no of ['Approve', 'Send', 'Mark done', 'Ask the team']) assert.ok(!b.includes(no), no);
  assert.match(root.textContent, /See as client only looks/);
});
await ok('Approve in sample mode saves nothing, and the item shows approved at once', async () => {
  location.hash = '#/brand/northlake-golf/requests/index?item=rq_s1';
  const d = sampleRequests(NL, TODAY);
  const root = new El('div');
  P.draw(root, { brand, session: CLIENT }, d);
  const yes = root.all(x => x.tagName === 'BUTTON' && x.textContent.trim() === 'Approve')[0];
  await yes.click();
  await new Promise(r => setTimeout(r, 5));
  assert.equal(d.items.find(i => i.id === 'rq_s1').status, 'approved');
});
await ok('an empty brand says so plainly', () => {
  const root = new El('div');
  P.draw(root, { brand, session: TEAM }, { items: [] });
  assert.match(root.textContent, /No requests/);
  assert.match(root.textContent, /Nothing is open with Northlake Golf/);
});

/* ---------- every door now opens this page ---------- */
await ok('Agency > Clients Answer / Open the thread opens this app\'s Requests page, never the old app', () => {
  const src = strip(fs.readFileSync(path.join(ROOT, 'pages', 'clients', 'clients7.js'), 'utf8'));
  assert.match(src, /const askHref = r => requestsHref\(/);
  assert.doesNotMatch(src, /v5\/#\/brand\/[^'"]*requests/);
});
await ok('the bell sends a client to its Requests page here, with the item', () => {
  const b = { id: 'brand_bonk_golf', slug: 'bonk-golf', name: 'Bonk Golf' };
  assert.equal(hrefFor({ to: 'client-requests', act_id: b.id, item: 'r1', client: true }, [b]), '#/brand/bonk-golf/requests/index?item=r1');
  const rows = fromRequests({ items: [{ id: 'r9', kind: 'approval', status: 'open', title: 'Ads', created_at: '2026-11-27T10:00:00Z' }] }, b, { brands: [b] });
  const all = Object.values(rows).flat();
  assert.ok(all.length && all.every(r => !String(r.btn && r.btn.href).includes('v5/')), JSON.stringify(all.map(r => r.btn)));
});
await ok('the router knows the page and the menu keeps it off the menu (opens by address)', () => {
  const r = strip(fs.readFileSync(path.join(ROOT, 'router.js'), 'utf8'));
  assert.match(r, /BUILT\.add\('requests\/index'\)/);
  const m = fs.readFileSync(path.join(ROOT, 'menu.js'), 'utf8');
  assert.match(m, /L\('requests', 'Requests'/);
});

await ok('a Slack "Open" on a request and the client Updates link open in this app for the team, a client login and nobody signed in (Dec 7 2026)', () => {
  const html = fs.readFileSync(path.join(ROOT, '..', 'index.html'), 'utf8');
  const code = html.match(/<script>(\/\* Dec 6 2026[\s\S]*?)<\/script>/)[1];
  const TEAMLS = { pf_token: 'tok' }, CLIENTLS = { mobius_session: 's', mobius_session_role: 'client' };
  const go = (search, { host = 'mobiuslocus.com', hash = '', ls = TEAMLS } = {}) => {
    let to = null;
    const win = { localStorage: { getItem: k => (k in ls ? ls[k] : null) } };
    new Function('location', 'URLSearchParams', 'window', code)({ search, hash, hostname: host, replace: u => { to = u; } }, URLSearchParams, win);
    return to;
  };
  assert.equal(go('?open=requests&act=brand_bonk_golf'), 'v6/#/brand/brand_bonk_golf/requests/index');
  assert.equal(go('?open=requests&act=all'), 'v6/#/agency/all/clients/index?tab=requests');
  assert.equal(go('?open=adupdates&act=brand_bonk_golf'), 'v6/#/brand/brand_bonk_golf/changes/index');
  assert.equal(go('?open=adupdates'), 'v6/#/brand/all/changes/index', 'no brand: Changes with the brand picker, not Clients');
  assert.equal(go('?open=requests&act=brand_bonk_golf', { ls: CLIENTLS }), 'v6/#/brand/brand_bonk_golf/requests/index', 'a client login goes to v6 too');
  assert.equal(go('?open=adupdates&act=brand_bonk_golf', { ls: CLIENTLS }), 'v6/#/brand/brand_bonk_golf/changes/index');
  assert.equal(go('?open=requests&act=all', { ls: CLIENTLS }), 'v6/#/brand/all/requests/index', 'for a client, all is its own brand, never the agency Clients page');
  assert.equal(go('?open=adupdates', { ls: CLIENTLS }), 'v6/#/brand/all/changes/index');
  assert.equal(go('?open=requests&act=brand_bonk_golf', { ls: {} }), 'v6/#/brand/brand_bonk_golf/requests/index', 'nobody signed in: v6 signs them in and keeps the address');
  assert.equal(go('?open=constructor&act=x'), null, 'only the two names forward, never an Object property');
  assert.equal(go('?open=toString'), null);
  assert.equal(go(''), 'v6/');
  assert.equal(go('?open=reports&act=x'), null, 'other old links stay in the old app');
  assert.equal(go('?plan=abc'), null);
  assert.equal(go('?open=requests&act=x', { host: 'localhost' }), null, 'local work on the old app stays put');
});
await ok('phone: a thread closed in its sheet does not open again when the filter changes', async () => {
  globalThis.matchMedia = () => ({ matches: true });
  try {
    location.hash = '#/brand/northlake-golf/requests/index';
    const root = new El('div');
    P.draw(root, { brand, session: TEAM }, sampleRequests(NL, TODAY));
    await root.byClass('rq7-row')[0].click();
    const sheet = document.body.byClass('l7-sheet')[0];
    assert.ok(sheet, 'the row opened a sheet');
    assert.match(location.hash, /item=/);
    await new Promise(r => setTimeout(r, 20));
    await sheet.byClass('l7-x')[0].click();
    assert.doesNotMatch(location.hash, /item=/, 'closing drops the item from the address');
    sheet.className = 'closed-marker';
    const segBtn = root.all(x => x.tagName === 'BUTTON' && /^Done/.test(x.textContent.trim()))[0];
    await segBtn.click();
    const back = root.all(x => x.tagName === 'BUTTON' && /^Open/.test(x.textContent.trim()))[0];
    await back.click();
    assert.equal(sheet.className, 'closed-marker', 'the sheet stayed closed');
  } finally { delete globalThis.matchMedia; }
});

setSession({ asClient: false });
done('requests-v7.mjs');
