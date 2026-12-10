// node tests/attrbar.mjs (from profit/v6). The attribution line in the new look (sources.js attrLineFor, shell.js
// drawAttr): every page that shows credited numbers names its model, window and data in the new look and never in the
// old look; pages with no credited numbers show none; the picker's help says what every model is best for and when to
// use it; the Meta tables put Meta's own count beside the credited one only where the read carries it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import * as S from '../sources.js';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import { adsTable } from '../metrics.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
await useFixtures();

/* the pages with credited numbers (sales, orders, ROAS or CPA counted by a model), and pages without */
const ATTRIBUTED = ['home/index', 'ads/channels', 'ads/orders', 'ads/meta', 'ads/google', 'ads/tiktok', 'creative/what-works', 'store/website',
  'customers/overlap', 'email/overview', 'email/campaigns', 'email/flows', 'sale-day/index', 'reports/weekly', 'reports/monthly', 'reports/daily', 'data/index',
  'creators/videos', 'creators/people', 'meetings/team', 'meetings/client', 'store/products'];
const PLAIN = ['ads/amazon', 'store/sales', 'customers/value', 'plan/pace', 'plan/profit', 'changes/index', 'settings/index', 'creative/library', 'my-day/index'];
const mod = async k => (await import('../pages/' + k + '.js')).default;
const lineFor = async (k, look, extra = {}) => {
  const m = await mod(k);
  const platform = /^ads\/(meta|google|tiktok|amazon)$/.test(k) ? k.slice(4) : null;
  return S.attrLineFor({ look, controls: (m.controls || []).filter(c => c !== 'mode'), attr: m.attrLine !== undefined ? m.attrLine : null, model: S.DEFAULT_MODEL, platform, ...extra });
};

await ok('every page with credited numbers draws the line in the new look, none in the old look', async () => {
  for (const k of ATTRIBUTED) {
    const L = await lineFor(k, 'v7');
    assert.ok(L, k + ' has a line in the new look');
    assert.ok(L.model && L.window && L.source && L.source.name, k + ' names model, window and data');
    assert.equal(await lineFor(k, 'v6'), null, k + ' has no line in the old look');
  }
});

await ok('pages with no credited numbers draw no line in either look', async () => {
  for (const k of PLAIN) {
    assert.equal(await lineFor(k, 'v7'), null, k);
    assert.equal(await lineFor(k, 'v6'), null, k);
  }
});

await ok('the default line: Triple Whale, last click, lifetime window, Change on a picker page', async () => {
  const L = await lineFor('home/index', 'v7');
  assert.equal(L.model, 'Triple Whale, last click');
  assert.equal(L.window, 'Lifetime');
  assert.deepEqual(L.source, { id: 'triple_whale', name: 'Triple Whale' });
  assert.equal(L.change, true);
  const f = S.attrLineFor({ look: 'v7', controls: ['attribution'], model: 'tw_first' });
  assert.equal(f.model, 'Triple Whale, first click');
});

await ok('the platform model names the platform and its own window, never a number of days', async () => {
  const L = await lineFor('ads/meta', 'v7', { model: 'platform' });
  assert.equal(L.model, 'Meta’s own count');
  assert.equal(L.window, 'Meta’s own setting');
  assert.equal(L.source.id, 'meta');
  assert.ok(!/\d/.test(L.window));
  /* our own tracking: 30 days, the lc: rows with no window suffix */
  assert.equal(S.attrLineFor({ look: 'v7', controls: ['attribution'], model: 'lc_last' }).window, '30 day click');
});

await ok('the platform model saved, then a page with every platform: the line names each platform’s own count', async () => {
  for (const k of ['home/index', 'ads/channels', 'store/website', 'sale-day/index', 'reports/weekly']) {
    const L = await lineFor(k, 'v7', { model: 'platform' });
    assert.equal(L.model, 'Each platform’s own count', k);
    assert.equal(L.window, 'Each platform’s own setting', k);
    assert.equal(L.source.id, 'mixed', k);
  }
});

await ok('a fixed page (Channel overlap, Email and SMS) names its own model and offers no Change', async () => {
  const o = await lineFor('customers/overlap', 'v7');
  assert.equal(o.model, 'Triple Whale, linear (all clicks)'); assert.equal(o.change, false);
  const e = await lineFor('email/overview', 'v7');
  assert.ok(/Klaviyo/.test(e.model)); assert.equal(e.change, false); assert.equal(e.source.id, 'klaviyo');
});

await ok('no read time on the line: the data part names the source only (one Refresh at the top carries the times)', async () => {
  const words = L => [L.model, L.window, L.source && L.source.name].join(' ');
  const L = S.attrLineFor({ look: 'v7', controls: ['attribution'], sources: [{ id: 'triple_whale', asOf: Date.now() - 4 * 60e3 }], asOf: Date.now() - 4 * 60e3 });
  assert.equal(L.source.name, 'Triple Whale');
  assert.ok(!('asOf' in L), 'the line carries no as-of');
  for (const k of ATTRIBUTED) {
    const l = await lineFor(k, 'v7');
    assert.ok(!/min ago|hr ago|read \d|updated|last read/i.test(words(l)), k + ' line has no read time');
  }
  /* the drawn line (shell.js drawAttr) adds no time of its own */
  const shell = read('shell.js');
  const draw = shell.slice(shell.indexOf('function drawAttr'), shell.indexOf('export function frame'));
  assert.ok(draw.length > 100, 'drawAttr found');
  assert.ok(!/relativeTime|zoneTime|min ago|'read '/.test(draw), 'drawAttr draws no read time');
  assert.ok(/part\('Data', h\('b', null, L\.source\.name\)\)/.test(draw), 'drawAttr keeps the source name');
});

await ok('the new look draws no read time inside the Meta and Email and SMS pages; the old look keeps them', () => {
  const meta = read('pages/ads/meta-view.js');
  assert.ok(/isV7\(\) && asOf \? \[\] : \[syncedItem/.test(meta), 'Meta health line: no "read N min ago" in the new look');
  assert.ok(/!isV7\(\) && d\.ch && d\.ch\.asOf \? ', read '/.test(meta), 'Changes on Meta: no read time in the new look');
  for (const f of ['overview', 'campaigns', 'flows'])
    assert.ok(/isV7\(\) \? null : staleStamp\(/.test(read('pages/email/' + f + '.js')), 'email/' + f + ': no "Updated N min ago" in the new look');
});

await ok('Email and SMS register their reads with the top bar, so the one Refresh shows a stale Klaviyo read', async () => {
  const R = await import('../pages/email/reads.js');
  const now = Date.now();
  const fresh = { data: {}, asOf: now - 60e3, error: null }, old = { data: {}, asOf: now - 3 * 3600e3, error: null }, bad = { data: null, asOf: null, error: 'x' };
  assert.deepEqual(R.headSources([{ id: 'klaviyo', name: 'Klaviyo', reads: [fresh] }], now).map(x => x.state), ['ok']);
  assert.deepEqual(R.headSources([{ id: 'klaviyo', name: 'Klaviyo', reads: [fresh, old] }], now), [{ id: 'klaviyo', name: 'Klaviyo', asOf: now - 3 * 3600e3, state: 'stale' }]);
  assert.equal(R.headSources([{ id: 'triple_whale', name: 'Triple Whale', reads: [bad] }], now)[0].state, 'error');
  /* no Klaviyo key: not a late or failed read, so the source is left out and the Refresh dot can turn green */
  const noKey = { data: null, asOf: now - 60e3, error: 'Klaviyo is not connected for this brand. Add the key in Brand settings.' };
  assert.deepEqual(R.headSources([{ id: 'klaviyo', name: 'Klaviyo', reads: [noKey, { ...noKey, asOf: null }] }], now), []);
  assert.deepEqual(R.headSources([{ id: 'triple_whale', name: 'Triple Whale', reads: [fresh] }, { id: 'klaviyo', name: 'Klaviyo', reads: [noKey] }], now).map(x => [x.id, x.state]), [['triple_whale', 'ok']]);
  for (const f of ['overview', 'campaigns', 'flows']) {
    const src = read('pages/email/' + f + '.js');
    /* the new look only: the old look keeps its own stamp and shows no top sync chip (it did not before) */
    assert.ok(/ctx\.setHead\(\{ ownModel: true, \.\.\.\(isV7\(\) \? \{ asOf: d\.asOf, sources: d\.sources \} : \{\}\) \}\)/.test(src), 'email/' + f + ' registers asOf and sources in the new look only');
    assert.ok(/sources: headSources\(/.test(src), 'email/' + f + ' builds its sources');
  }
});

await ok('help: every model says what it is best for, when to use it and its window; not connected says only what it is', () => {
  const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
  for (const m of S.ATTRIBUTION_MODELS) {
    const x = S.modelHelp(m.id, 'meta');
    assert.ok(x.best, m.id);
    if (m.send) assert.ok(x.when && x.window, m.id + ' has when and window');
    else { assert.equal(x.when, undefined, m.id + ' no when'); assert.equal(x.window, undefined, m.id + ' no guessed window'); }
    assert.ok(!DASH.test(x.best + (x.when || '')), m.id + ' has no em or en dash');
    assert.ok(!/Not connected/.test(x.best + (x.when || '')), m.id + ' leaves Not connected to the row note');
  }
  for (const p of [null, 'meta', 'google']) for (const r of S.pickerModels(p, null)) {
    assert.ok(r.help && r.help.best, (p || 'mixed') + ' ' + r.label);
    if (r.note === 'Not connected') assert.ok(!r.help.when && !r.help.window, r.label + ' not connected: best only');
    else assert.ok(r.help.when && r.help.window, (p || 'mixed') + ' ' + r.label);
  }
  /* Google is not "ads manager", and the platform count is never said to run high */
  assert.equal(S.modelHelp('platform', 'google').best, 'Matching what Google Ads shows.');
  assert.ok(/more or fewer than Triple Whale/.test(S.modelHelp('platform', 'google').when));
  assert.ok(/Google Ads\./.test(S.modelWindow('platform', 'google').tip));
});

await ok('the picker help shows in the new look only; the old look’s picker is unchanged', () => {
  const shell = read('shell.js'), table = read('kit/table.js'), overlay = read('kit/overlay.js');
  assert.ok(shell.includes('onChange: id => Src.setAttribution(id), help: isV7() })'), 'the shell asks for help only in v7');
  assert.ok(/help: help \? modelHelpNode : null/.test(table));
  assert.ok(/typeof help === 'function'/.test(overlay), 'select draws no panel without help');
  assert.ok(/look: isV7\(\) \? 'v7' : 'v6'/.test(shell), 'the line asks the look');
  for (const rule of read('v7.css').split('\n').filter(l => /\.(va-|v7-attr|lb-help|mh\b|mh-)/.test(l) && /^\S/.test(l) && !/\[hidden\]/.test(l))) assert.ok(rule.startsWith(':root[data-look="v7"]') || rule.startsWith('@media'), 'scoped to v7: ' + rule.slice(0, 60));
});

await ok('Meta tables: Meta’s own count beside the credited one, only where the read carries it', async () => {
  const b = session().brands.find(x => x.id === NL);
  const t = await adsTable(b, 'meta', windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }), { model: 'tw_pixel' });
  const rows = [...t.campaigns, ...t.campaigns.flatMap(c => c.children || []), ...t.campaigns.flatMap(c => (c.children || []).flatMap(s => s.children || []))];
  assert.ok(rows.some(r => r.platformPurchases != null), 'the sample carries Meta’s count');
  const src = read('pages/ads/meta-view.js'), cell = read('pages/ads/v7-table.js');
  assert.ok(/ordersCell = r => \(v7 && d\.pixel && !rem\(r\)/.test(src), 'v7, a pixel model, never the remainder row');
  assert.ok(/count: r\.platformPurchases/.test(src), 'the count is the read’s own field');
  assert.ok(/if \(count == null\) return h\('span', null, main\)/.test(cell), 'no count in the read: the number alone');
});

done('attrbar');
