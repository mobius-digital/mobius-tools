// node tests/sourcefix.mjs (from profit/v6). Cole's live audit fixes (11-30), the source and data part:
//   5. every source icon on a number is focusable and has a hover and focus tooltip: where it comes from, how it is worked out
//   6. a part no read serves yet says so plainly, team only (a client never sees it); wired: conversion and add to cart rate
//   7. ad spend is the platforms' sum everywhere; Triple Whale's own spend is a hover note in the panel, only over 5%
//   9. the attribution picker offers what the reads store (First click and Last click); Triple Attribution waits on the backend
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

/* a tiny DOM, enough for the kit's h() / svgNode() / tooltip() (the same one tests/ember.mjs uses) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this._html = ''; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { this.children.push(...k); }
  replaceChildren(...k) { this.children = k; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html; }
  get content() { const html = this._html; return { firstChild: Object.assign(new El('svg'), { outerHTML: html }) }; }
  querySelector() { return null; } querySelectorAll() { return []; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null, body: null, documentElement: { dataset: { motion: 'reduced' } }, addEventListener() {} };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { APP_NAME } = await import('../config.js');
const { sourceTip, pickerModels } = await import('../sources.js');
const K = await import('../kit.js');
const { kpiTile } = await import('../kit/tile.js');
const M = await import('../metrics.js');
const { windowFor } = await import('../window.js');
const { session, setSession } = await import('../session.js');

/* every node under a node, depth first */
const all = n => (n && n.children ? [n, ...n.children.flatMap(all)] : n ? [n] : []);
const icons = n => all(n).filter(x => x && x.attrs && /\bsrci\b/.test(x.attrs.class || ''));
const attr = (n, k) => (n && n.attrs ? n.attrs[k] : undefined);

await ok('fix 5: the app icon on New customer MER and Cost per new customer says how it is worked out', () => {
  assert.equal(sourceTip({ id: 'app', formula: 'New customer sales / Ad spend' }), `Calculated by ${APP_NAME}: new customer sales / ad spend.`);
  assert.equal(sourceTip({ id: 'app', formula: 'Ad spend / New customers', note: 'Ad spend over New customers' }), `Calculated by ${APP_NAME}: ad spend / new customers.`, 'the note that restates the formula is dropped');
  assert.equal(sourceTip({ id: 'app', formula: 'Meta sales / Meta spend' }), `Calculated by ${APP_NAME}: Meta sales / Meta spend.`, 'names keep their capitals');
  assert.match(sourceTip({ id: 'shopify', formula: 'Count of paid orders' }), /^From Shopify: .*Count of paid orders\.$/);
  assert.equal(sourceTip({ id: 'mixed', formula: 'Meta + Google' }), 'All connected ad platforms plus custom ad spend, added up by ' + APP_NAME + '.', 'ad spend is one number, never framed per platform');
  assert.ok(sourceTip({ id: 'nope' }).length > 10, 'never empty');
});

await ok('fix 5: srcIcon is focusable, labeled and carries the hover and focus tooltip', () => {
  const el = K.srcIcon({ id: 'app', name: APP_NAME }, { key: 'new_customer_mer' });
  assert.equal(attr(el, 'tabindex'), '0');
  assert.equal(attr(el, 'role'), 'img');
  assert.match(attr(el, 'aria-label'), new RegExp(`Calculated by ${APP_NAME}: new customer sales / ad spend`));
  for (const t of ['pointerenter', 'focus', 'blur', 'pointerleave']) assert.ok((el.listeners[t] || []).length, 'listens for ' + t);
  assert.equal(K.srcIcon(null), null);
});

await ok('fix 5: every tile shows a focusable source icon with a tooltip (New customer MER, Cost per new customer included)', () => {
  for (const [key, id] of [['new_customer_mer', 'app'], ['cac', 'app'], ['store_mer', 'app'], ['store_sales', 'shopify'], ['ad_spend', 'mixed'], ['meta_roas', 'meta']]) {
    const t = kpiTile({ key, label: key, source: { id, name: id }, value: 2, format: 'ratio' });
    const ics = icons(t);
    assert.equal(ics.length, 1, key + ' has one source icon');
    assert.equal(attr(ics[0], 'tabindex'), '0', key + ' icon is focusable');
    assert.ok((ics[0].listeners.focus || []).length && (ics[0].listeners.pointerenter || []).length, key + ' icon has the tooltip');
  }
  const plain = kpiTile({ key: 'cac', label: 'Cost per new customer', logo: 'app', value: 40, format: 'money' });
  assert.match(attr(icons(plain)[0], 'aria-label'), /ad spend \/ new customers/, 'a logo id alone still gets the formula from the catalog');
});

await ok('fix 5: no source logo on a number surface is drawn bare (every one goes through srcIcon)', () => {
  for (const f of ['kit/tile.js', 'kit/metric.js', 'kit/bar.js', 'kit/ember.js', 'kit/blocks.js', 'kit/adcard.js', 'pages/home/index.js', 'pages/metric/index.js', 'pages/ads/shared.js', 'pages/ads/detail.js']) {
    const src = read(f);
    assert.ok(!/svgNode\(sourceLogo\(/.test(src), f + ' draws no bare source logo');
    assert.ok(/srcIcon\(/.test(src), f + ' uses srcIcon');
  }
  /* a logo inside a link or a button stays plain (no focusable inside a control): channels' linked rows, table sort heads */
  assert.match(read('kit/channels.js'), /links\[r\.id\] \? svgNode\(sourceLogo/);
});

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);
const W = () => windowFor(nl(), { preset: '7d' }, NOW);

await ok('fix 7: ad spend is the platforms\' sum and never prints the store read line', async () => {
  const m = await M.adSpend(nl(), W());
  const rows = m.breakdown.rows.reduce((t, r) => t + r.value, 0);
  assert.ok(Math.abs(m.value - rows) < 0.011, 'value is the sum of its platform rows');
  assert.ok(!/store read says|platforms say/i.test(m.stateNote || ''), 'no visible gap line');
  assert.ok(m.gap && m.gap.show === false, 'the sample store read agrees: no hover note');
});

await ok('fix 7: a gap over 5% is a hover note with its plain cause, under 5% says nothing', async () => {
  assert.equal(M.spendGap({ store: 104, platforms: 100 }).show, false, '4%: nothing');
  assert.equal(M.spendGap({ store: 106, platforms: 100 }).show, true, '6%: the hover note');
  const amz = M.spendGap({ store: 1000, platforms: 1100, rows: [{ id: 'meta', value: 1000 }, { id: 'amazon', value: 100 }] });
  assert.equal(amz.show, true);
  assert.match(amz.note, /leaves out Amazon ads .*Include Amazon/, 'Amazon ads left out of the blended spend');
  assert.match(M.spendGap({ store: 1100, platforms: 1000 }).note, /higher: it also counts spend no platform read here covers/, 'blended counts more channels');
  assert.equal(M.spendGap({ store: null, platforms: 1 }), null);
  /* the real read path: a store read that says 12% more spend than the platforms */
  await useFixtures({ client: j => ({ ...j, totals: { ...j.totals, spend: j.totals.spend * 1.12 } }) });
  const m = await M.adSpend(nl(), W());
  assert.ok(m.gap && m.gap.show, 'the gap is carried');
  assert.ok(!/store read says/i.test(m.stateNote || ''), 'and never as the state note');
  await useFixtures();
});

await ok('fix 7: the panel shows the gap only as a hover icon, Reports print no gap line', () => {
  const panel = read('pages/metric/index.js');
  assert.match(panel, /function gapIcon\(m\)[\s\S]*?!g\.show[\s\S]*?tabindex: '0'[\s\S]*?tooltip\(el/, 'icon with tooltip, only when show');
  const rep = read('pages/reports/report.js');
  assert.ok(!/Spend does not match|store read says/.test(rep), 'no visible gap line in Reports');
});

await ok('fix 6: "not connected yet" is plain words and team only; a client never sees it', () => {
  const t = K.missingText('Who saw it (age and gender): not connected yet');
  assert.deepEqual(t, { missing: true, text: `Not in ${APP_NAME} yet: Who saw it (age and gender).` });
  assert.equal(K.missingText('The store is not connected').missing, false, 'a real connection state is not a missing part');
  const s0 = session();
  setSession({ ...s0, asClient: false });
  assert.ok(K.notConnected('Landing page views: not connected yet'), 'the team sees it');
  setSession({ ...s0, asClient: true });
  assert.equal(K.notConnected('Landing page views: not connected yet'), null, 'a client does not');
  assert.ok(K.notConnected('The store is not connected'), 'a real state still shows');
  setSession({ ...s0, asClient: false });
});

await ok('fix 6: conversion and add to cart rate are wired from the hub store read', async () => {
  const f = await M.storeFunnel(nl(), W());
  assert.equal(f.state, 'ok');
  assert.ok(f.sessions > 0 && f.conversion > 0 && f.conversion < 1 && f.atcRate > 0 && f.atcRate < 1);
  assert.ok(Math.abs(f.conversion - f.orders / f.sessions) < 1e-9);
  assert.ok(!/Conversion rate and add to cart rate: not connected yet/.test(read('pages/reports/report.js')));
});

await ok('fix 9: First click and Last click are live; Triple Attribution and + views have no read yet', () => {
  const rows = pickerModels(null, { connections: ['shopify', 'triple_whale', 'meta'] });
  const by = l => rows.find(r => r.label === l);
  assert.equal(by('First click').disabled, false);
  assert.equal(by('Last click').disabled, false);
  assert.equal(by('Triple Attribution').disabled, true);
  assert.equal(by('Triple Attribution + views').disabled, true);
});

await ok('a tile with a missing value for a known reason says the reason (Plan > Profit net profit with no fixed costs)', () => {
  const words = n => (n == null ? '' : n.nodeType === 3 ? String(n.text) : typeof n === 'string' ? n : (n.children || []).map(words).join(''));
  assert.match(words(kpiTile({ key: 'net_profit', label: 'Net profit', value: null, format: 'money' })), /No data/);
  const t = kpiTile({ key: 'net_profit', label: 'Net profit', value: null, format: 'money', none: 'No fixed costs', cmp: 'Add fixed costs in Brand settings' });
  assert.match(words(t), /No fixed costs/); assert.ok(!/No data/.test(words(t)));
  assert.match(words(t), /Add fixed costs in Brand settings/);
});

await ok('add to cart counts visits with the event (both looks); clicks only when a caller asks for them (GA4 addToCarts is an event count)', () => {
  const ga = { cur: { sessions: 1000, addToCarts: 400, checkouts: 90, ecommercePurchases: 20, atcSessions: 100, checkoutSessions: 40 }, prev: { sessions: 800, addToCarts: 200, checkouts: 50, ecommercePurchases: 10, atcSessions: 80, checkoutSessions: 30 }, days: [] };
  const step = (f, id) => f.steps.find(s => s.id === id);
  const v7 = M.websiteFunnelFrom({ ga }, { win: W(), visits: true });
  assert.equal(step(v7, 'carts').value, 100); assert.equal(step(v7, 'carts').prev, 80); assert.equal(step(v7, 'checkouts').value, 40);
  const v6 = M.websiteFunnelFrom({ ga }, { win: W() });
  assert.equal(step(v6, 'carts').value, 400); assert.equal(step(v6, 'checkouts').value, 90);
  const old = M.websiteFunnelFrom({ ga: { ...ga, cur: { sessions: 1000, addToCarts: 400, checkouts: 90, ecommercePurchases: 20 } } }, { win: W(), visits: true });
  assert.equal(step(old, 'carts'), undefined, 'a failed visits read shows no add to cart step, never the event count');
});

await ok('connections show proper names in the new look and the raw list in the old', async () => {
  const { connectionRows } = await import('../pages/settings/model.js');
  const names = o => connectionRows({ connections: ['ga4', 'gsc', 'weird_thing'] }, null, o).map(r => r.name);
  assert.deepEqual(names({ plain: true }), ['Shopify', 'Google Analytics', 'Google Search Console', 'Weird Thing']);
  assert.deepEqual(names(), ['Shopify', 'ga4', 'gsc', 'weird_thing']);
});

done('sourcefix');
