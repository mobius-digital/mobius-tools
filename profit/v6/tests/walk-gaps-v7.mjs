// node tests/walk-gaps-v7.mjs (from profit/v6). The last gaps from Cole's Dec 1 walkthrough, in the new look:
//   1. one refresh, no in-page times: the kit staleTag prints nothing; Google Ads, Changes and All brands print no
//      "Updated / Read / as of N min ago";
//   2. Agency > Production prints its question once (the board's own), not twice;
//   3. Customers > Value: the 2nd, 3rd and 4th order side by side (kit groupBars, metrics.js repeatGroupsFrom), no
//      order switch;
//   5. Notifications > Settings: per area (Production, Tasks, Calendar) what reaches you and where, saved through
//      write.js 'me.areas' (account-health /api/me/notify-areas); the tab for the team in the new look only, a link
//      from Profile. (4, the Venn, is in tests/overlap-v7.mjs.)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
const dump = n => (n && n.nodeType === 1 ? Object.values(n.attrs).join(' ') + ' ' + n.children.map(dump).join(' ') : n ? n.text || '' : '');
await useFixtures();

/* ---------- 1. one refresh ---------- */
await ok('kit staleTag prints nothing in the new look', async () => {
  const K = await import('../kit/v7.js');
  assert.equal(K.staleTag(Date.now() - 4 * 60e3), null);
});
await ok('Google Ads card, Changes and All brands tiles carry no read time', () => {
  assert.doesNotMatch(read('pages/ads/google7.js'), /staleTag\(|Updated '/);
  assert.doesNotMatch(read('pages/changes/changes7.js'), /'Read ' \+|relativeTime/);
  assert.doesNotMatch(read('pages/all-brands/index7.js'), /'as of '|relativeTime/);
});

/* ---------- 2. Production headline once ---------- */
await ok('Agency Production: the page adds no question of its own; the board prints the one', () => {
  const idx = read('pages/production/index.js');
  assert.doesNotMatch(idx, /pageAsk\(/);
  assert.match(read('pages/creative/board7.js'), /pageAsk\(\{ q: 'What is the team making, and what is late\?' \}\)/);
});

/* ---------- 3. repeat timing side by side ---------- */
const { sampleCustomers } = await import('../pages/customers/sample.js');
const M = await import('../metrics.js');
const answer = sampleCustomers(NL);
await ok('repeatGroupsFrom: 2nd, 3rd, 4th in the same seven buckets, each order adding to 100% of its own people', () => {
  const tm = M.repeatGroupsFrom(answer, {});
  assert.equal(tm.state, 'ok');
  assert.deepEqual(tm.orders.map(o => o.order), [2, 3, 4]);
  assert.deepEqual(tm.buckets.map(b => b.label), ['0 to 14 days', '15 to 29 days', '30 to 59 days', '60 to 89 days', '90 to 119 days', '120 to 179 days', '180+ days']);
  for (const o of tm.orders) {
    const sum = tm.buckets.reduce((t, b) => t + b.values[o.order], 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, 'order ' + o.order + ' adds to 100%');
    assert.equal(tm.buckets.reduce((t, b) => t + b.people[o.order], 0), o.total);
  }
});
await ok('repeatGroupsFrom: an older answer with only the 15 day bins fills the same buckets', () => {
  const old = structuredClone(answer);
  old.journey.gap_by_order.forEach(g => { delete g.by_day; });
  const a = M.repeatGroupsFrom(old, {}), b = M.repeatGroupsFrom(answer, {});
  a.buckets.forEach((x, i) => assert.equal(x.people[2], b.buckets[i].people[2], x.label));
});
await ok('the timing headline reads the three medians and the trend, from the numbers only', async () => {
  const { timingLine } = await import('../pages/customers/value7.js');
  const line = timingLine(M.repeatGroupsFrom(answer, {}));
  assert.equal(line, 'Half of 2nd orders land within 64 days of the first order, 3rd within 52 days of the 2nd and 4th within 45 days of the 3rd. Each order after the first comes back sooner than the one before.');
});
await ok('repeatGroupsFrom grains: every range in a grain is the same length, and each order still adds to 100%', () => {
  for (const [grain, n, len] of [['month', 13, 30], ['week', 14, 7], ['day', 32, 1]]) {
    const tm = M.repeatGroupsFrom(answer, {}, { grain });
    assert.equal(tm.grain, grain);
    assert.equal(tm.buckets.length, n, grain);
    /* every closed range the same length, and no range ever holds fewer than 0 people */
    tm.buckets.slice(0, -1).forEach(b => assert.equal(b.to - b.from + 1, len, grain + ' ' + b.label));
    for (const o of tm.orders) tm.buckets.forEach(b => assert.ok(b.people[o.order] >= 0, grain + ' ' + b.label + ' never below 0'));
    assert.equal(tm.buckets[tm.buckets.length - 1].to, null);
    for (const o of tm.orders) assert.equal(tm.buckets.reduce((t, b) => t + b.people[o.order], 0), o.total, grain + ' order ' + o.order);
  }
  const wk = M.repeatGroupsFrom(answer, {}, { grain: 'week' });
  assert.equal(wk.buckets[0].label, 'Week 1 (days 0 to 6)');
  assert.equal(wk.buckets[0].tick, '1');
});
await ok('repeatGroupsFrom from the first order: the 2nd order is the same, later orders come later, and the line says "of the first order"', async () => {
  const b = M.repeatGroupsFrom(answer, {}, { grain: 'month' }), f = M.repeatGroupsFrom(answer, {}, { grain: 'month', from: 'first' });
  assert.equal(f.from, 'first');
  assert.equal(f.canFirst, true);
  assert.deepEqual(f.buckets.map(x => x.people[2]), b.buckets.map(x => x.people[2]));
  const med = o => f.orders.find(x => x.order === o).median;
  assert.ok(med(4) > med(3) && med(3) > med(2), 'later orders sit further from the first');
  const { timingLine } = await import('../pages/customers/value7.js');
  const line = timingLine(f);
  assert.match(line, /^Half of 2nd orders land within \d+ days of the first order, 3rd within \d+ days of the first order and 4th within \d+ days of the first order\.$/);
});
await ok('repeatGroupsFrom: an answer without day counts keeps the old ranges and offers no switch', () => {
  const old = structuredClone(answer);
  old.journey.gap_by_order.forEach(g => { delete g.by_day; delete g.first_by_day; });
  const tm = M.repeatGroupsFrom(old, {}, { grain: 'week', from: 'first' });
  assert.equal(tm.grain, 'fixed');
  assert.equal(tm.from, 'before');
  assert.equal(tm.canDay, false);
  assert.equal(tm.buckets[0].label, '0 to 14 days');
  const noFirst = structuredClone(answer);
  noFirst.journey.gap_by_order.forEach(g => { delete g.first_by_day; });
  const t2 = M.repeatGroupsFrom(noFirst, {}, { grain: 'week', from: 'first' });
  assert.equal(t2.grain, 'week');
  assert.equal(t2.from, 'before');
  assert.equal(t2.canFirst, false);
});
await ok('Value: grouped bars, no order switch', () => {
  const v = read('pages/customers/value7.js');
  assert.match(v, /groupBars\(\{ series, points/);
  assert.doesNotMatch(v, /label: 'Which order'/);
  assert.doesNotMatch(v, /repeatDaysFrom/);
});
await ok('kit groupBars: one group per bucket, one bar per series, each bar its series color', async () => {
  const K = await import('../kit/v7.js');
  const series = [{ id: 'a', label: 'A', color: 'red' }, { id: 'b', label: 'B', color: 'blue' }];
  const el = K.groupBars({ series, points: [{ label: '1', values: { a: 1, b: 2 } }, { label: '2', values: { a: 4, b: 0 } }, { label: '3', values: { a: 3, b: 3 } }] });
  const groups = el.all(n => n.has('l7-grp'));
  assert.equal(groups.length, 3);
  groups.forEach(g => assert.equal(g.all(n => n.has('l7-bar')).length, 2));
  assert.deepEqual(groups[0].all(n => n.has('l7-bar')).map(b => b.attrs.style), ['background:red', 'background:blue']);
  assert.equal(groups[1].all(n => n.has('l7-bw'))[0].attrs.style, '--h:100.00%', 'the tallest reaches the top');
});

/* ---------- 5. notification settings ---------- */
const S = await import('../pages/notifications/settings.js');
const PROD = S.SAMPLE_CATALOG[0];
await ok('settings model: level, toggling an event, the answer line', () => {
  assert.equal(S.levelOf({ get: ['everything'] }), 'all');
  assert.equal(S.levelOf({ get: [] }), 'none');
  assert.equal(S.levelOf({ get: ['mentions'] }), 'some');
  const a = { get: ['assigned', 'mentions', 'approvals'], in_app: true, slack: false };
  assert.equal(S.areaLine(a, PROD), 'Assigned to me, mentions and approvals, in the app.');
  const b = S.toggleEvent(a, PROD, 'comments');
  assert.deepEqual(b.get, ['assigned', 'mentions', 'comments', 'approvals'], 'catalog order');
  assert.equal(S.levelOf(S.toggleEvent({ get: ['mentions'] }, PROD, 'mentions')), 'none', 'the last one off is Nothing');
  assert.deepEqual(S.setLevel(a, PROD, 'all').get, ['everything']);
  assert.deepEqual(S.setLevel({ get: ['everything'] }, PROD, 'some', ['comments']).get, ['comments'], 'back to the picks from before');
  assert.equal(S.areaLine({ get: ['everything'], in_app: true, slack: true }, PROD), 'Everything, in the app and as a Slack DM.');
  assert.equal(S.areaLine({ get: ['mentions'], in_app: false, slack: false }, PROD), 'Picked, but both places are off, so nothing reaches you.');
  assert.equal(S.areaLine({ get: [], in_app: true, slack: true }, PROD), 'Nothing from Production.');
  assert.deepEqual(PROD.events.map(e => e.id), ['everything', 'assigned', 'mentions', 'comments', 'approvals']);
});
await ok('the sample catalog matches the worker catalog word for word', async () => {
  const W = await import('../../../account-health/worker/src/notifyareas.js');
  assert.deepEqual(S.SAMPLE_CATALOG, W.AREAS);
});
await ok('settings page: three area cards, a tap saves one area through me.areas and paints the answer', async () => {
  const { setWriter } = await import('../write.js');
  const sent = [];
  setWriter(async (name, body) => { sent.push([name, body]); return { ok: true, areas: { production: body.areas.production } }; });
  globalThis.location = { search: '?v7=1', hash: '#/agency/all/notifications/settings', pathname: '/v6/', href: 'x' };
  const el = new El('div');
  S.renderSettings7(el, { setHead() {} }, { data: { areas: { production: { get: ['mentions'], in_app: true, slack: false }, tasks: { get: ['due'], in_app: true, slack: false }, calendar: { get: [], in_app: true, slack: false } }, catalog: S.SAMPLE_CATALOG } });
  const cards = el.all(n => n.has('ns7-area'));
  assert.equal(cards.length, 3);
  assert.deepEqual(el.all(n => n.tagName === 'H2').map(n => n.textContent), ['Production', 'Tasks', 'Calendar']);
  const checks = cards[0].all(n => n.has('ns7-check'));
  assert.deepEqual(checks.map(c => c.attrs['aria-checked']), ['false', 'true', 'false', 'false']);
  checks[0].listeners.click[0]();
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(sent[0], ['me.areas', { areas: { production: { get: ['assigned', 'mentions'], in_app: true, slack: false } } }]);
  assert.match(dump(cards[0]), /Assigned to me and mentions, in the app\./);
  const slack = cards[0].all(n => n.has('ns7-tog'))[1];
  slack.listeners.click[0]();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(sent[1][1].areas.production.slack, true);
  /* every check and switch is a 44px row in the CSS */
  assert.match(read('pages/notifications/settings.js'), /\.ns7-check \{[^}]*min-height: 44px/);
  assert.match(read('pages/notifications/settings.js'), /\.ns7-tog \{[^}]*min-height: 44px/);
  setWriter(null);
});
await ok('settings page: a failed save puts the tap back', async () => {
  const { setWriter } = await import('../write.js');
  setWriter(async () => { throw new Error('offline'); });
  const el = new El('div');
  S.renderSettings7(el, { setHead() {} }, { data: { areas: { production: { get: ['mentions'], in_app: true, slack: false }, tasks: { get: ['due'], in_app: true, slack: false }, calendar: { get: [], in_app: true, slack: false } }, catalog: S.SAMPLE_CATALOG } });
  const card = el.all(n => n.has('ns7-area'))[0];
  card.all(n => n.has('ns7-check'))[0].listeners.click[0]();
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(el.all(n => n.has('ns7-area'))[0].all(n => n.has('ns7-check')).map(c => c.attrs['aria-checked']), ['false', 'true', 'false', 'false']);
  setWriter(null);
});
await ok('the write: me.areas is on the write list, a view only teammate may send it', () => {
  const w = read('write.js');
  assert.match(w, /'me\.areas':\s+W\('ah', 'PUT',\s+'\/api\/me\/notify-areas'\)/);
  assert.match(w, /VIEWER_NAMES = new Set\(\[[^\]]*'me\.areas'/);
});
await ok('the Settings tab: the team in the new look; the old look and a client keep one page', async () => {
  const { lineOf } = await import('../menu.js');
  const { setSession, session } = await import('../session.js');
  const look = q => { globalThis.location = { search: q, hash: '#/', pathname: '/v6/', href: 'x' }; };
  look('?v7=1');
  assert.deepEqual(lineOf('notifications').tabs.map(t => t.id), ['index', 'settings']);
  look('?v7=0');
  assert.deepEqual(lineOf('notifications').tabs.map(t => t.id), ['index']);
  look('?v7=1');
  const was = session();
  setSession({ ...was, me: { ...was.me, role: 'client' } });
  assert.deepEqual(lineOf('notifications').tabs.map(t => t.id), ['index']);
  setSession(was);
  assert.ok(read('router.js').includes("'notifications/settings'"));
});
await ok('Profile links to the settings for the team, not for a client or See as client', () => {
  const p = read('pages/profile/v7.js');
  assert.match(p, /client \|\| preview \? null : areasLink\(\)/);
  assert.match(p, /'notifications', 'settings'/);
});

done('walk-gaps-v7.mjs');
