// node tests/globals-v7.mjs (from profit/v6). Cole's global rules in the new look (Dec 1 walkthrough, "Everywhere"),
// and the old look unchanged:
//   1. one Refresh at the top: no "Read again", "Updated", "read N min ago" or "Last read" in a block on Library,
//      Creators, Tracking, Google, TikTok and Amazon (kit staleStamp, ads syncedItem, sourceLine, metric card), and each
//      page gives its read time to setHead({ asOf, sources }) so the Refresh dot shows a late source;
//   2. no "how to use this page" footer (Channel overlap, Creators);
//   3. pop-up and sheet footers fold into one ⋯ in the head (kit/more.js through kit/panel.js and kit/overlay.js);
//   4. Home draws the saved layout on one even grid (kit/layout.js evenSpans), sizes kept as saved.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* a tiny DOM, enough for h(), swap(), the kit panel and the sheet (as tests/orders.mjs) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: (...c) => c.forEach(x => cls.add(x)), remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k); }
  prepend(...k) { this.children.unshift(...k); }
  before() {} after() {}
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() {}
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  focus() {}
  contains() { return false; }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { return { firstChild: new El('svg') }; }
  get className() { return this.attrs.class || ''; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  has(cls) { return (this.attrs.class || '').split(' ').includes(cls) || this.classList.contains(cls); }
  querySelector() { return null; }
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

const { useFixtures, ok, done } = await import('./_fixtures.mjs');
const { isV7 } = await import('../look.js');
const { staleStamp } = await import('../kit/states.js');
const { sourceLine } = await import('../kit.js');
const { syncedItem, healthLine } = await import('../pages/ads/shared.js');
const { openPanel } = await import('../kit/panel.js');
const { sheet, closeSheet } = await import('../kit/overlay.js');
const { moreItems, csvText } = await import('../kit/more.js');
const { evenSpans, isBlockTile, rowSpans } = await import('../kit/layout.js');
const { headSource, headSources, SHELF } = await import('../heads.js');
const CR = await import('../pages/creators/page.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
await useFixtures();
const READ_TIME = /Read again|min ago|Updated |Last read|Oldest read|Trybe read|, read /;
const AGO = new Date(Date.now() - 4 * 60e3).toISOString();
const both = async fn => { for (const name of ['v7', 'v6']) { look(name); await fn(name === 'v7'); } look('v6'); };

/* ---------- 1. one Refresh at the top ---------- */
await ok('the look switch reads the address (the tests below flip it)', async () => {
  look('v7'); assert.equal(isV7(), true); look('v6'); assert.equal(isV7(), false);
});

await ok('kit: no "Updated" stamp, no read time on a source line or an ads health line in the new look; the old look keeps them', async () => {
  await both(v7 => {
    const st = staleStamp({ asOf: AGO, onRefresh: () => {} });
    if (v7) assert.equal(st, null, 'staleStamp draws nothing');
    else assert.match(st.textContent, /Updated 4/, 'old look: Updated 4 min ago');
    const line = sourceLine({ window: { label: 'Last 7 days' }, asOf: AGO, source: { id: 'shopify', name: 'Shopify' } });
    assert.equal(/min ago/.test(line.textContent), !v7, 'source line read time');
    const item = syncedItem('Google Ads', AGO);
    if (v7) assert.equal(item, null, 'no "Google Ads read" item');
    else assert.equal(item.label, 'Google Ads read');
    /* a read that has not answered yet still says so in both looks */
    assert.equal(syncedItem('TikTok', null).value, 'not yet');
    const hl = healthLine([syncedItem('TikTok', AGO), { label: 'Ad level report', value: 'not connected yet', tone: 'unread' }]);
    assert.equal(READ_TIME.test(hl.textContent) || /TikTok read/.test(hl.textContent), !v7);
    if (v7) assert.equal(healthLine([syncedItem('Amazon spend', AGO)]), null, 'nothing left: no empty bar');
  });
});

/* the pages' own read times: each one is drawn in the old look only, and the new look gives the read to setHead through
   the one shared rule (heads.js headSource: shelf life, error, pending) */
const PAGES = {
  'pages/creative/library.js': { gated: [/v7 \? null : h\('span', \{ class: 'lb-read'/, /v7 \? null : iconButton\('refresh', \{ label: 'Read again'/], head: /headSource\(\{ id: 'library'[^\n]*error: photos\.error \|\| null, shelf: SHELF\.hourly \}\)\]; ctx\.setHead\(\{ asOf: headAsOf\(src\), sources: src \}\)/ },
  'pages/creators/page.js': { gated: [/const top = v7 \? null : h\('div', \{ class: 'cr-top' \}\)/], head: /headSource\(\{ id: 'trybe'[^\n]*error: SYNC\.error, shelf: SHELF\.hourly \}\)\] : null;\s*ctx\.setHead\(\{ tabs: tabRow\([^\n]*\.\.\.\(src \? \{ asOf: headAsOf\(src\), sources: src \} : \{\}\) \}\);/ },
  'pages/tracking/tags.js': { gated: [/isV7\(\) \? null : button\('Read again'/], head: null },
  'pages/tracking/index.js': { gated: [], head: /b\.snapshot\.at[\s\S]*headSource\(\{ id: 'meta', name: 'Ad tag check'[^\n]*shelf: SHELF\.nightly \}\)\]/ },
  'pages/ads/google-view.js': { gated: [/camps\.asOf && !V7 \? ', read '/], head: /sources: \[\{ id: 'google'/ },
  'pages/ads/other-view.js': { gated: [], head: /sources: \[\{ id: 'tiktok'[\s\S]*sources: \[\{ id: 'amazon'/ },
  'pages/creative/what-works.js': { gated: [], head: /headSource\(\{ id: line\.logo[^\n]*error: data\.state === 'error'[^\n]*shelf: SHELF\.nightly \}\)/ },
  'pages/sale-day/index.js': { gated: [], head: /headSource\(\{ id: 'triple_whale', name: 'Sale day reads', asOf: at, shelf: SHELF\.live \}\)/ },
  'pages/money/index.js': { gated: [/t && !isV7\(\) \? h\('p', \{ class: 'mn-stamp' \}, 'Oldest read '/], head: /headSource\(\{ id: 'money'[^\n]*error: failed \? 'failed' : null, shelf: SHELF\.hourly \}\)/ },
};
await ok('Library, Creators, Tracking, Google, TikTok and Amazon: every read time and "Read again" is old look only, and the read goes to the top bar', () => {
  for (const [f, x] of Object.entries(PAGES)) {
    const src = read(f);
    x.gated.forEach(re => assert.match(src, re, f + ' gates ' + re));
    if (x.head) assert.match(src, x.head, f + ' registers asOf and sources');
  }
  /* the phone's date chip carries no read time in the new look either */
  assert.match(read('shell.js'), /if \(asOf && !isV7\(\)\) chip\.push\(zoneTime\(asOf\)\);/);
  /* TikTok and Amazon draw their health line through syncedItem (no read time in the new look, checked above) */
  assert.match(read('pages/ads/other-view.js'), /healthLine\(\[syncedItem\('TikTok', spend\.asOf\)/);
  assert.match(read('pages/ads/other-view.js'), /healthLine\(\[syncedItem\('Amazon spend', d\.all\.asOf\)/);
  /* nothing else in these files prints a read time without the look check */
  for (const f of ['pages/creative/library.js', 'pages/creators/page.js', 'pages/tracking/tags.js']) {
    read(f).split('\n').filter(l => /'Read again'|'Read ' \+ relativeTime|readTime\(/.test(l) && !/^\s*(\/\/|\/\*|\*)/.test(l)).forEach(l => assert.ok(/v7|isV7|top && swap|const readTime/.test(l), f + ': ' + l.trim().slice(0, 90)));
  }
});

await ok('one rule for every source: ok, stale past its shelf life, error when a read failed, pending when never read', () => {
  const now = Date.parse('2026-12-02T12:00:00Z');
  assert.equal(headSource({ id: 'a', asOf: now - 60e3, now }).state, 'ok');
  assert.equal(headSource({ id: 'a', asOf: new Date(now - 3 * 86400e3).toISOString(), shelf: SHELF.nightly, now }).state, 'stale', 'a 3 day old read is never green');
  assert.equal(headSource({ id: 'a', asOf: now - 4 * 3600e3, shelf: SHELF.hourly, now }).state, 'stale');
  assert.equal(headSource({ id: 'a', asOf: now - 60e3, error: 'Trybe did not answer', now }).state, 'error');
  assert.equal(headSource({ id: 'a', asOf: null, now }).state, 'pending');
  assert.deepEqual(headSources([{ id: 'k', name: 'K', reads: [{ asOf: now - 60e3 }, { asOf: now - 20 * 60e3 }] }], { now }).map(x => x.state), ['stale'], 'the oldest read counts');
  assert.deepEqual(headSources([{ id: 'k', name: 'K', reads: [{ asOf: null, error: 'not connected' }] }], { now, noKey: e => /not connected/.test(e) }), [], 'not connected is left out');
  /* no page hand-writes a state any more, and Tracking never stands in "now" for the check's time */
  for (const f of Object.keys(PAGES)) assert.doesNotMatch(read(f), /state: [a-zA-Z.]+ \? 'ok' : 'pending'|\|\| Date\.now\(\); ctx\.setHead/, f);
});

await ok('Creators: the top Refresh asks Trybe for a new read (trybe.sync) before the page draws again, for someone who may write', () => {
  const src = read('pages/creators/page.js');
  assert.match(src, /addEventListener\('lx:refresh', \(\) => \{ syncOnRefresh\(\); \}\)/);
  assert.match(src, /const sync = SYNC\.pending; SYNC\.pending = null;\s*\(sync \? sync\.then\(\(\) => readAll\(act, \{ fresh: true \}\)\)/);
  assert.match(read('write.js'), /'trybe\.sync'/, 'a named write on the list');
  assert.equal((src.match(/ctx\.setHead\(/g) || []).length, 1, 'one head call: the count tabs are never dropped');
});

await ok('Creators: a failed sync shows once as the Refresh dot error, is never retried by itself, and clears on the next good one', async () => {
  const sent = [];
  CR.SYNC.last = { act: 'brand_northlake_golf', canWrite: true }; CR.SYNC.error = null;
  const fail = (name, body) => { sent.push([name, body]); return Promise.reject(new Error('Trybe did not answer')); };
  await CR.syncOnRefresh({ alive: true, v7: true, sendFn: fail });          // never rejects
  assert.deepEqual(sent, [['trybe.sync', { act: 'brand_northlake_golf' }]]);
  assert.equal(CR.SYNC.error, 'Trybe did not answer');
  await new Promise(r => setTimeout(r, 30));
  assert.equal(sent.length, 1, 'no loop: nothing asks Trybe again until the next press');
  assert.equal(headSource({ id: 'trybe', asOf: Date.now(), error: CR.SYNC.error, shelf: SHELF.hourly }).state, 'error', 'the dot shows the failed sync');
  CR.SYNC.last = { act: 'x', canWrite: false }; assert.equal(CR.syncOnRefresh({ alive: true, v7: true, sendFn: fail }), null, 'not for someone who may not write');
  CR.SYNC.last = { act: 'x', canWrite: true }; assert.equal(CR.syncOnRefresh({ alive: true, v7: false, sendFn: fail }), null, 'not in the old look');
  assert.equal(CR.syncOnRefresh({ alive: false, v7: true, sendFn: fail }), null, 'not off the page');
  assert.equal(sent.length, 1);
  await CR.syncOnRefresh({ alive: true, v7: true, sendFn: async () => ({ ok: true }) });
  assert.equal(CR.SYNC.error, null, 'a good sync clears it');
  CR.SYNC.last = null;
});

await ok('Tracking: the sheet reads the brand again on the top Refresh, and lets go of it on close', () => {
  const src = read('pages/tracking/tags.js');
  assert.match(src, /if \(v7\) addEventListener\('lx:refresh', onRefresh\)/);
  assert.match(src, /onClose: v7 \? \(\) => removeEventListener\('lx:refresh', onRefresh\) : null/);
});

/* ---------- 2. no help footer ---------- */
await ok('no "how to use this page" footer in the new look: Channel overlap and Creators; the old look keeps them', () => {
  assert.match(read('pages/customers/overlap.js'), /if \(!isV7\(\)\) page\.append\(h\('details', \{ class: 'eb cu-fold' \}, h\('summary', null, 'How to read this'\)/);
  for (const f of ['pages/creators/people.js', 'pages/creators/videos.js']) {
    const src = read(f);
    assert.match(src, /const helpFoot = \(\.\.\.kids\) => \(isV7\(\) \? null : h\('p', \{ class: 'cr-foot' \}, \.\.\.kids\)\)/, f);
    assert.doesNotMatch(src, /h\('p', \{ class: 'cr-foot' \},(?! \.\.\.kids)/, f + ' draws its footer only through helpFoot');
  }
  /* the page help class is hidden in the new look (v7.css) */
  assert.match(read('v7.css'), /:root\[data-look="v7"\] \.page-help/);
});

/* ---------- 3. pop-up footers fold into one ⋯ in the head ---------- */
const findAll = (root, cls) => root.all(n => n.has && n.has(cls));
await ok('every kit pop-up (the ad pop-out included) gets one ⋯ in its head in the new look, none in the old look', async () => {
  await both(v7 => {
    const p = openPanel({ key: 'ad-1', title: 'Driver drop', sub: 'Nov 25 to Dec 1', render: b => b.append(document.createElement('table')) });
    const head = p.el.children.find(c => c && c.has && c.has('mp-h'));
    assert.equal(findAll(head, 'pop-more').length, v7 ? 1 : 0, 'the ⋯ in the head');
    assert.equal(findAll(p.el, 'pop-more').length, v7 ? 1 : 0, 'and nowhere else');
    p.close({ silent: true });
    const q = openPanel({ key: 'm', title: 'Store MER', more: false, render: () => {} });
    assert.equal(findAll(q.el, 'pop-more').length, 0, 'a pop-up with its own menu (the metric pop-up) opts out');
    q.close({ silent: true });
  });
  assert.match(read('pages/ads/detail.js'), /return openPanel\(\{\s*key: 'ad-'/, 'the ad pop-out is a kit panel');
  assert.match(read('pages/metric/index.js'), /openPanel\(\{ key, title: label, sub: winText\(st\.win\), width: 760, tabs: \[\], more: false,/);
});

await ok('kit sheets get the ⋯ only when they ask (a sheet to share); confirms and forms never do', async () => {
  await both(v7 => {
    const s = sheet({ title: 'Photo', sub: 'Library', body: document.createElement('div'), more: true });
    assert.equal(findAll(s.el, 'pop-more').length, v7 ? 1 : 0);
    closeSheet();
    for (const title of ['Turn this ad off?', 'Send a note', 'Change the budget']) {
      const n = sheet({ title, body: document.createElement('div') });
      assert.equal(findAll(n.el, 'pop-more').length, 0, title + ': no ⋯ by default');
      closeSheet();
    }
  });
  assert.match(read('pages/creative/library.js'), /drawer\(\{ title, body, width: 520, more: true,/);
  assert.match(read('pages/creators/sheet.js'), /more: \{ link: false \}/);
  assert.match(read('pages/email/sheet.js'), /more: \{ link: false \}/);
  assert.match(read('pages/reports/builder.js'), /key: 'report_layout', more: false,/, 'the layout form panel opts out');
  /* Escape in the menu closes the menu, not the sheet or pop-up under it */
  assert.match(read('kit/overlay.js'), /if \(e\.key === 'Escape'\) \{ if \(inPop\(e\)\) return;/);
  assert.match(read('kit/panel.js'), /!\(e\.target && e\.target\.closest && e\.target\.closest\('\.pop'\)\)/);
});

await ok('the ⋯ holds Copy link, Download CSV and Copy as a picture, each only when it applies; the footer clutter is hidden inside pop-ups', () => {
  assert.deepEqual(moreItems().map(i => i.label), ['Copy link', 'Download CSV', 'Copy as a picture']);
  assert.deepEqual(moreItems({ link: false }).map(i => i.id), ['csv', 'picture'], 'no link for a pop-up with no address');
  assert.deepEqual(moreItems({ csv: false }).map(i => i.id), ['link', 'picture'], 'no Download CSV without a table');
  assert.match(read('kit/more.js'), /moreItems\(\{ link, csv: hasTable\(\) \}\)/, 'worked out each time the menu opens');
  assert.equal(csvText([['Ad', 'Spend'], ['Gift, belt', '$1,400'], ['Say "hi"', '2']]), 'Ad,Spend\n"Gift, belt","$1,400"\n"Say ""hi""",2');
  const css = read('v7.css');
  assert.match(css, /:root\[data-look="v7"\] \.mp \.shr-btn:not\(\.page\),\s*:root\[data-look="v7"\] \.sheet \.shr-btn:not\(\.page\),\s*:root\[data-look="v7"\] \.mp \.adp-ro \{ display: none; \}/);
  css.split('\n').filter(l => /pop-more|\.adp-ro|v7-even/.test(l) && /\{/.test(l)).forEach(l => assert.match(l, /:root\[data-look="v7"\]|^\s*@media|^\/\*/, l.slice(0, 80)));
});

/* ---------- 4. Home: one even grid ---------- */
await ok('Home: every row fills: number tiles share out the last row, list blocks pair, chart blocks take the row', () => {
  assert.deepEqual(rowSpans(7, 12, 4), [3, 3, 3, 3, 4, 4, 4], 'seven on a desktop: four, then three at span 4');
  assert.deepEqual(rowSpans(5, 12, 4), [3, 3, 3, 3, 12]);
  assert.deepEqual(rowSpans(7, 12, 3), [4, 4, 4, 4, 4, 4, 12]);
  assert.deepEqual(rowSpans(7, 2, 2), [1, 1, 1, 1, 1, 1, 2], 'phone: the odd last tile takes the row');
  const L = [{ key: 'blk_hourly', size: 'wide' }, { key: 'store_sales', size: 's' }, { key: 'orders', size: 'm' }, { key: 'ad_spend', size: 'l' }, { key: 'net_profit', size: 'wide' },
    { key: 'store_mer', size: 's' }, { key: 'new_customer_mer', size: 's' }, { key: 'cac', size: 's' },
    { key: 'blk_spendsrc', size: 'l' }, { key: 'blk_mer', size: 'l' }, { key: 'blk_pace', size: 'l' }, { key: 'blk_sources', size: 'wide' },
    { key: 'blk_ads', size: 'm' }, { key: 'blk_newcust', size: 'l' }, { key: 'blk_changes', size: 'l' }, { kind: 'section', title: 'More' }, { key: 'x', custom: true, shape: 'line', size: 'l' }, { key: 'y', custom: true, shape: 'spark', size: 'l' }];
  const isFull = t => t.key === 'blk_mer' || (!!t.custom && t.shape === 'line');
  const E = evenSpans(L, { isFull });
  assert.deepEqual(E.map(x => x.kind), ['full', 'n', 'n', 'n', 'n', 'n', 'n', 'n', 'half', 'full', 'half', 'full', 'half', 'half', 'full', 'sec', 'full', 'n']);
  assert.deepEqual(E.slice(1, 8).map(x => x.d), [3, 3, 3, 3, 4, 4, 4], 'the second row of three fills the desktop row');
  assert.deepEqual(E.slice(1, 8).map(x => x.p), [1, 1, 1, 1, 1, 1, 2]);
  assert.deepEqual([E[8].d, E[10].d], [6, 6], 'Ad spend pairs with Month pace (the Store MER chart takes its own row)');
  assert.equal(E[17].d, 12, 'a lone number tile fills its row');
  assert.equal(isBlockTile({ key: 'blk_pace' }), true); assert.equal(isBlockTile({ key: 'store_mer' }), false);
  const tiles = read('kit/tiles.js');
  assert.match(tiles, /const even = isV7\(\) && !editing;/, 'the even grid is the new look only');
  assert.doesNotMatch(tiles.slice(tiles.indexOf('const even'), tiles.indexOf('const even') + 700), /commit\(|saveLayout\(/, 'nothing is saved by the even grid');
  assert.match(read('pages/home/index.js'), /isFull: t => \['blk_mer', 'blk_pace', 'blk_spendsrc'\]\.includes\(t\.key\)/);
  const css = read('v7.css');
  assert.match(css, /\.tgrid\.v7-even \{ gap: var\(--sp-4\); grid-auto-flow: row dense; \}/);
  assert.match(css, /\.tgrid\.v7-even > \.tile \{ align-self: stretch; padding: var\(--sp-5\) var\(--sp-6\); grid-column: span var\(--v7d, 3\); \}/, 'one padding, the span from evenSpans');
  assert.match(css, /grid-column: span var\(--v7t, 4\)/); assert.match(css, /grid-column: span var\(--v7p, 1\)/);
  /* the old grid in kit.css is untouched */
  assert.match(read('kit/kit.css'), /\.tile\.sz-s \{ grid-column: span 3; \} \.tile\.sz-m \{ grid-column: span 4; \} \.tile\.sz-l \{ grid-column: span 6; \}/);
});

done('globals-v7.mjs');
