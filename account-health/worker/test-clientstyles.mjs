/* Offline checks for THE CLIENT DAILY ROUND 3 TRIALS (clientstyles.js, 2026-12-09 night): the three layouts Cole picks
 * from (A layout block, B one table, C cards), the sales SOP (Total sales = every channel, Store MER = online store over
 * all ad spend, "Online store $X" under Total sales, plain "Sales" for a one-channel brand), a plan on every number in
 * every section, and the thread (Sales by channel above Ad spend by channel).
 *   node run-tests.mjs clientstyles
 *   node test-clientstyles.mjs --sample <dir>   writes every first-choice payload for Slack's Block Kit Builder.
 * Made up brands and numbers only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { dailyStyle, threadStyle, dailyModel, STYLES, DOT, dailyPageHtml, kMoney } from './src/clientstyles.js';
import { STATUS_COLOR } from './src/house.js';
const FULL = STYLES.filter(s => !['f', 'g', 'h', 'i'].includes(s)); /* F and G carry only yesterday in the main message, by design */

let passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log('PASS ', name); }
  catch (e) { failed++; console.log('FAIL ', name, '\n      ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n      ')); }
}
const EM = /—/;
const BASE = { brand: 'Sample Golf', date: '2026-12-08', today: '2026-12-09', currency: 'USD', goal_mer: 2.5, break_even: 1.8, scope: 'web',
  day: { sales: 8219, spend: 3000, plan: 4100, spend_plan: 1500 },
  week: { from: '2026-12-07', sales: 9000, spend: 6000, plan: 8200, spend_plan: 3000 },
  month: { ym: '2026-12', sales: 40000, spend: 20000, plan: 33000, spend_plan: 12000 },
  extra: [{ label: 'Amazon', day: { sales: 284 }, week: { sales: 700 }, month: { sales: 3610 } }],
  changes: ['Budgets: 2 raised, 1 cut. Main campaign $1,750 to $2,100 a day.', 'Ads: 3 new loaded.'], updates_url: 'https://mobiuslocus.com/profit/?open=adupdates&act=brand_sample' };
const ONE = { ...BASE, extra: [] };
const CH = [{ name: 'Meta', spend: 2309, attr: { rev: 6368, orders: 118 } }, { name: 'Google', spend: 255, attr: { rev: 900, orders: 16 } }, { name: 'TikTok', spend: 40, attr: null }];
const lint = (m, what) => {
  const s = JSON.stringify(m);
  assert.ok(!EM.test(s), `${what}: no em dash`);
  for (const t of s.match(/.{0,3}–.{0,3}/g) || []) assert.ok(/ – /.test(t), `${what}: an en dash only in a range: ${t}`);
  assert.ok(m.text && m.text.length > 5, `${what}: notification text`);
  const all = [...(m.blocks || []), ...(m.attachments || []).flatMap(a => a.blocks)];
  assert.ok(all.length <= 50, `${what}: at most 50 blocks`);
  for (const b of all) {
    if (b.type === 'header') assert.ok(b.text.text.length <= 150);
    if (b.type === 'layout') {
      assert.ok(b.label && b.rows.length >= 1 && b.rows.length <= 5, `${what}: layout rows`);
      for (const r of b.rows) assert.ok(r.items.length >= 1 && r.items.length <= 3, `${what}: 1 to 3 items a row`);
      assert.ok(Array.isArray(b.fallback) && b.fallback.length, `${what}: every layout carries a fallback (Slack makes none)`);
      for (const f of b.fallback) assert.ok(['context', 'divider', 'header', 'image', 'rich_text', 'section', 'table', 'video'].includes(f.type));
    }
    if (b.type === 'table') { const n = b.rows[0].length; for (const r of b.rows) assert.equal(r.length, n, `${what}: every table row as wide as the header`); assert.ok(n <= 20); }
  }
};
const statTexts = m => JSON.stringify(m);

check('the model: Total sales = every channel, Store MER = online store over all ad spend, the top line says so', () => {
  const m = dailyModel(BASE);
  assert.equal(m.top, 'Total sales = online store + Amazon · Store MER = online store ÷ all ad spend · goal 2.50x, break-even 1.80x');
  assert.equal(m.salesLabel, 'Total sales'); assert.equal(m.merLabel, 'Store MER');
  const [d, w, mo] = m.sections;
  assert.equal(d.total, 8219 + 284); assert.equal(d.store, 8219); assert.ok(Math.abs(d.mer - 8219 / 3000) < 1e-9, 'MER on the online store only');
  assert.equal(w.total, 9700); assert.equal(mo.total, 43610);
  assert.deepEqual(m.sections.map(s => s.name), ['Yesterday', 'Week to date', 'December so far']);
  assert.deepEqual(m.sections.map(s => s.when), ['Tue, Dec 8', 'Dec 7 – 8', 'Dec 1 – 8']);
  assert.deepEqual(m.sections.map(s => s.tone), ['good', 'bad', 'warn'], '2.74x green, 1.50x red, 2.00x yellow');
  const one = dailyModel(ONE);
  assert.equal(one.salesLabel, 'Sales'); assert.equal(one.top, 'Store MER = online store ÷ all ad spend · goal 2.50x, break-even 1.80x');
  assert.equal(one.sections[0].total, 8219);
});

check('every section carries a plan on every number that has one: Sales plan, Ad spend plan, Store MER goal', () => {
  for (const st of FULL) {
    const s = statTexts(dailyStyle(st, BASE)[0]);
    for (const v of ['$4,100', '$1,500', '$8,200', '$3,000', '$33,000', '$12,000']) assert.ok(s.includes(v), `${st}: shows ${v}`);
    if (!['d', 'e'].includes(st)) assert.ok(s.includes('Online store') || s.includes('online store $8,219'), `${st}: the online store line`);
    else assert.ok(!s.includes('online store $'), `${st}: the online store split lives in the thread`);
  }
  const a = dailyStyle('a', BASE)[0];
  for (const att of a.attachments.slice(0, 3)) {
    const items = att.blocks[1].rows[0].items.map(i => i.block.text.text);
    assert.match(items[0], /^Total sales\n\*\$[\d,]+\*\n_plan \$[\d,]+_\n_online store \$[\d,]+_$/);
    assert.match(items[1], /^Ad spend\n\*\$[\d,]+\*\n_plan \$[\d,]+_$/);
    assert.match(items[2], /^Store MER\n\*[\d.]+x\*\n_goal 2\.50x_$/);
  }
  /* no goal set for the month: no plan reaches the client */
  const s = statTexts(dailyStyle('a', { ...BASE, goal_set: false })[0]);
  assert.ok(!s.includes('plan $'), 'no plan without a goal');
  assert.ok(s.includes('No goal set for December'));
});

check('A: a header and ONE row of three per section, each in an attachment with its MER bar; then the no-bar shape, then round 2', () => {
  const [a, flat, old] = dailyStyle('a', BASE);
  lint(a, 'A'); lint(flat, 'A flat'); lint(old, 'A round 2');
  assert.equal(a.blocks[0].elements[0].text, 'Layout A');
  assert.equal(a.blocks[1].type, 'header'); assert.equal(a.blocks[1].text.text, 'Sample Golf · Tuesday, Dec 8');
  assert.deepEqual(a.attachments.map(x => x.color), [STATUS_COLOR.good, STATUS_COLOR.bad, STATUS_COLOR.warn, '#9a9a9a']);
  assert.deepEqual(a.attachments.slice(0, 3).map(x => x.blocks[0].text.text), ['Yesterday · Tue, Dec 8', 'Week to date · Dec 7 – 8', 'December so far · Dec 1 – 8']);
  for (const x of a.attachments.slice(0, 3)) { assert.equal(x.blocks[1].type, 'layout'); assert.equal(x.blocks[1].rows.length, 1); assert.equal(x.blocks[1].rows[0].items.length, 3); }
  assert.ok(/See every change in Locus/.test(JSON.stringify(a.attachments[3])));
  assert.ok(!(flat.attachments || []).some(x => x.blocks.some(b => b.type === 'layout')), 'flat keeps layouts out of attachments');
  assert.ok(flat.blocks.some(b => b.type === 'header' && b.text.text === `:${DOT.good}: Yesterday · Tue, Dec 8`));
  assert.ok(flat.blocks.some(b => b.type === 'header' && b.text.text === `:${DOT.bad}: Week to date · Dec 7 – 8`));
  assert.ok(!JSON.stringify(old).includes('"layout"') && !JSON.stringify(old.attachments).includes('"header"'), 'round 2: shapes Slack already took');
  /* no goal: no bars at all */
  const ng = dailyStyle('a', { ...BASE, goal_mer: null });
  assert.equal(ng.length, 2); assert.ok(!ng[0].blocks.some(b => b.type === 'header' && /:large_|:red_/.test(b.text.text)));
});

check('B: one table, a row per section, numbers right aligned and bold, a dot per row, yesterday\'s bar', () => {
  const [b, flat, old] = dailyStyle('b', BASE);
  lint(b, 'B'); lint(flat, 'B flat'); lint(old, 'B round 2');
  const t = b.attachments[0].blocks[0];
  assert.equal(t.type, 'table'); assert.equal(b.attachments[0].color, STATUS_COLOR.good);
  assert.deepEqual(t.rows[0].map(c => c.text), [' ', 'Total sales', 'Plan', 'Online store', 'Ad spend', 'Plan', 'Store MER', 'Goal']);
  assert.equal(t.rows.length, 4);
  assert.equal(t.column_settings[0].align, 'left'); assert.ok(t.column_settings.slice(1).every(c => c.align === 'right'));
  const y = t.rows[1];
  assert.deepEqual(y[0].elements[0].elements[0], { type: 'emoji', name: DOT.good });
  assert.equal(y[1].elements[0].elements[0].text, '$8,503'); assert.deepEqual(y[1].elements[0].elements[0].style, { bold: true });
  assert.equal(y[2].text, '$4,100'); assert.equal(y[3].text, '$8,219'); assert.equal(y[5].text, '$1,500'); assert.equal(y[7].text, '2.50x');
  assert.equal(t.rows[2][0].elements[0].elements[0].name, DOT.bad);
  const one = dailyStyle('b', ONE)[0].attachments[0].blocks[0];
  assert.deepEqual(one.rows[0].map(c => c.text), [' ', 'Sales', 'Plan', 'Ad spend', 'Plan', 'Store MER', 'Goal']);
  assert.ok(flat.blocks.some(x => x.type === 'table'));
});

check('C: a header with the dot and ONE row of three cards per section, value as the title; falls back to A without bars, then round 2', () => {
  const [c, fb, old] = dailyStyle('c', BASE);
  lint(c, 'C'); lint(fb, 'C fallback'); lint(old, 'C round 2');
  assert.equal(c.blocks[0].elements[0].text, 'Layout C');
  const lays = c.blocks.filter(b => b.type === 'layout');
  assert.equal(lays.length, 3);
  const cards = lays[0].rows[0].items.map(i => i.block);
  assert.ok(cards.every(k => k.type === 'card'));
  assert.deepEqual(cards.map(k => k.subtitle.text), ['Total sales', 'Ad spend', 'Store MER']);
  assert.deepEqual(cards.map(k => k.title.text), ['*$8,503*', '*$3,000*', '*2.74x*']);
  assert.deepEqual(cards.map(k => k.body.text), ['plan $4,100 · online store $8,219', 'plan $1,500', 'goal 2.50x']);
  assert.ok(c.blocks.some(b => b.type === 'header' && b.text.text === `:${DOT.warn}: December so far · Dec 1 – 8`));
  assert.equal((c.attachments || []).length, 1, 'only the gray changes block');
});

check('the thread: Sales by channel above Ad spend by channel, in each style; a one-channel brand has no sales split', () => {
  const m = dailyModel(BASE);
  for (const st of FULL) {
    const list = threadStyle(st, { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: m });
    assert.ok(list.length >= 2, `${st}: safer shapes behind the trial`);
    for (const t of list) { const s = JSON.stringify(t); assert.ok(!EM.test(s)); const at = w => { const i = s.indexOf(w + ' by channel'); return i >= 0 ? i : s.indexOf('"' + w + '"'); }; assert.ok(at('Sales') >= 0 && at('Sales') < at('Ad spend'), `${st}: sales first`); }
    const s = JSON.stringify(list[0]);
    for (const v of ['$8,219', '$284', '$2,309', '$6,368', '118', '$19.57', 'Triple Whale, last click']) assert.ok(s.includes(v), `${st}: ${v}`);
    assert.equal(list[0].blocks[0].elements[0].text, `Layout ${st.toUpperCase()}`);
  }
  const [b] = threadStyle('b', { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: m });
  const spend = b.blocks.filter(x => x.type === 'table')[1];
  assert.deepEqual(spend.rows[0].map(c => c.text), ['Platform', 'Ad spend', 'Attributed sales', 'Orders', 'Cost per order']);
  assert.deepEqual(spend.rows[3].slice(1).map(c => c.text || c.elements[0].elements[0].text), ['$40', '-', '-', '-'], 'no attribution synced: spend only');
  const [a] = threadStyle('a', { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: m });
  assert.equal(a.attachments[0].color, '#0866FF'); assert.equal(a.attachments[0].blocks[0].text.text, 'Meta');
  assert.deepEqual(a.attachments[0].blocks[1].rows.map(r => r.items.length), [2, 2], 'a 2 x 2 per platform');
  const one = threadStyle('a', { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: dailyModel(ONE) })[0];
  assert.ok(!JSON.stringify(one).includes('Sales by channel'));
  assert.equal(threadStyle('a', { channels: [], daily: dailyModel(ONE) }), null);
});

check('missing numbers read as a plain dash, never "* - *"', () => {
  const m = dailyStyle('a', { ...ONE, day: { sales: null, spend: null }, week: null, month: {} })[0];
  const s = JSON.stringify(m);
  assert.ok(!s.includes('* - *') && !s.includes('*-*'));
  assert.ok(s.includes('Sales\\n-'));
});

check('F and G: yesterday only in K, forecast beside actual, no layout line; F has the full breakdown in the thread, G a page and no thread', () => {
  assert.equal(kMoney(10181), '$10.2K'); assert.equal(kMoney(284), '$284'); assert.equal(kMoney(1250000), '$1.3M');
  for (const st of ['f', 'g']) {
    const list = dailyStyle(st, { ...BASE, daily_url: 'https://example.test/d/x' }); const s = JSON.stringify(list[0]);
    lint(list[0], st);
    assert.ok(!s.includes('Week to date') && !s.includes('so far'), st + ': yesterday only');
    assert.ok(s.includes('Forecast') && s.includes('*Actual*') && s.includes('$4.1K sales') && s.includes('2.50x MER'), st + ': forecast beside actual');
    assert.ok(!/over plan|under plan|% over|% under/.test(s), st + ': no percent over or under');
    assert.ok(!s.includes('Layout'), st + ': no layout line');
    assert.ok(!JSON.stringify(list[0].blocks).includes('Sample Golf'), st + ': no brand heading');
    assert.equal(s.includes('See the full daily'), st === 'g', st + ': the page button only on G');
  }
  const t = threadStyle('f', { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: dailyModel(BASE) });
  const ts = JSON.stringify(t[0]);
  for (const w of ['Week to date', 'Sales by channel', 'ROAS', 'CPA', 'Meta']) assert.ok(ts.includes(w), 'f thread has ' + w);
  assert.equal(threadStyle('g', { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: dailyModel(BASE) }), null, 'g: no thread');
  const html = dailyPageHtml(BASE, CH);
  for (const w of ['<!DOCTYPE html>', 'Week to date', 'Sales by channel', 'ROAS', 'noindex', 'forecast $4.1K', 'Bricolage', '>Locus<', 'Sample Golf']) assert.ok(html.includes(w), 'page has ' + w);
  assert.ok(!/<script/i.test(html), 'page: no scripts');
});

check('H and I: the real numbers first, forecast to the side (H) or up/down beside each (I), CAC, no thread', () => {
  const B = { ...BASE, day: { ...BASE.day, new_cust: 100 }, daily_url: 'https://example.test/d' };
  const h = JSON.stringify(dailyStyle('h', B)[0]), i = JSON.stringify(dailyStyle('i', B)[0]);
  for (const [st, s] of [['h', h], ['i', i]]) {
    assert.ok(!s.includes('Layout') && !s.includes('Actual') && !s.includes('Yesterday*'), st + ': no labels');
    assert.ok(s.includes('*$30* CAC'), st + ': CAC = $3,000 / 100');
    assert.ok(s.includes('See the full daily'), st + ': the button');
    assert.equal(threadStyle(st, { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: dailyModel(B) }), null, st + ': no thread');
  }
  assert.ok(h.indexOf('*$8.5K* sales') < h.indexOf('Forecast'), 'h: real numbers before the forecast');
  assert.ok(i.includes('▲ 107% vs forecast') && i.includes('▲ 10% vs goal') && !i.includes('Forecast'), 'i: up or down beside each');
});

if (process.argv.includes('--sample')) {
  const dir = process.argv[process.argv.indexOf('--sample') + 1];
  fs.mkdirSync(dir, { recursive: true });
  const m = dailyModel(BASE);
  for (const st of STYLES) {
    const d = dailyStyle(st, BASE)[0], t = threadStyle(st, { channels: CH, date: '2026-12-08', today: '2026-12-09', daily: m });
    fs.writeFileSync(path.join(dir, `daily-${st}.json`), JSON.stringify(d, null, 2) + '\n');
    fs.writeFileSync(path.join(dir, `thread-${st}.json`), JSON.stringify(t, null, 2) + '\n');
  }
  console.log('wrote samples to', dir);
}
console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
