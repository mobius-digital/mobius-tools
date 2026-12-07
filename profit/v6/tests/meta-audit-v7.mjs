// node tests/meta-audit-v7.mjs (from profit/v6). The Ads > Meta fixes from the 2026-12-06 audit (group A):
//   line 10  an ad's own status: on, held (its ad set or campaign is off, the ad's switch is still on), off, gone, and
//            "not read yet" (never drawn as Off); the status move for a held ad is a pause, not a resume;
//   line 16  one verdict rule: "Is Meta paying back?" agrees with the ROAS and CPA tiles beside it;
//   line 17  the source badge is Meta's when the numbers are Meta's own (VetriPaws), never Triple Whale's;
//   line 15  the tree fits its card at 1280 (Delivery steps out under 1180, long names and calls wrap);
//   line 36  small-spend ads read "Too early", never red; 37 / 38 the gap row opens and carries the spend gap;
//   line 40  the ad's funnel names the biggest drop from the click onward; no AI block in Data only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';

class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: c => (cls.has(c) ? cls.delete(c) : cls.add(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null).map(c => (typeof c === 'string' ? { nodeType: 3, text: c } : c))); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const e = new El('svg'); e._html = this._html; return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { paybackLine, resultsBadge, adStatusOf, adEarly, treeTotals, SPEND_FLOOR, AD_REVIEW } = await import('../pages/ads/v7-model.js');
const E = await import('../pages/ads/edit-model.js');
const { funnel } = await import('../kit/v7.js');

const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const fmt = { ratio: v => v.toFixed(2) + 'x', money: v => '$' + v.toFixed(2) };

await ok('line 10: an ad with no status is "not read yet", never Off, and has no switch', () => {
  for (const s of [null, undefined, '']) {
    const a = adStatusOf(s);
    assert.equal(a.state, 'unknown'); assert.equal(a.can, false); assert.notEqual(a.word, 'Off');
  }
});
await ok('line 10: on, off, gone, and held (ad set or campaign off: the ad\'s own switch reads on)', () => {
  assert.deepEqual([adStatusOf('ACTIVE').state, adStatusOf('ACTIVE').on, adStatusOf('ACTIVE').can], ['on', true, true]);
  assert.deepEqual([adStatusOf('PAUSED').state, adStatusOf('PAUSED').on], ['off', false]);
  assert.equal(adStatusOf('ARCHIVED').state, 'gone'); assert.equal(adStatusOf('ARCHIVED').can, false);
  assert.equal(adStatusOf('DELETED').word, 'Deleted');
  const held = adStatusOf('ADSET_PAUSED');
  assert.equal(held.state, 'held'); assert.equal(held.on, true); assert.equal(held.can, true); assert.match(held.word, /ad set is off/);
  assert.match(adStatusOf('CAMPAIGN_PAUSED').word, /campaign is off/);
});
await ok('line 10: the switch on a held ad pauses the ad itself (its own status is on), the same Meta write as an ad set', () => {
  const ad = { id: '9001', level: 'ad', name: 'Held ad', status: 'ADSET_PAUSED' };
  assert.equal(E.statusMove(ad, {}).kind, 'pause');
  assert.equal(E.statusMove({ ...ad, status: 'PAUSED' }, {}).kind, 'resume');
  /* an ad set is never "held" by this rule: its own CAMPAIGN_PAUSED reads off */
  assert.equal(E.statusMove({ id: '77', level: 'adset', name: 'Set', status: 'CAMPAIGN_PAUSED' }, {}).kind, 'resume');
});
await ok('line 10: the tree reads each ad\'s own status and gives ads the same switch as ad sets', () => {
  const m = src('pages/ads/meta7.js');
  assert.match(m, /adStatusOf\(r\.status\)/);
  assert.match(m, /l7-tdot unk/);
  assert.match(src('v7-system.css'), /\.l7-tdot\.unk/);
});

await ok('line 16: Yes only when every set goal is met; a red CPA beside a good ROAS never reads plain Yes', () => {
  const good = paybackLine({ roas: 3, goal: 2.5, cpa: 40, goalCost: 50, fmt });
  assert.equal(good.tone, 'good'); assert.match(good.text, /^Yes: /);
  const mixed = paybackLine({ roas: 3, goal: 2.5, cpa: 62, goalCost: 50, fmt });
  assert.equal(mixed.tone, 'mixed'); assert.match(mixed.text, /^Yes on ROAS, but CPA is \$12\.00 over goal/);
  const other = paybackLine({ roas: 2, goal: 2.5, cpa: 40, goalCost: 50, fmt });
  assert.equal(other.tone, 'mixed'); assert.match(other.text, /^Yes on CPA, but ROAS is under goal/);
  const bad = paybackLine({ roas: 2, goal: 2.5, cpa: 62, goalCost: 50, fmt });
  assert.equal(bad.tone, 'bad'); assert.match(bad.text, /^Not yet: /);
  assert.match(paybackLine({ roas: 2, fmt }).text, /No Meta goal set yet/);
  assert.equal(paybackLine({ roas: null, goal: 2.5, fmt }), null);
  for (const r of [good, mixed, other, bad]) { assert.doesNotMatch(r.text, /null|undefined|NaN/); assert.doesNotMatch(r.text, DASH); }
});
await ok('line 17: Meta\'s own numbers carry the Meta badge, never Triple Whale', () => {
  assert.equal(resultsBadge({ noTw: true }), 'meta');
  assert.equal(resultsBadge({ model: 'platform' }), 'meta');
  assert.equal(resultsBadge({ resultsId: 'meta' }), 'meta');
  assert.equal(resultsBadge({ model: 'lastPlatformClick' }), 'tw');
  const m = src('pages/ads/meta7.js');
  assert.match(m, /this\.res = resultsBadge\(/);
  assert.doesNotMatch(m, /src: 'tw'/);
});
await ok('line 15: the tree fits 1280 (Delivery steps out under 1180, names and calls wrap)', () => {
  const m = src('pages/ads/meta7.js'), css = src('v7-system.css');
  assert.match(m, /key: 'delivery'[^}]*cls: 'm7-wide'/);
  assert.match(css, /@container \(max-width: 1180px\) \{ \.l7-meta2 \.l7-tbl \.m7-wide \{ display: none/);
  assert.match(css, /\.l7-meta2 \.l7-tree span\.l7-tlab > span:not\(\.l7-tthumb\) \{ white-space: normal/);
  assert.match(css, /\.l7-meta2 \.l7-tree td\.tcall \.l7-callp \{ white-space: normal/);
});
await ok('line 36: adEarly, a $5 ad with a ROAS-only goal and unknown age is too early; a spent one is judged', () => {
  /* ROAS goal 2.5, AOV $100: the implied goal cost is $40, so the wait is $80 */
  assert.equal(adEarly({ spend: 5, roas: 0, purchases: 0 }, { goal: 2.5, aov: 100 }), true);
  assert.equal(adEarly({ spend: 60, roas: 0, purchases: 0 }, { goal: 2.5, aov: 100 }), true);
  assert.equal(adEarly({ spend: 200, roas: 0.5, purchases: 1 }, { goal: 2.5, aov: 100 }), false);
  /* ROAS goal with no AOV known and unknown age: the spend floor stands in */
  assert.equal(adEarly({ spend: 5, roas: 0 }, { goal: 2.5 }), true);
  assert.equal(adEarly({ spend: SPEND_FLOOR + 10, roas: 0.4 }, { goal: 2.5 }), false);
  /* CPA goal: under 2x goal spent is too early, past it with 3+ days is judged */
  assert.equal(adEarly({ spend: 60, cpa: null, purchases: 0, age: 10 }, { goalCost: 50 }), true);
  assert.equal(adEarly({ spend: 140, cpa: 140, purchases: 1, age: 10 }, { goalCost: 50 }), false);
  /* one day live is too early whatever was spent */
  assert.equal(adEarly({ spend: 500, cpa: 500, purchases: 1, age: 1 }, { goalCost: 50 }), true);
  /* lead ads are judged on cost per lead elsewhere, never "Too early" here */
  assert.equal(adEarly({ spend: 5, lead: true }, { goal: 2.5, aov: 100 }), false);
  assert.equal(adEarly(null, {}), false);
});
await ok('line 36: the tree and the ad pop-out show "Too early" instead of a goal tone', () => {
  const m = src('pages/ads/meta7.js');
  assert.match(m, /'Too early'/);
  assert.match(m, /early: this\.early\(ad\)/);
  assert.match(src('v7-system.css'), /\.m7-early \{/);
});
await ok('lines 37 and 38: treeTotals, the Total is the tile spend and the gap line carries what the rows miss', () => {
  const rows = [{ spend: 300, revenue: 900, purchases: 9 }, { spend: 100, revenue: 50, purchases: 2, lead: true }];
  const total = { spend: 380, revenue: 1000, purchases: 12 };
  const r = treeTotals({ rows, total, tileSpend: 450, same: true });
  assert.equal(r.totSpend, 450);
  /* spend counts every row (lead too); sales skip the lead row; orders count every row */
  assert.deepEqual(r.gap, { spend: 50, sales: 100, orders: 1 });
  /* rows plus the gap add up to the Total */
  assert.equal(rows.reduce((s, x) => s + x.spend, 0) + r.gap.spend, r.totSpend);
  /* other dates than the tile: the Total falls back to the summed total */
  assert.equal(treeTotals({ rows, total, tileSpend: 450, same: false }).totSpend, 380);
  /* nothing at or over $1 / 1 order missing: no gap line */
  const even = treeTotals({ rows: [{ spend: 100, revenue: 200, purchases: 2 }], total: { spend: 100.4, revenue: 200.5, purchases: 2 }, tileSpend: 100.4 });
  assert.equal(even.gap, null);
  /* a gap in sales only: spend and orders read null, never 0 or negative */
  const salesOnly = treeTotals({ rows: [{ spend: 100, revenue: 200, purchases: 2 }], total: { spend: 100, revenue: 260, purchases: 2 }, tileSpend: 100 });
  assert.deepEqual(salesOnly.gap, { spend: null, sales: 60, orders: null });
  const m = src('pages/ads/meta7.js');
  assert.match(m, /openGap\(/);
  assert.match(m, /treeTotals\(/);
});
await ok('reviewer 1: an ad in review or with issues reads On with a label, and its switch pauses', () => {
  for (const [s, label] of Object.entries(AD_REVIEW)) {
    const a = adStatusOf(s);
    assert.equal(a.state, 'review'); assert.equal(a.on, true); assert.equal(a.can, true); assert.equal(a.label, label);
    assert.notEqual(a.word, 'Off');
    assert.equal(E.statusMove({ id: '9002', level: 'ad', name: 'Just launched', status: s }, {}).kind, 'pause');
  }
  assert.equal(adStatusOf('PENDING_REVIEW').label, 'In review');
  /* a paused ad still resumes; an ad set keeps reading its own status */
  assert.equal(E.statusMove({ id: '9003', level: 'ad', name: 'Off ad', status: 'PAUSED' }, {}).kind, 'resume');
});
await ok('reviewer 4: a CPA-only goal with no orders is neutral, never a green Yes on 0.00x', () => {
  const none = paybackLine({ roas: 0, goalCost: 50, cpa: null, fmt });
  assert.equal(none.tone, null); assert.equal(none.text, 'No sales yet in these dates.');
  const some = paybackLine({ roas: 1.2, goalCost: 50, cpa: null, fmt });
  assert.equal(some.tone, null); assert.match(some.text, /^1\.20x ROAS\. No CPA yet/);
  for (const r of [none, some]) { assert.doesNotMatch(r.text, /null|undefined|NaN/); assert.doesNotMatch(r.text, DASH); }
});
await ok('line 40: the biggest drop is named from the click onward', () => {
  const steps = [{ label: 'Impressions', value: 100000 }, { label: 'Link clicks', value: 900 }, { label: 'Adds to cart', value: 300 }, { label: 'Checkouts', value: 60 }, { label: 'Orders', value: 50 }];
  const worstAt = el => el.children.findIndex(li => li.all(x => x.tagName === 'EM').some(x => x.textContent === 'Biggest drop'));
  assert.equal(worstAt(funnel({ steps })), 1, 'with no dropFrom, impressions to clicks is the worst');
  assert.equal(worstAt(funnel({ steps, dropFrom: 2 })), 3, 'from the click onward: carts to checkouts');
  assert.match(src('pages/ads/meta7.js'), /dropFrom: Math\.max\(1, steps\.findIndex\(x => x\[0\] === 'Link clicks'\) \+ 1\)/);
});
await ok('line 40: no AI suggestion block in Data only (the section is "Against goal" until a call arrives); no dashes', () => {
  const m = src('pages/ads/meta7.js');
  assert.match(m, /'Against goal'/);
  assert.doesNotMatch(src('pages/ads/v7-model.js'), DASH);
  assert.doesNotMatch(m, DASH);
});

done('meta-audit-v7.mjs');
