// node tests/email-v7.mjs (from profit/v6). Email / SMS in the new look (pages/email/v7.js, v7-model.js, calendar.js):
// the send calendar places each send on its day in the STORE's time zone (never Klaviyo's account zone), Monday first,
// with scheduled sends; the email shows in a sandboxed frame with no scripts; the page is built from kit/v7.js parts
// (the answer first, one tile row, the store with the email part stacked inside it, the AI card, one card for both
// splits, charts before tables, email in --email, never ember on the series); the menu line reads "Email / SMS" with a
// Calendar tab in the new look only; the old look is unchanged (its label, tabs, titles and draw path).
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
const DIR = path.join(ROOT, 'pages', 'email');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const VM = await import('../pages/email/v7-model.js');
const V = await import('../pages/email/v7.js');
const { lineOf } = await import('../menu.js');
const { isV7 } = await import('../look.js');
const { overviewModel, flowsModel, campaignsModel } = await import('../pages/email/model.js');
const { messageFor, PATHS } = await import('../pages/email/reads.js');
const brand = id => session().brands.find(b => b.id === id);
/* the look switch reads the address: ?v7=1 is the new look, none is the old one */
const look = on => { globalThis.location = { search: on ? '?v7=1' : '', hash: '#/', pathname: '/', href: 'http://x/' + (on ? '?v7=1' : '') }; };
const unlook = () => { delete globalThis.location; };

/* ---------- the send calendar ---------- */
const CAMPS = {
  timezone: 'America/New_York',
  campaigns: [
    /* 05:30 UTC Nov 2: 11:30pm Nov 1 in Chicago (the store), 12:30am Nov 2 in New York (Klaviyo's account) */
    { id: 'late', message_id: 'late_m', channel: 'email', name: 'Late send', subject: 'After midnight in New York', send_time: '2026-11-02T05:30:00+00:00', recipients: 1000, conversion_value: 420, conversions: 6, open_rate: 0.4, click_rate: 0.01 },
    { id: 'txt', channel: 'sms', name: 'Text', send_time: '2026-11-15T23:05:00+00:00', recipients: 400, conversion_value: 80, conversions: 1, click_rate: 0.05 },
    { id: 'oct', channel: 'email', name: 'October', send_time: '2026-10-30T23:00:00+00:00', recipients: 900, conversion_value: 300, conversions: 4 },
  ],
  upcoming: [{ id: 'up1', channel: 'email', name: 'Gift guide', status: 'Scheduled', send_at: '2026-11-28T23:00:00+00:00' }],
};
await ok('calendar: a send sits on its day in the store time zone, not Klaviyo\'s account zone', () => {
  const cal = VM.calendarModel({ camps: CAMPS, tz: 'America/Chicago', month: '2026-11', today: '2026-11-20' });
  const cells = cal.weeks.flat();
  const on = id => cells.filter(c => c.sends.some(s => s.id === id)).map(c => c.date);
  assert.deepEqual(on('late'), ['2026-11-01'], 'Chicago 11:30pm Nov 1');
  assert.deepEqual(on('txt'), ['2026-11-15']);
  assert.deepEqual(on('oct'), [], 'an October send is not in November');
  const ny = VM.calendarModel({ camps: CAMPS, tz: 'America/New_York', month: '2026-11', today: '2026-11-20' }).weeks.flat();
  assert.deepEqual(ny.filter(c => c.sends.some(s => s.id === 'late')).map(c => c.date), ['2026-11-02'], 'a New York store sees it on Nov 2');
  const late = cells.find(c => c.date === '2026-11-01').sends[0];
  assert.equal(late.send_local, '2026-11-01T23:30');
  assert.equal(late.message_id, 'late_m', 'the message id rides along for the email preview');
});
await ok('calendar: Monday first, whole weeks, the month marked, today marked, scheduled sends on their day, the total is Klaviyo\'s count', () => {
  const cal = VM.calendarModel({ camps: CAMPS, tz: 'America/Chicago', month: '2026-11', today: '2026-11-20' });
  assert.equal(cal.label, 'November 2026');
  assert.ok(cal.weeks.every(w => w.length === 7));
  assert.equal(cal.weeks[0][0].date, '2026-10-26', 'Nov 1 2026 is a Sunday, so its week starts Monday Oct 26');
  assert.ok(cal.weeks.flat().every((c, i) => new Date(c.date + 'T12:00:00Z').getUTCDay() === [1, 2, 3, 4, 5, 6, 0][i % 7]), 'every week runs Monday to Sunday');
  assert.equal(cal.weeks[cal.weeks.length - 1][6].date, '2026-12-06');
  assert.equal(cal.weeks.flat().filter(c => c.inMonth).length, 30);
  assert.deepEqual(cal.weeks.flat().filter(c => c.today).map(c => c.date), ['2026-11-20']);
  assert.deepEqual(cal.weeks.flat().filter(c => c.upcoming.length).map(c => c.date), ['2026-11-28']);
  assert.equal(cal.count, 2); assert.equal(cal.upcomingCount, 1);
  assert.equal(cal.total, 500, '420 + 80, never Triple Whale');
  assert.equal(cal.first, '2026-10'); assert.equal(cal.last, '2026-11');
  const dec = VM.calendarModel({ camps: CAMPS, tz: 'America/Chicago', month: '2026-12', today: '2026-11-20' });
  assert.equal(dec.weeks[0][0].date, '2026-11-30');
  assert.equal(dec.count, 0); assert.equal(dec.total, null, 'no sends is no figure, not $0');
  assert.equal(VM.addMonths('2026-12', 1), '2027-01'); assert.equal(VM.addMonths('2026-01', -1), '2025-12');
});
await ok('calendar: a Klaviyo error or no key says so; results not read are not zeros', () => {
  const nk = VM.calendarModel({ camps: { error: 'Klaviyo is not connected for this brand.' }, tz: 'America/Chicago', month: '2026-11' });
  assert.ok(nk.noKey && nk.error);
  const bad = VM.calendarModel({ camps: { ...CAMPS, results_note: 'Results could not be read: 429' }, tz: 'America/Chicago', month: '2026-11', today: '2026-11-20' });
  assert.equal(bad.total, null);
  assert.ok(bad.weeks.flat().flatMap(c => c.sends).every(s => s.notRead && s.sales === null));
});

/* ---------- the email itself ---------- */
await ok('the email frame: srcdoc in a sandbox with no allow-scripts and no allow-same-origin', () => {
  assert.ok(!/allow-scripts/.test(VM.FRAME_SANDBOX) && !/allow-same-origin/.test(VM.FRAME_SANDBOX) && !/allow-forms|allow-top-navigation/.test(VM.FRAME_SANDBOX));
  const f = V.emailFrame('<html><head></head><body><p onclick="x()">Hi</p><script>alert(1)</script></body></html>', 'The email');
  assert.equal(f.tagName, 'IFRAME');
  assert.equal(f.getAttribute('sandbox'), VM.FRAME_SANDBOX);
  assert.equal(f.getAttribute('referrerpolicy'), 'no-referrer');
  const doc = f.getAttribute('srcdoc');
  assert.ok(!/<script/i.test(doc) && !/onclick/i.test(doc), 'scripts and handlers are taken out');
  assert.match(doc, /<head><base target="_blank">/);
  assert.equal(f.getAttribute('src'), null, 'never a src');
  for (const file of fs.readdirSync(DIR).filter(x => x.endsWith('.js'))) assert.ok(!/allow-scripts|allow-same-origin/.test(strip(src(file))), file + ' never grants scripts');
  const s = VM.safeDoc('<a href="javascript:evil()">x</a><meta http-equiv="refresh" content="0;url=http://bad"><iframe src="http://bad"></iframe>');
  assert.ok(!/javascript:|refresh|<iframe/i.test(s));
});
await ok('the email is read from Klaviyo with the message id (what=message&kind=campaign), and the sample answers it', async () => {
  const n = PATHS.length;
  const r = await messageFor(brand(NL), 'c11m');
  assert.ok(!r.error && r.data.subject && r.data.html && r.data.preview);
  assert.match(PATHS.slice(n)[0], /^ah \/api\/klaviyo\?act=brand_northlake_golf&what=message&id=c11m&kind=campaign$/);
  const t = await messageFor(brand(NL), 'c6m');
  assert.equal(t.data.channel, 'sms'); assert.ok(t.data.text && !t.data.html);
});

/* ---------- the page: kit parts, charts before tables ---------- */
const kids = n => n.children.filter(c => c && c.nodeType === 1);
const has = (n, c) => n.byClass(c).length > 0 || n.className.split(' ').includes(c);
const hubOf = () => ({ cur: { email: 1000, campaigns: 600, flows: 400, revenue: 8000 }, series: ['2026-11-21', '2026-11-22', '2026-11-23'].map((date, i) => ({ date, campaigns: 200 + i, flows: 100, email: 300 + i })) });
await ok('Overview: the answer first (question small), two tiles, the store with the email part inside, then pairs', async () => {
  look(true);
  const win = { from: '2026-11-21', to: '2026-11-23', dates: 'Nov 21 to 23', days: 3 };
  const m = overviewModel({ hub: hubOf(), cmp: null, daily: { error: 'x' }, ov: { error: 'x' }, win });
  const root = new El('div');
  const camps = { ...campaignsModel({ camps: CAMPS, hub: null, win: { from: '2026-11-01', to: '2026-11-30' }, tz: 'America/Chicago', today: '2026-11-20' }) };
  camps.all = camps.sent;
  const flows = flowsModel({ flows: [{ id: 'a', name: 'Cart', status: 'live', revenue: 100 }, { id: 'b', name: 'Welcome', status: 'live', revenue: 300 }, { id: 'w', name: 'Win back, 120 days', status: 'manual', revenue: 0 }] });
  V.overviewV7(root, { brand: brand(NL), win }, { model: m, cw: null, today: '2026-11-20', camps, flows, store: { series: [{ date: '2026-11-21', value: 3000 }, { date: '2026-11-22', value: 2500 }], state: 'ok' } });
  const page = kids(root)[0], parts = kids(page);
  assert.ok(has(page, 'em7') && has(page, 'l7'));
  assert.equal(parts[0].className, 'em7-top');
  const ans = parts[0].byClass('em7-ans')[0];
  assert.equal(kids(ans)[0].className, 'l7-ask', 'the question is the small page line');
  assert.equal(ans.byClass('l7-ask')[0].textContent, V.ASK);
  assert.ok(has(kids(ans)[1], 'em7-big') && /^\$1,0\d\d$/.test(ans.byClass('em7-big-n')[0].byClass('l7-num')[0].textContent), 'the sales number is the first big thing');
  assert.match(ans.byClass('em7-say')[0].textContent, /^Campaigns made 60% of it\./, 'the sentence carries on from the number, never repeats it (the share is the tile)');
  assert.ok(parts[0].byClass('l7-krow').length === 1 && parts[0].byClass('l7-tile').length === 2, 'one tile row of two');
  assert.equal(page.byClass('l7-krow').length, 1, 'never a second tile row');
  assert.ok(!/Campaigns \/ flows/.test(page.textContent), 'no tile that repeats the split card');
  assert.ok(has(parts[1], 'em7-main') && parts[1].byClass('l7-stkw').length === 1, 'the store with the email part stacked inside it');
  const stk = parts[1].byClass('l7-stk');
  assert.ok(stk.some(e => /var\(--email\)/.test(e.style.background || e.getAttribute('style') || '')), 'email is the --email series');
  assert.ok(!/ember|--data\b/.test(JSON.stringify(stk.map(e => e.style))), 'never ember on the series');
  assert.ok(parts.slice(2).every(p => has(p, 'em7-grid')), 'pairs after the main chart');
  /* the AI card: ember rim, "Suggested by", what it read, the clash with what is scheduled named */
  const ai = parts[2].byClass('l7-aic')[0];
  assert.ok(ai && has(ai, 'l7-ai'), 'What to send next is the AI card');
  assert.match(ai.textContent, /Suggested by .+ AI\. Read Klaviyo sends/);
  assert.match(ai.textContent, /What to send next/);
  assert.match(ai.textContent, /Switch on Win back/);
  assert.ok(!ai.byClass('yes').length, 'Klaviyo is read only: no Yes button');
  /* one card for both splits, email purple and the second part gray, never ember */
  const split = parts[3].byClass('l7-card')[0];
  assert.equal(split.querySelector('h2').textContent, 'Campaigns or flows, email or SMS');
  assert.equal(split.byClass('l7-splits').length, 1, 'the kit splitRows');
  const segs = split.byClass('l7-split-s').map(e => e.getAttribute('style'));
  assert.ok(segs.length && segs.every(x => /var\(--email\)|var\(--em7-rest\)|var\(--em7-ink\)/.test(x)) && !segs.some(x => /ember/.test(x)), 'purple and grays, never ember');
  const [cf, es] = split.byClass('l7-splits')[0].children;
  assert.ok(!/--email/.test(JSON.stringify(cf.byClass('l7-split-s').map(e => e.getAttribute('style')))), 'campaigns against flows is a gray pair: purple means email only');
  if (es) assert.ok(es.byClass('l7-split-s').some(e => /--email/.test(e.getAttribute('style'))), 'email is purple in the email or SMS split');
  assert.ok(!ai.byClass('l7-pips').length, 'no empty progress pips on a Why-only AI card');
  assert.ok(!/A person/.test(page.textContent), 'no "A person" label');
  const titles = page.byClass('l7-card').map(c => (c.querySelector('h2') || { textContent: '' }).textContent);
  for (const t of ['Campaigns or flows, email or SMS', 'The campaigns that sold the most', 'The flows that sell the most', 'Scheduled, and the core flows', 'Best times to send']) assert.ok(titles.includes(t), t);
  assert.ok(!titles.some(t => /Email or SMS: which/.test(t)), 'no second split card');
  /* the core flows: a two-column list, every row opens in Klaviyo, Win back included */
  const core = page.byClass('em7-core')[0];
  assert.equal(core.children.length, 5);
  assert.ok(core.children.every(li => li.byClass('em7-open').length === 1), 'Open in Klaviyo on every core row');
  assert.match(core.children.find(li => /Win back/.test(li.textContent)).byClass('em7-open')[0].getAttribute('href'), /klaviyo\.com\/flow\/w\/edit/);
  /* cards on the page range carry no date pill (the chip bar says it); a 90-day card does */
  const pills = page.byClass('l7-win').map(e => e.textContent);
  assert.ok(!pills.includes('Nov 21 to 23'), 'no pill repeats the chip bar');
  assert.match(page.textContent, /not when people bought/, 'the send-time view says it is send time');
  unlook();
});
await ok('Campaigns: sales per send on top, every send as a table below; Flows: ranked bars on top, the table below', () => {
  look(true);
  const win = { from: '2026-11-01', to: '2026-11-30', dates: 'Nov' };
  const cm = campaignsModel({ camps: CAMPS, hub: null, win, tz: 'America/Chicago', today: '2026-11-20' });
  const root = new El('div');
  V.campaignsV7(root, { brand: brand(NL), win }, { model: cm });
  const cp = kids(kids(root)[0]);
  /* two sends: a ranked list of send names in half a row, beside the best times */
  assert.ok(has(cp[0], 'em7-grid') && cp[0].byClass('l7-rank').length >= 1 && !cp[0].byClass('l7-bars').length, 'few sends: a ranked list, no date columns');
  const first = kids(cp[0])[0];
  assert.ok(has(first, 'em7-w6') && /After midnight in New York/.test(first.textContent), 'half a row, the sends by name');
  assert.ok(cp[cp.length - 1].querySelector('table'), 'every send as a table at the end');
  /* many sends: a column per send, each named */
  const many = { ...cm, sent: Array.from({ length: 9 }, (_, i) => ({ ...cm.sent[0], id: 's' + i, subject: 'Send number ' + i + ' with a long subject line', sent: '2026-11-' + String(i + 2).padStart(2, '0'), send_local: '2026-11-' + String(i + 2).padStart(2, '0') + 'T17:00', sales: 100 + i })) };
  const rm = new El('div');
  V.campaignsV7(rm, { brand: brand(NL), win }, { model: many });
  const mp = kids(kids(rm)[0]);
  assert.ok(has(mp[0], 'l7-card') && mp[0].byClass('l7-bars').length === 1, 'many sends: the column chart opens the tab');
  assert.match(mp[0].byClass('l7-xl')[0].textContent, /Send number 0/, 'the bars carry the send names');
  assert.deepEqual(VM.sendSeries(cm.sent).map(r => r.id), ['late', 'txt'], 'oldest first');
  const fm = flowsModel({ flows: [{ id: 'a', name: 'Cart', status: 'live', revenue: 100 }, { id: 'b', name: 'Welcome', status: 'live', revenue: 300 }, { id: 'c', name: 'Win back', status: 'manual', revenue: 0 }] });
  const fr = new El('div');
  V.flowsV7(fr, { brand: brand(NL) }, { model: fm });
  const fp = kids(kids(fr)[0]);
  assert.equal(fp.length, 1, 'one row: the table beside the gap, no question line');
  const [tbl, gap] = fp[0].byClass('l7-card');
  assert.equal(tbl.querySelector('h2').textContent, 'What each flow sold');
  assert.ok(tbl.querySelector('table'), 'the table holds every flow');
  assert.ok(!fp[0].byClass('l7-rank').length, 'no separate bar card: the bars are inside the table');
  const ib = tbl.byClass('em7-ib');
  assert.equal(ib.length, 2, 'an inline bar for each flow that sold');
  assert.equal(tbl.byClass('best').length, 1, 'ember on the top seller only');
  assert.ok(tbl.byClass('core').length >= 1 && /Core/.test(tbl.textContent), 'core is a mark in the table');
  assert.ok(tbl.byClass('keep').some(td => /Switched off/.test(td.textContent)), 'Status stays on the stacked rows');
  assert.ok(!fp[0].byClass('em7-core').length, 'no second list of the core flows');
  assert.match(gap.querySelector('h2').textContent, /core flows are not live/, 'the side card is the gaps only');
  assert.match(gap.byClass('em7-gaps')[0].children[0].textContent, /Win back/, 'a flow that is off comes before one to build');
  assert.ok(gap.byClass('em7-ext').some(a => /Open in Klaviyo/.test(a.textContent) && /flow\/c\/edit/.test(a.getAttribute('href'))), 'Open in Klaviyo on the gap');
  const fb = VM.flowBars(fm.rows);
  assert.deepEqual(fb.bars.map(b => b.name), ['Welcome', 'Cart']); assert.equal(fb.idle, 1); assert.equal(fb.bars[0].share, 0.75);
  unlook();
});
await ok('when our sends sold: average Klaviyo sales per send by weekday and time of day, in the store zone', () => {
  const sent = [{ send_local: '2026-11-06T18:00', sales: 100 }, { send_local: '2026-11-13T19:30', sales: 300 }, { send_local: '2026-11-10T09:00', sales: 50 }, { send_local: '2026-11-11T09:00', sales: null, notRead: true }];
  const s = V.sendSlots(sent);
  assert.equal(s.rows[0], 'Mon');
  assert.equal(s.cells[4][3], 200, 'Friday evening: two sends, 200 on average');
  assert.equal(s.cells[1][0], 50, 'Tuesday morning');
  assert.equal(s.cells[2][0], null, 'a send not read is not a zero');
  assert.equal(s.sends, 3); assert.deepEqual([s.best.ri, s.best.ci, s.best.n], [4, 3, 2]);
  assert.equal(s.filled.length, 2, 'two filled day and time cells');
});
await ok('best times to send: thin data ranks the times that sent; a spread of sends gets the weekday by time grid', () => {
  look(true);
  const thin = [{ send_local: '2026-11-06T17:00', sales: 4000 }, { send_local: '2026-11-13T17:00', sales: 4700 }, { send_local: '2026-11-08T17:00', sales: 900 }];
  const r1 = new El('div');
  V.campaignsV7(r1, { brand: brand(NL), win: { dates: 'Nov' } }, { model: { ...campaignsModel({ camps: CAMPS, hub: null, win: { from: '2026-11-01', to: '2026-11-30' }, tz: 'America/Chicago', today: '2026-11-20' }) }, all: thin });
  const w1 = r1.byClass('l7-card').find(c => /Best times/.test(c.querySelector('h2').textContent));
  assert.ok(has(w1, 'em7-thin') && w1.byClass('l7-rank').length === 1 && !w1.byClass('l7-heat').length, 'a ranked list, no grid');
  assert.match(w1.textContent, /Fri evening/); assert.match(w1.textContent, /\$4,350 a send/);
  const wide = [];
  for (let d = 2; d <= 13; d++) wide.push({ send_local: '2026-11-' + String(d).padStart(2, '0') + 'T' + ['08', '12', '15', '18', '22'][d % 5] + ':00', sales: 100 * d });
  assert.ok(V.sendSlots(wide).filled.length >= V.SPREAD_MIN);
  const r2 = new El('div');
  V.campaignsV7(r2, { brand: brand(NL), win: { dates: 'Nov' } }, { model: { ...campaignsModel({ camps: CAMPS, hub: null, win: { from: '2026-11-01', to: '2026-11-30' }, tz: 'America/Chicago', today: '2026-11-20' }) }, all: wide });
  const w2 = r2.byClass('l7-card').find(c => /Best times/.test(c.querySelector('h2').textContent));
  assert.ok(!has(w2, 'em7-thin') && !w2.byClass('l7-rank').length, 'the grid for a brand with spread');
  unlook();
});
await ok('store days: the share is email over store sales that day; a day with no store read has no share', () => {
  const rows = VM.storeDays([{ date: 'a', total: 100 }, { date: 'b', total: 50 }], [{ date: 'a', value: 400 }]);
  assert.deepEqual(rows, [{ date: 'a', email: 100, store: 400, share: 0.25 }, { date: 'b', email: 50, store: null, share: null }]);
});

await ok('campaigns against flows on a live-shaped answer (Lucky): Triple Whale campaigns null and zero days, Klaviyo daily split', () => {
  look(true);
  const win = { from: '2026-11-21', to: '2026-11-23', dates: 'Nov 21 to 23', days: 3 };
  const hub = { cur: { email: 900, campaigns: null, flows: null, revenue: 9000 }, series: ['2026-11-21', '2026-11-22', '2026-11-23'].map(date => ({ date, campaigns: 0, flows: 0, email: 300 })) };
  const daily = { from: '2026-06-01', results_note: 'ok', days: [{ date: '2026-11-21', rev_email: 280, rev_sms: 10, rev_campaign: 200, rev_flow: 90 }, { date: '2026-11-23', rev_email: 250, rev_sms: 0, rev_campaign: 0, rev_flow: 250 }] };
  const m = overviewModel({ hub, cmp: null, daily, ov: null, win });
  assert.equal(m.split.by, 'klaviyo');
  const rows = VM.splitDays(m);
  assert.deepEqual(rows, [{ date: '2026-11-21', campaigns: 200, flows: 90, total: 290 }, { date: '2026-11-22', campaigns: 0, flows: 0, total: 0 }, { date: '2026-11-23', campaigns: 0, flows: 250, total: 250 }], 'Klaviyo days on the window, a day Klaviyo left out is 0');
  const root = new El('div');
  V.overviewV7(root, { brand: brand(NL), win }, { model: m, cw: null, store: { series: [], state: 'ok' } });
  const split = kids(kids(root)[0])[3].byClass('l7-card')[0];
  assert.equal(split.querySelector('h2').textContent, 'Campaigns or flows, email or SMS');
  assert.ok(split.byClass('l7-split').length === 2, 'both splits draw from Klaviyo, in one card');
  assert.ok(!/Not split/.test(split.textContent), 'no Not split');
  /* no split by day anywhere: never a row of zeros */
  const none = overviewModel({ hub, cmp: null, daily: { ...daily, days: [] }, ov: null, win });
  none.split = { campaigns: 1, flows: 1, by: 'klaviyo', note: 'x' };
  assert.equal(VM.splitDays(none), null);
  unlook();
});
await ok('the email\'s links: template tags and relative links are inert, images only from http(s) or data', () => {
  const s = VM.safeDoc('<head></head><a href="[unsubscribe_tag]">u</a><a href="/account">r</a><a href=\'{% manage_preferences %}\'>p</a><a href="https://shop.example/x?a=1&amp;b=2">ok</a><a href="mailto:a@example.com">m</a><img src="logo.png"><img src="https://cdn.example/a.png"><form action="/x"></form><td background="bg.jpg">');
  assert.ok(!/unsubscribe_tag|\/account|manage_preferences|logo\.png|action=|bg\.jpg/.test(s), s);
  assert.match(s, /href="https:\/\/shop\.example\/x\?a=1&amp;b=2"/);
  assert.match(s, /href="mailto:a@example\.com"/);
  assert.match(s, /src="https:\/\/cdn\.example\/a\.png"/);
});
await ok('the new look dates Campaigns sends in the store time zone, the same as the Calendar; the old look keeps Klaviyo\'s', async () => {
  const { readCampaigns } = await import('../pages/email/campaigns.js');
  const ctx = { brand: { ...brand(NL), tz: 'America/Los_Angeles' }, win: { from: '2026-10-01', to: '2026-12-31', days: 92 } };
  look(true);
  const v7 = (await readCampaigns(ctx)).model.sent.find(r => r.id === 'c11');
  unlook();
  const v6 = (await readCampaigns(ctx)).model.sent.find(r => r.id === 'c11');
  assert.match(v7.send_local, /T15:00$/, '23:00 UTC is 3pm in Los Angeles');
  assert.match(v6.send_local, /T17:00$/, 'the old look keeps Klaviyo\'s Chicago zone');
});
await ok('the old look has no Calendar: #/.../email/calendar normalises to Overview, and the page sends it there', async () => {
  unlook();
  const { normalise } = await import('../router.js');
  assert.equal(normalise({ view: 'brand', brand: 'northlake-golf', line: 'email', tab: 'calendar' }).tab, 'overview');
  look(true);
  assert.equal(normalise({ view: 'brand', brand: 'northlake-golf', line: 'email', tab: 'calendar' }).tab, 'calendar');
  unlook();
  assert.match(src('calendar.js'), /if \(!isV7\(\)\) \{ try \{ location\.replace\(String\(location\.hash\)\.replace\('\/email\/calendar', '\/email\/overview'\)\)/);
});

/* ---------- the menu label, and the old look unchanged ---------- */
await ok('menu: the new look reads "Email / SMS" with Overview, Calendar, Campaigns, Flows', () => {
  look(true);
  assert.ok(isV7());
  const l = lineOf('email');
  assert.equal(l.label, 'Email / SMS');
  assert.deepEqual(l.tabs.map(t => t.id), ['overview', 'calendar', 'campaigns', 'flows']);
  unlook();
});
await ok('the old look is unchanged: "Email and SMS", three tabs, its own titles and draw path', async () => {
  unlook();
  assert.ok(!isV7());
  const l = lineOf('email');
  assert.equal(l.label, 'Email and SMS');
  assert.deepEqual(l.tabs.map(t => t.id), ['overview', 'campaigns', 'flows'], 'no Calendar tab, so #/…/email/calendar opens Overview');
  for (const f of ['overview', 'campaigns', 'flows']) {
    const p = (await import('../pages/email/' + f + '.js')).default;
    assert.equal(typeof p.title === 'function' ? p.title() : p.title, 'Email and SMS', f);
  }
  /* each page hands off to the new look only behind isV7(), before any old-look drawing */
  assert.match(src('overview.js'), /if \(isV7\(\)\) \{\s+overviewV7\(root, ctx, d, /);
  assert.match(src('campaigns.js'), /if \(isV7\(\)\) \{\s+campaignsV7\(/);
  assert.match(src('flows.js'), /if \(isV7\(\)\) \{ flowsV7\(/);
  assert.match(src('overview.js'), /isV7\(\) \? Promise\.all\(\[readOverview\(ctx, \{ fresh \}\), storeDaysFor\(ctx, fresh\), sendsAndFlows\(ctx, fresh\)\]\)/, 'the store, sends and flows reads are the new look only');
  /* the v7 styles sit under their own classes */
  const css = (await import('../pages/email/v7-style.js')).EM7_CSS;
  const sels = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '').split('}').map(b => b.split('{')[0].trim()).filter(Boolean);
  assert.ok(sels.every(s => s.split(',').every(x => /\.em7|^:root/.test(x.trim()) || /^\s*$/.test(x))), 'every rule is .em7-scoped');
  /* only kit parts: the page imports no old-look chart or kit part */
  assert.ok(!/from '\.\.\/metric\/v7\.js'|import \{[^}]*\b(block|dataTable|sheet)\b[^}]*\} from '\.\.\/\.\.\/kit\.js'/.test(src('v7.js')));
  /* Cole 12-05: ember is the page accent; purple (--email) only marks the channel beside the rest of the store */
  const code = strip(src('v7.js'));
  assert.equal((code.match(/var\(--email\)/g) || []).length, 1, 'purple only as the channel series (C.email)');
  assert.ok(!/--email/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'no purple chrome in the page styles');
  assert.ok(!/--data\b/.test(code + css), 'no old data color');
  /* audit 12-06: plain words, no pale ember second series, no side stripes, the calendar Monday first with an ember today */
  for (const f of fs.readdirSync(DIR).filter(x => x.endsWith('.js'))) assert.ok(!/pulling its weight/i.test(src(f)), f + ' never says "pulling its weight"');
  assert.ok(!/em7-soft|em7-q\b|em7-ask\b/.test(code + css), 'no pale ember, no big question line');
  assert.ok(!/inset 3px 0 0/.test(css), 'no side stripe');
  assert.match(css, /\.em7-day\.today \{ box-shadow: inset 0 0 0 2px var\(--ember\); \}/);
  assert.match(code, /\['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'\]/);
  assert.ok(!/\b(card|tile)\(\{[^}]*win: W\b/.test(code), 'no card or tile pill that repeats the chip bar (the pop-ups keep it)');
});

done('email-v7');
