// node tests/adpop-v7.mjs (from profit/v6). The ad pop-out in the new look (pages/ads/adpop-v7.js, detail.js daysTabV7):
// the On and Off stretches cover every day (an off gap is a labeled Off stretch with its dates, and the Change Log says
// why), the day chart's rows (a missing day is an Off day; ROAS = sales / spend; orders as read), the chart's tooltip per
// day, the day table folded under "Show the days", the ad set strip, and the old look unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), svgNode() (the markup kept on the node) and a tooltip */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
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
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, ...e }); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
  get clientWidth() { return 680; }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const e = new El('svg'); e._html = this._html; return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join('') + (this.tagName === 'SVG' ? '' : ''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  byClass(c) { return this.all(x => x.className.split(' ').includes(c)); }
  querySelector(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1))[0] || null : this.all(c => c.tagName === sel.toUpperCase())[0] || null; }
  querySelectorAll(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1)) : []; }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const V = await import('../pages/ads/adpop-v7.js');
const { ctrFrequency } = await import('../pages/ads/adcharts.js');
const { isV7 } = await import('../look.js');
const { ADPOP_V7_CSS } = await import('../pages/ads/adpop-v7-style.js');
const text = n => (n ? n.textContent : '');

/* an ad: on Nov 1 to 3, no rows Nov 4 and 5, a zero spend row Nov 6, on again Nov 7 and 8 */
const DAYS = [
  { date: '2026-11-01', spend: 100, revenue: 250, purchases: 3 },
  { date: '2026-11-02', spend: 120, revenue: 180, purchases: 2 },
  { date: '2026-11-03', spend: 80, revenue: null, purchases: null, pending: true },
  { date: '2026-11-06', spend: 0, revenue: 0, purchases: 0 },
  { date: '2026-11-07', spend: 90, revenue: 300, purchases: 4 },
  { date: '2026-11-08', spend: 110, revenue: 220, purchases: 2 },
];

await ok('the On and Off stretches cover every day, the gap an Off stretch with its dates', () => {
  const segs = V.onOffSegments(DAYS);
  assert.deepEqual(segs.map(s => [s.state, s.from, s.to, s.days]), [
    ['on', '2026-11-01', '2026-11-03', 3], ['off', '2026-11-04', '2026-11-06', 3], ['on', '2026-11-07', '2026-11-08', 2]]);
  assert.equal(segs[0].spend, 300);
  assert.equal(segs[1].spend, 0);
  assert.equal(segs.reduce((t, s) => t + s.days, 0), 8, 'no day is left out');
  for (let i = 1; i < segs.length; i++) assert.equal(V.nextDay(segs[i - 1].to), segs[i].from, 'each stretch starts the day after the last one ends');
});

await ok('an ad that is off now runs Off to the end of the window; launch starts at the first spend', () => {
  const segs = V.onOffSegments([{ date: '2026-10-30', spend: 0 }, ...DAYS], { to: '2026-11-11' });
  assert.equal(segs[0].from, '2026-11-01', 'a zero day before launch is not a stretch');
  assert.deepEqual(segs[segs.length - 1], { state: 'off', from: '2026-11-09', to: '2026-11-11', days: 3, spend: 0 });
  assert.deepEqual(V.onOffSegments([]), []);
});

await ok('the Change Log explains a stretch by its category, never by the words in its summary', () => {
  const segs = V.onOffSegments(DAYS);
  /* the real metawrite lines carry both words: a pause reads "ACTIVE", a resume reads "PAUSED" */
  const pause = { day: '2026-11-03', at: '2026-11-03T22:00:00Z', actor: 'Cole', category: 'ad_paused', summary: 'Turn off ad "BF Bundle | Video A": ACTIVE \u2192 PAUSED' };
  const resume = { day: '2026-11-07', at: '2026-11-07T14:00:00Z', actor: 'Ava', category: 'ad_relaunched', summary: 'Turn on ad "BF Bundle | Video A": PAUSED \u2192 ACTIVE' };
  assert.equal(V.offReason(segs[1], [resume, pause]), pause, 'the Off stretch is the pause, not the resume that says PAUSED');
  assert.equal(V.offReason(segs[2], [pause, resume]), resume, 'the On stretch is the resume, not the pause that says ACTIVE');
  /* no category names nobody, whatever the summary says; a copy edit or budget never explains a stretch */
  assert.equal(V.offReason(segs[1], [{ ...pause, category: null }]), null);
  assert.equal(V.offReason(segs[1], [{ day: '2026-11-04', category: 'ad_copy', summary: 'Copy: "Turn it off and on" headline' }]), null);
  assert.equal(V.offReason(segs[1], [{ day: '2026-11-04', category: 'budget', summary: 'Budget $50 to $60, paused set kept' }]), null);
  assert.equal(V.offReason(segs[1], [{ ...pause, category: 'adset_paused', day: '2026-11-05' }]).category, 'adset_paused');
  assert.equal(V.isOnOff({ category: 'campaign_relaunched' }), true);
  assert.equal(V.isOnOff({ category: 'ad_copy', summary: 'Turn off' }), false);
});

await ok('the timeline labels every stretch with its dates; an Off stretch says Off and why', () => {
  const node = V.onOffTimeline({ segments: V.onOffSegments(DAYS), changes: [{ at: '2026-11-03T22:00:00Z', actor: 'Cole', category: 'ad_paused', summary: 'Turn off ad "BF Bundle | Video A": ACTIVE \u2192 PAUSED' }], tz: 'America/Chicago', cur: 'USD' });
  const segs = node.byClass('v7-seg');
  assert.equal(segs.length, 3);
  assert.deepEqual(segs.map(s => s.className), ['v7-seg on', 'v7-seg off', 'v7-seg on']);
  assert.equal(text(segs[1]), 'OffNov 4 to Nov 6');
  assert.equal(segs[1].style.flexGrow, '3', 'width follows the days');
  const rows = node.querySelector('ol').children;
  assert.equal(rows.length, 3);
  const off = rows.find(r => r.className === 'off');
  assert.match(text(off), /Off.*Nov 4 to Nov 6.*3 days.*Turned off Nov 3 by Cole/);
  assert.match(text(rows.find(r => text(r).includes('Nov 1 to Nov 3'))), /\$300(\.00)? spent/);
  assert.equal(node.byClass('v7-mk').length, 1, 'the change is marked');
  const noLog = V.onOffTimeline({ segments: V.onOffSegments(DAYS), changes: [], logRead: false });
  assert.match(text(noLog), /Change Log did not answer/);
  assert.match(text(V.onOffTimeline({ segments: V.onOffSegments(DAYS), changes: [] })), /No spend/, 'an unexplained Off stretch still says No spend');
  const noCat = V.onOffTimeline({ segments: V.onOffSegments(DAYS), changes: [{ at: '2026-11-03T22:00:00Z', actor: 'Cole', summary: 'Turn off ad "X": ACTIVE \u2192 PAUSED' }] });
  assert.doesNotMatch(text(noCat), /by Cole/, 'a row with no category names nobody');
  /* no time zone: the brand default (Central), never the machine's: 03:30Z on Nov 4 is Nov 3 in Chicago */
  const late = V.changesWithDay([{ at: '2026-11-04T03:30:00Z' }], null);
  assert.equal(late[0].day, '2026-11-03');
});

await ok('the day chart rows: every date, a missing day Off, ROAS = sales / spend, orders as read', () => {
  const rows = V.dayRows(DAYS, { from: '2026-11-02', to: '2026-11-07' });
  assert.deepEqual(rows.map(r => r.date), ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']);
  assert.deepEqual(rows.map(r => r.off), [false, false, true, true, true, false]);
  assert.equal(rows[0].roas, 180 / 120);
  assert.equal(rows[0].sales, 180);
  assert.equal(rows[0].orders, 2);
  assert.equal(rows[1].roas, null, 'no sales read is no ROAS, never 0');
  assert.equal(rows[1].pending, true);
  assert.equal(rows[2].spend, null);
  assert.deepEqual(V.dayRows(DAYS, { from: '2026-12-01', to: '2026-12-05' }), []);
  const sc = V.dayScale(rows);
  assert.ok(sc.top >= 300 && sc.step > 0);
});

await ok('the day chart: a bar per day with spend, an Off mark per Off day, a sales line, a tooltip per day', async () => {
  const rows = V.dayRows(DAYS, {});
  const node = V.dayChart({ rows, width: 680, salesLabel: 'Sales, Last click', cur: 'USD' });
  const svg = node.byClass('v7-chart')[0].children[0];
  const m = svg._html;
  assert.equal((m.match(/v7-bar/g) || []).length, 5);
  assert.equal((m.match(/v7-offmk/g) || []).length, 3);
  assert.equal((m.match(/class="v7-sales"/g) || []).length, 2, 'the line breaks across the Off days');
  assert.match(m, /class="v7-gl"/);
  assert.doesNotMatch(m, /ac-shade|surface-3/);
  assert.match(text(node.byClass('v7-legend')[0]), /Ad spend, Meta.*Sales, Last click.*Off, no spend/);
  const wrap = node.byClass('v7-chart')[0], tip = node.byClass('v7-tip')[0];
  await wrap.fire('keydown', { key: 'Home' });
  assert.match(tip.innerHTML, /Nov 1/);
  assert.match(tip.innerHTML, /<span>ROAS<\/span><b>2\.50x<\/b>/);
  assert.match(tip.innerHTML, /<span>Orders<\/span><b>3<\/b>/);
  assert.match(tip.innerHTML, /Sales, Last click/);
  await wrap.fire('keydown', { key: 'ArrowRight' }); await wrap.fire('keydown', { key: 'ArrowRight' }); await wrap.fire('keydown', { key: 'ArrowRight' });
  assert.match(tip.innerHTML, /Nov 4.*Off, no spend/);
  assert.ok(tip.classList.contains('on'));
  /* the goal: sales that would meet it each day (spend x goal), dashed, broken on Off days, in the legend and tooltip */
  const g = V.dayChart({ rows, width: 680, salesLabel: 'Sales, Last click', cur: 'USD', goal: 2.2 });
  const gm = g.byClass('v7-chart')[0].children[0]._html;
  assert.equal((gm.match(/class="v7-goal"/g) || []).length, 2);
  assert.match(text(g.byClass('v7-legend')[0]), /Sales at goal 2\.20x/);
  await g.byClass('v7-chart')[0].fire('keydown', { key: 'Home' });
  assert.match(g.byClass('v7-tip')[0].innerHTML, /<span>Sales at goal<\/span><b>\$220(\.00)?<\/b>/);
  assert.ok(V.dayScale(rows, 2.2).top >= 120 * 2.2, 'the scale holds the goal line');
  assert.doesNotMatch(node.byClass('v7-chart')[0].children[0]._html, /v7-goal/, 'no goal, no line');
  const lead = V.dayChart({ rows, width: 680, spendOnly: true, goal: 2.2 });
  assert.doesNotMatch(lead.byClass('v7-chart')[0].children[0]._html, /v7-goal/, 'a lead ad has no ROAS goal line');
  assert.doesNotMatch(lead.byClass('v7-chart')[0].children[0]._html, /v7-sales/);
});

await ok('the day table is folded under "Show the days", closed, with the same columns', () => {
  const d = V.daysFold({ days: DAYS, model: 'Last click', cur: 'USD' });
  assert.equal(d.tagName, 'DETAILS');
  assert.equal(d.hasAttribute('open'), false);
  assert.match(text(d.children[0]), /^Show the days6 days$/);
  const ths = d.all(x => x.tagName === 'TH').map(text);
  assert.deepEqual(ths, ['Day', 'Spend', 'Sales, Last click', 'Orders']);
  assert.equal(d.all(x => x.tagName === 'TR').length, 7);
  assert.match(text(d.all(x => x.tagName === 'TR')[1]), /^Nov 8/, 'newest first, as before');
  assert.equal(V.daysFold({ days: [] }), null);
});

await ok('the ad set strip keeps the set in view: name, read, spend, ROAS, sales, share', () => {
  const s = V.setStrip({ name: 'New people', spend: 1000, roas: 2.4, cpa: 40, purchases: 25, share: 0.31, read: { state: 'meeting', words: 'Meeting goal' }, lead: false }, { goal: 2, cur: 'USD' });
  assert.match(text(s), /Its ad setNew peopleMeeting goal/);
  assert.match(text(s), /ROAS2\.40x/);
  assert.match(text(s), /This ad’s share31%/);
  assert.equal(V.setStrip(null), null);
});

await ok('the old look is unchanged: no v7 code runs, its timeline, shaded CTR chart and open day table stay', () => {
  assert.equal(isV7(), false, 'node is the old look');
  const d = src('pages/ads/detail.js');
  assert.match(d, /tab === 'days'\) return body\.append\(isV7\(\) \? daysTabV7\(o, cur, model\) : daysTab\(o, cur, model\)\)/);
  assert.match(d, /if \(!v7\) return null;\s+if \(!v7Styles\) v7Styles = import\('\.\/adpop-v7-style\.js'\)/, 'the styles load only in the new look');
  assert.match(d, /const v7s = v7StylesNow\(\);\s+if \(v7s && !v7Ready\)/, 'the panel waits for its styles in the new look');
  assert.doesNotMatch(d, /^import .*adpop-v7-style/m, 'the styles never load in the old look');
  assert.match(d, /tab: isV7\(\) \? tabFromAddress\(\) : undefined/);
  /* the old daysTab still draws its open table and the old timeline */
  const old = d.slice(d.indexOf('function daysTab('), d.indexOf('function daysTabV7('));
  assert.match(old, /timeline\(\{ spans: spansFrom\(all\)/);
  assert.match(old, /h\('table', \{ class: 'st' \}/);
  assert.doesNotMatch(old, /daysFold|dayChart\(|rule: true/);
  assert.match(d, /const chart = isV7\(\) \? lazyPanel\(/);
  const cf = ctrFrequency({ days: [{ date: '2026-11-01', ctr: 0.01, frequency: 1.1 }, { date: '2026-11-02', ctr: 0.012, frequency: 1.2 }], fade: { from: '2026-11-02', ctr: 0.1, frequency: 0.1 }, words: 'CTR up 10%' });
  const svgs = cf.all(x => x.tagName === 'SVG').map(x => x._html).join('');
  assert.match(svgs, /class="ac-shade"/);
  assert.doesNotMatch(svgs, /ac-rule/);
  assert.match(text(cf), /Last 7 days shaded/);
  const cf7 = ctrFrequency({ days: [{ date: '2026-11-01', ctr: 0.01, frequency: 1.1 }, { date: '2026-11-02', ctr: 0.012, frequency: 1.2 }], fade: { from: '2026-11-02', ctr: 0.1, frequency: 0.1 }, words: 'CTR up 10%', rule: true });
  const s7 = cf7.all(x => x.tagName === 'SVG').map(x => x._html).join('');
  assert.match(s7, /class="ac-rule"/); assert.doesNotMatch(s7, /ac-shade/);
  /* an Off day breaks the CTR and frequency lines in the new look; the old look joins its rows as before */
  const gapDays = [{ date: '2026-11-01', ctr: 0.01, frequency: 1.1 }, { date: '2026-11-02', ctr: 0.012, frequency: 1.2 }, { date: '2026-11-03', ctr: null, frequency: null }, { date: '2026-11-04', ctr: 0.011, frequency: 1.3 }, { date: '2026-11-05', ctr: 0.013, frequency: 1.4 }];
  const broke = ctrFrequency({ days: gapDays, rule: true }).all(x => x.tagName === 'SVG').map(x => x._html).join('');
  assert.equal((broke.match(/<path class="ac-line"/g) || []).length, 2);
  assert.equal((broke.match(/<path class="ac-line2"/g) || []).length, 2);
  const joined = ctrFrequency({ days: gapDays }).all(x => x.tagName === 'SVG').map(x => x._html).join('');
  assert.equal((joined.match(/<path class="ac-line"/g) || []).length, 1, 'old look: one line, as before');
  assert.doesNotMatch(text(cf7), /shaded/);
  assert.doesNotMatch(src('pages/ads/style.js'), /adx-v7|v7-/, 'the old styles are untouched');
  assert.match(src('pages/ads/model.js'), /export function adChanges/, 'the old timeline keeps its own change filter');
});

await ok('every new look rule sits behind html[data-look="v7"] .adx-v7, with no cream fill', () => {
  const css = ADPOP_V7_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = [];
  css.replace(/([^{}]+)\{[^{}]*\}/g, (_, sel) => { sels.push(sel.trim()); return ''; });
  const flat = sels.filter(x => !x.startsWith('@media'));
  assert.ok(flat.length > 20);
  for (const sel of flat) for (const one of sel.split(',')) assert.match(one.trim().replace(/^@media[^{]*/, ''), /^:root\[data-look="v7"\](:not\(\[data-theme="light"\]\))?(\[data-theme="dark"\])? \.adx-v7/, one);
  assert.doesNotMatch(css, /surface-3|bg-sunk|--rail/);
});

await ok('fold-in: the look is read per render, so switching looks without a reload still gets the styles', () => {
  const d = src('pages/ads/detail.js');
  /* nothing at module level decides the look: no top-level isV7() call outside a function */
  const top = d.split(/\r?\n/).filter(l => /^(const|let|var|if) /.test(l) && /isV7\(\)/.test(l));
  assert.deepEqual(top, [], 'no module-level look read');
  assert.match(d, /export function v7StylesNow\(v7 = isV7\(\)\)/);
  const render = d.slice(d.indexOf('render(body, { tab }) {'), d.indexOf("if (tab === 'days')"));
  assert.match(render, /v7StylesNow\(\)/, 'read inside render');
});

await ok('fold-in: the timeline hovers use the one shared box (markHover), never the delayed tooltip()', () => {
  const a = src('pages/ads/adpop-v7.js');
  assert.doesNotMatch(a, /tooltip\(/, 'adpop-v7.js has no delayed tooltip');
  assert.equal((a.match(/markHover\(/g) || []).length, 2, 'the stretch and the change mark');
  const c = src('pages/ads/adcharts.js');
  const tl = c.slice(c.indexOf('export function timeline('));
  assert.equal((tl.match(/if \(isV7\(\)\) markHover\(/g) || []).length, 2, 'the new look: both timeline hovers are markHover');
  assert.equal((tl.match(/else tooltip\(/g) || []).length, 2, 'the old look keeps its tooltip');
  /* the hover content: the stretch's dates, its days and spend, and why */
  const node = V.onOffTimeline({ segments: V.onOffSegments(DAYS), changes: [{ at: '2026-11-03T22:00:00Z', actor: 'Cole', category: 'ad_paused', summary: 'Turn off' }], tz: 'America/Chicago', cur: 'USD' });
  const seg = node.byClass('v7-seg')[1];
  assert.ok(seg.listeners.pointerenter && seg.listeners.focus, 'the stretch is wired to the shared box');
  const mk = node.byClass('v7-mk')[0];
  assert.ok(mk.listeners.pointerenter && mk.listeners.click, 'the mark is wired to the shared box and still says the change on click');
});

await ok('fold-in: a change mark stays on its true day even when a tiny Off stretch is widened to its minimum', () => {
  /* 20 days on, 1 day off, 20 days on: the Off stretch is far under 30px of a 680px bar and gets widened */
  const days = [];
  for (let i = 1; i <= 41; i++) { const d = '2026-10-' + String(i).padStart(2, '0'); if (i <= 31) days.push({ date: d, spend: i === 21 ? 0 : 50, revenue: 0, purchases: 0 }); }
  for (let i = 1; i <= 10; i++) days.push({ date: '2026-11-' + String(i).padStart(2, '0'), spend: 50, revenue: 0, purchases: 0 });
  const segs = V.onOffSegments(days);
  assert.deepEqual(segs.map(x => [x.state, x.days]), [['on', 20], ['off', 1], ['on', 20]]);
  /* the mark on the Off day sits in the Off stretch, at its middle; one on Nov 10 at the last day's middle */
  assert.deepEqual(V.markAt(segs, '2026-10-21'), { seg: 1, left: 50 });
  assert.deepEqual(V.markAt(segs, '2026-10-01'), { seg: 0, left: 2.5 });
  assert.deepEqual(V.markAt(segs, '2026-11-10'), { seg: 2, left: 97.5 });
  assert.deepEqual(V.markAt(segs, '2026-09-01'), { seg: 0, left: 2.5 }, 'before the first stretch: its first day');
  const node = V.onOffTimeline({ segments: segs, changes: [{ at: '2026-10-21T18:00:00Z', actor: 'Cole', category: 'ad_paused', summary: 'Turn off' }, { at: '2026-10-22T18:00:00Z', actor: 'Cole', category: 'ad_resumed', summary: 'Turn on' }], tz: 'America/Chicago', cur: 'USD' });
  const rail = node.byClass('v7-tl-rail')[0];
  const rsegs = rail.children;
  assert.deepEqual(rsegs.map(r => [r.className, r.style.flexGrow]), node.byClass('v7-seg').map(x => [x.className.replace('v7-seg', 'v7-rseg'), x.style.flexGrow]), 'the rail mirrors the bar stretch for stretch');
  assert.equal(rsegs[1].children.length, 1, 'the pause sits inside the Off stretch');
  assert.equal(rsegs[1].children[0].style.left, '50%');
  assert.equal(rsegs[2].children.length, 1, 'the resume sits inside the On stretch after it');
  assert.equal(rsegs[2].children[0].style.left, '2.5%');
  /* the CSS gives the rail stretches the same minimum widths as the bar's */
  const css = ADPOP_V7_CSS;
  assert.match(css, /\.v7-seg \{[^}]*min-width: 4px/); assert.match(css, /\.v7-rseg \{[^}]*min-width: 4px/);
  assert.match(css, /\.v7-seg\.off \{[^}]*min-width: 30px/); assert.match(css, /\.v7-rseg\.off \{[^}]*min-width: 30px/);
  assert.match(css, /\.v7-tl-rail \{[^}]*display: flex; gap: 2px/); assert.match(css, /\.v7-tl-track \{[^}]*gap: 2px/);
});

await ok('no dashes in the new code and copy', () => {
  const dash = new RegExp(String.fromCharCode(0x2014) + '|' + String.fromCharCode(0x2013));
  for (const f of ['pages/ads/adpop-v7.js', 'pages/ads/adpop-v7-style.js', 'tests/adpop-v7.mjs']) assert.doesNotMatch(src(f), dash, f);
});

done('adpop-v7.mjs');
