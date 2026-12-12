// node tests/store-offers.mjs (from profit/v6). Hiro game plan step 6 (2026-12-10): Store gets Offers and Bought together.
// The counting is the worker's offerscore.js (tested in account-health/worker/test-offers.mjs), copied here as
// pages/store/offers/core.js; here: the sample world, the words and rows the pages draw, missing data as a note, the
// calendar names on codes, the menu, the router, Ask, What's new and the copy rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK, SS } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
const EM = String.fromCharCode(8212), EN = String.fromCharCode(8211);
await useFixtures();
const M = await import('../pages/store/offers/model.js');
const S = await import('../pages/store/offers/sample.js');
const core = await import('../pages/store/offers/core.js');
const { sampleCalendar } = await import('../pages/plan/sample.js');
const menu = await import('../menu.js');
const { BUILT } = await import('../router.js');

const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const TO = day(-1), FROM7 = day(-7), FROM30 = day(-30);

await ok('the browser core is the worker file, byte for byte', () => {
  assert.equal(src('pages/store/offers/core.js'), fs.readFileSync(path.join(here, '../../../account-health/worker/src/offerscore.js'), 'utf8'));
});

await ok('sample world: Northlake leans on its sales, Summit barely discounts, Copper Kettle has no Triple Whale', () => {
  const A = S.sampleOffers(NL, FROM30, TO);
  assert.equal(A.have, true); assert.equal(A.scope, 'web');
  const share = M.shareOf(A.now.all), before = M.shareOf(A.was.all);
  assert.ok(share > 0.4 && share < 0.85, 'a sale month: ' + share);
  assert.ok(before < share, 'less discounting the month before');
  assert.ok(A.click.known / A.click.total > 0.9, 'most orders have a click record');
  assert.ok(A.samples.orders > 0, 'creator samples are counted out, not in');
  assert.ok(A.codes.some(c => c.code === 'EARLY20') && A.codes.some(c => c.code === 'BOGOWEDGE') && A.codes.some(c => c.auto));
  const W = S.sampleOffers(SS, FROM30, TO);
  assert.ok(M.shareOf(W.now.all) < 0.25, 'Summit rarely discounts');
  assert.notEqual(W.now.all.orders, A.now.all.orders);
  const K = S.sampleOffers(CK, FROM30, TO);
  assert.equal(K.have, false); assert.equal(K.reason, 'no_tw');
  const T = S.sampleTogether(NL, FROM30, TO);
  assert.ok(T.combos.length >= 5 && T.combos.every(c => c.orders >= core.MIN_COMBO && c.items >= 2));
  assert.ok(M.pickable(T).length >= 5);
  const TT = S.sampleTogether(NL, FROM30, TO, 'type');
  assert.equal(TT.by, 'type');
  assert.ok(TT.combos[0].names.every(n => /Wedges|Gloves|Accessories|Putters|Apparel/.test(n)));
  assert.equal(S.sampleTogether(CK, FROM30, TO).reason, 'no_tw');
});

await ok('sample is quick and the same each time', () => {
  const t = Date.now();
  const a = S.sampleOffers(NL, FROM7, TO), b = S.sampleOffers(NL, FROM7, TO);
  S.sampleTogether(NL, FROM30, TO); S.sampleTogether(SS, FROM30, TO, 'type');
  assert.ok(Date.now() - t < 2000);
  assert.deepEqual(a.now, b.now);
});

await ok('Offers words: shares in points, depth rows that add up, the trend keeps its own 12 weeks', () => {
  const A = S.sampleOffers(NL, FROM7, TO);
  assert.equal(M.stateOf(A).state, 'ok');
  assert.match(M.offerSentence(A), /^\d+% of all store sales had a discount/);
  assert.doesNotMatch(M.offerSentence(A), /%\s*%|percent of/);
  const rows = M.depthRows(A);
  assert.deepEqual(rows.map(r => r.id), core.DEPTHS.map(d => d.id));
  const sum = rows.reduce((t, r) => t + r.allShare, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, 'all store shares add to 100%');
  assert.ok(rows.every(r => r.gap == null || Math.abs(r.gap) < 1));
  assert.doesNotMatch(M.depthSentence(A), /off off|or more off/);
  const T = M.trendRows(A);
  assert.equal(T.length, core.TREND_WEEKS);
  const A30 = S.sampleOffers(NL, FROM30, TO);
  assert.deepEqual(M.trendRows(A30).map(w => w.from), T.map(w => w.from), 'the dates picked do not move the trend');
  assert.equal(M.ptsWords(0.33, 0.30), 'Up 3 pts'); assert.equal(M.ptsWords(0.30, 0.31), 'Down 1 pt'); assert.equal(M.ptsWords(0.3, 0.3), 'Flat');
  assert.equal(M.ptsGap(0.291, 0.294), 'Same', 'gaps follow the numbers shown'); assert.equal(M.ptsGap(0.294, 0.296), '-1 pt');
  assert.equal(M.ptsWords(null, 0.3), null);
});

await ok('codes take the calendar sale name only when they ran with it', () => {
  const cal = sampleCalendar(NL, day(0), { lite: true }).items;
  const A = S.sampleOffers(NL, FROM30, TO);
  const rows = M.codeRows(A, cal);
  const by = c => rows.find(r => r.code === c);
  assert.ok(by('EARLY20').offer && /Early Black Friday/.test(by('EARLY20').offer.name), 'EARLY20 is the Early Black Friday code');
  assert.ok(by('BOGOWEDGE').offer && /Black Friday/.test(by('BOGOWEDGE').offer.name));
  assert.equal(by('WELCOME10').offer, null, 'a welcome code runs all year');
  for (const c of ['JAKE15', 'MAYA15', 'TEEBOX15', 'STAFF50']) if (by(c)) assert.equal(by(c).offer, null, c + ' is not a sale');
  assert.equal(rows.find(r => r.auto).offer, null);
  assert.match(M.codeSentence(A, rows), /brought the most/);
  assert.equal(M.offerFor({ seen: { first: '2026-11-01', last: '2026-11-03', days: 3 } }, [{ kind: 'sale', name: 'X', start: '2026-11-01', end: '2026-11-03' }]).name, 'X');
  assert.equal(M.offerFor({ seen: { first: '2026-11-01', last: '2026-11-03', days: 1 } }, [{ kind: 'sale', name: 'X', start: '2026-11-01', end: '2026-11-03' }]), null, 'one day of a three day sale');
  assert.equal(M.offerFor({ seen: { first: '2026-10-20', last: '2026-11-03', days: 9 } }, [{ kind: 'sale', name: 'X', start: '2026-11-01', end: '2026-11-03' }]), null, 'used before the sale');
});

await ok('missing data is a note with why and what next, never a 0', () => {
  for (const r of ['no_tw', 'no_key', 'tw_error']) {
    const s = M.stateOf({ have: false, reason: r, note: 'x.' });
    assert.equal(s.state, r); assert.ok(s.note.length > 10); assert.doesNotMatch(s.note, /\b0\b/);
  }
  assert.equal(M.stateOf(null).state, 'failed');
  const A = S.sampleOffers(NL, FROM7, TO);
  const empty = { ...A, now: { ...A.now, all: { ...A.now.all, orders: 0 } } };
  assert.equal(M.stateOf(empty).state, 'empty');
  const noClicks = { ...A, click: { known: 0, total: 50 } };
  const c = M.clickState(noClicks);
  assert.equal(c.ok, false); assert.match(c.note, /no click records/);
  assert.equal(M.offerFigs(noClicks).find(f => f.id === 'share_mkt').now, null, 'the click tile says no data, not 0');
  assert.ok(M.depthRows(noClicks).every(r => r.mkt === null && r.gap === null));
  assert.match(M.clickState({ ...A, click: { known: 30, total: 50 } }).note, /60%/);
  assert.equal(M.stateOf({ have: false, reason: 'no_tw' }, 'together').state, 'no_tw');
});

await ok('Bought together words: combos, the pick, its sentence', () => {
  const T = S.sampleTogether(NL, FROM30, TO);
  const rows = M.comboRows(T);
  assert.ok(rows[0].name.includes(' + '));
  assert.match(M.togetherSentence(T), /of orders had two or more different products/);
  const P = M.pairsFor(T, 'p_nl_putt');
  assert.equal(P.pick, 'p_nl_putt');
  assert.ok(P.rows.length && P.rows.every(r => r.share > 0 && r.share <= 1));
  assert.match(M.pairSentence(P), /^Of \d[\d,]* orders with Milled Putter, \d+% also had /);
  assert.equal(M.pairsFor(T, 'nope').pick, M.pickable(T)[0].id, 'an unknown pick falls back to the first');
  assert.equal(M.byOf('type'), 'type'); assert.equal(M.byOf('x'), 'product');
  const figs = M.togetherFigs(T);
  assert.ok(figs[1].now > figs[2].now, 'orders with more products are bigger');
});

await ok('menu, router, Ask and What\'s new: Offers its own tab, Bought together inside Products (the tab cuts), built, old look falls back', () => {
  assert.deepEqual(menu.TABS_V7.store.map(t => t.id), ['sales', 'products', 'offers', 'website', 'funnel']);
  assert.equal(menu.TABS_V7.store.find(t => t.id === 'offers').label, 'Offers');
  assert.equal(menu.TABS_V7.store.find(t => t.id === 'products').page, 'store/products-all');
  assert.match(src('pages/store/products-all.js'), /key: 'store\/together'/);
  for (const k of ['offers', 'together']) assert.ok(BUILT.has('store/' + k), k + ' is built');
  assert.match(src('router.js'), /'store\/together': 'store', 'store\/offers': 'store'/);
  assert.match(src('pages/ask/model.js'), /'store\/offers': 'store\/offers'/);
  assert.match(src('pages/ask/model.js'), /'store\/together': 'store\/together'/);
  assert.match(src('whatsnew.js'), /id: 'store-offers'[\s\S]*?link: \{ line: 'store', tab: 'offers' \}/);
  assert.doesNotMatch(src('whatsnew.js').match(/id: 'store-offers'[\s\S]*?link:/)[0], /who: '(team|owner)'/, 'everyone sees it');
  assert.match(fs.readFileSync(path.join(here, '../../DESIGN.md'), 'utf8'), /## 5l\. Store: offers and bought together/);
});

await ok('words and rules: no dashes, American English, no team controls, every page has its question, frame and fold', () => {
  const files = ['pages/store/offers/model.js', 'pages/store/offers/view.js', 'pages/store/offers/sample.js', 'pages/store/offers/reads.js', 'pages/store/offers/core.js',
    'pages/store/offers.js', 'pages/store/together.js'];
  for (const f of files) {
    const s = src(f);
    assert.ok(!s.includes(EM) && !s.includes(EN), f + ' has a dash');
    assert.doesNotMatch(s, /\b(behaviour|colour|analyse|favourite)\b/, f + ' is American English');
    const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /Hiro/, f);
  }
  for (const f of ['pages/store/offers.js', 'pages/store/together.js']) {
    const s = src(f);
    assert.match(s, /howFold\(/, f + ' has How it\'s calculated');
    assert.match(s, /offersFrame\(/, f + ' loads with grey shapes and words');
    assert.match(s, /ask\('/, f + ' opens with its question');
    assert.match(s, /controls: \['range'\]/, f + ' the dates change the page');
    assert.doesNotMatch(s, /\bsync\b|role ===|isTeam|asClient/i, f + ' has no team only control');
  }
  assert.match(M.howOffers(null).join(' '), /Paying orders only/);
  assert.match(M.howTogether(null).join(' '), /Paying orders only/);
  /* no spread of a big list into Math.min or Math.max */
  for (const f of files) assert.doesNotMatch(src(f).replace(/Math\.max\(max, \.\.\.rows\.map/, ''), /Math\.(min|max)\(\.\.\./, f);
});

await ok('review fixes: gaps not zeros, single use codes, type words, combination words, partial notes, wrapping', () => {
  const A = S.sampleOffers(NL, FROM7, TO);
  const quiet = { ...A, trend: { ...A.trend, weeks: A.trend.weeks.map((w, i) => (i === 3 ? { ...w, all: { ...w.all, orders: 0, sales: 0, disc_sales: 0, disc: 0, gross_disc: 0 }, mkt: { ...w.mkt, orders: 0, sales: 0, disc_sales: 0, disc: 0, gross_disc: 0 } } : w)) } };
  const T = M.trendRows(quiet);
  assert.equal(T.length, core.TREND_WEEKS, 'an empty week keeps its place on the axis');
  assert.equal(T[3].share, null); assert.equal(T[3].avg, null); assert.equal(T[3].shareMkt, null);
  assert.match(src('pages/store/offers.js'), /gaps: true/);
  assert.match(src('kit/v7.js'), /gaps = false/, 'the kit line takes gaps, off for every other page');
  const rows = M.codeRows(S.sampleOffers(NL, FROM30, TO), []);
  const one = rows.find(r => r.single);
  assert.ok(one && /used once each/.test(one.sub) && one.name === 'Single use codes');
  assert.ok(!rows.some(r => /^THANKS-/.test(r.code)), 'one-off codes never get their own row');
  const TT = S.sampleTogether(NL, FROM30, TO, 'type');
  assert.deepEqual(M.togetherFigs(TT).map(f => f.label), ['Orders with 2+ product types', 'AOV with 2+ product types', 'AOV with one product type']);
  const three = { ...TT, combos: [{ names: ['A', 'B', 'C'], items: 3, orders: 7 }] };
  assert.match(M.togetherSentence(three), /most common combination is A, B and C: 7 orders/);
  assert.match(M.togetherSentence({ ...three, combos: [{ names: ['A', 'B'], items: 2, orders: 7 }] }), /most common pair is A and B/);
  for (const f of ['pages/store/offers.js', 'pages/store/together.js']) assert.match(src(f), /partialNote\(A\)/, f + ' shows a partial read note');
  assert.match(src('pages/store/offers/view.js'), /role: 'img'/);
  assert.match(src('pages/store/offers/view.js'), /white-space: normal/);
  assert.match(M.howOffers(A).join(' '), /refunds are not taken off/);
  assert.match(M.howOffers(A).join(' '), /Automatic discounts are one row/);
  assert.match(M.howOffers(A).join(' '), /about 400 days/);
  assert.match(M.howOffers({ ...A, scope: 'all' }).join(' '), /could not be split out/);
  assert.equal(core.bandOf(core.depthOf(34.95, 3.49)), 'd10', '$3.49 off $34.95 reads as a 10% code');
  const before = S.sampleOffers(NL, FROM7, TO).was.all.orders;
  assert.ok(before > 850 && before < 1250, 'a normal Northlake week is about the Store Overview sample week (1,039 orders): ' + before);
});

await ok('live fixes 12-10: a short period before is never compared against; add-ons are not products', () => {
  const T = S.sampleTogether(NL, FROM30, TO);
  assert.ok(M.togetherFigs(T).every(f => f.before != null), 'a whole period before is compared');
  const P = { ...T, partial: { failed: [{ from: day(-60), to: day(-47) }], truncated: [], now: false, before: true, note: 'Triple Whale did not answer for x, so those days are missing here. Try again in a few minutes.' } };
  assert.ok(M.togetherFigs(P).every(f => f.before === null), 'missing days before: every change pill is blank');
  assert.match(M.partialNote(P), /changes against it are left blank/);
  assert.doesNotMatch(M.partialNote({ ...P, partial: { ...P.partial, before: false } }), /left blank/);
  assert.equal(M.partialNote(T), null);
  const A = S.sampleOffers(NL, FROM30, TO);
  const PA = { ...A, partial: { failed: [], truncated: [], before: true, note: 'x.' } };
  assert.ok(M.offerFigs(PA).every(f => f.before === null)); assert.equal(M.wasOf(PA), null);
  assert.doesNotMatch(M.offerSentence(PA), /period before/);
  assert.match(src('pages/store/offers.js'), /B = wasOf\(A\)/);
  /* the sample golf store sells package protection on about a third of orders: never a product, never in a combination */
  const lines = S.sampleOrders(NL).orders.flatMap(o => o.items);
  assert.ok(lines.some(i => /Package Protection/.test(i.name)), 'the sample has the add-on');
  assert.ok(!T.items.some(i => /Protection/.test(i.name)) && !T.combos.some(c => c.names.some(n => /Protection/.test(n))));
  assert.equal(T.scope, 'web_amazon', 'online store and Amazon orders');
  const how = M.howTogether(T).join(' ');
  assert.match(how, /Add-ons are not products here: shipping or package protection, Route, insurance/);
  assert.match(how, /one-product order/); assert.match(how, /Online store orders \(Triple Whale’s channel "web"\) and Amazon orders/);
  assert.match(how, /same SKU, else the same name/);
  assert.match(M.howTogether({ ...T, scope: 'all' }).join(' '), /Every sales channel is counted/);
  assert.doesNotMatch(M.howTogether({ ...T, scope: 'all' }).join(' '), /ASIN/, 'no matching words when nothing was matched');
  assert.match(M.howTogether(T).join(' ') + M.howOffers(A).join(' '), /left blank rather than compared against a short period/);
});

await ok('Amazon in Bought together (12-11): the sample sells on Amazon, its items join the store rows, the rest are marked', () => {
  const T = S.sampleTogether(NL, '2026-11-01', '2026-12-31');
  assert.ok(T.now.amazon > 0 && T.amazon && T.amazon.linked > 0);
  assert.ok(T.items.some(i => i.id === 'amz:B0NLSTK' && /\(Amazon\)$/.test(i.name)), 'sold only on Amazon: its own row, marked');
  assert.ok(!T.items.some(i => /^B0/.test(i.id) || i.id === 'amz:B0NLW56' || i.id === 'amz:B0NLGLV'), 'the wedge (SKU) and glove (name) joined their store rows');
  assert.match(M.amazonNote(T), /^Online store and Amazon orders: [\d,]+ of [\d,]+ orders came from Amazon\. 1 Amazon product could not be matched to a store product, so it shows with "\(Amazon\)" after the name\.$/);
  assert.equal(M.amazonNote({ ...T, scope: 'web' }), null); assert.equal(M.amazonNote({ ...T, scope: 'all' }), null);
  /* Offers is unchanged: the online store only */
  assert.equal(S.sampleOffers(NL, '2026-11-01', '2026-12-31').scope, 'web');
  assert.match(src('pages/store/together.js'), /amazonNote\(A\)/);
});

done('store-offers.mjs');
