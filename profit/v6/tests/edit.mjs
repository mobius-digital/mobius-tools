// node tests/edit.mjs (from profit/v6). Change any Meta row by hand (audit UL-1, pages/ads/edit-model.js + edit.js):
// the exact meta.check and meta.write bodies, who may write, the refusals before any write, Meta's words on a refusal,
// the budget holder (campaign budget or ad set), the campaign minimums, the cut under today's spend, the Past buyers
// caps, the goal read with the ad set first, the house rule warnings, Undo order, the sample world (nothing sent) and
// the row moving after a write. No DOM, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, SS } from './_fixtures.mjs';
import { write, setWriter, WRITES } from '../write.js';
import { session, setSession } from '../session.js';
import * as E from '../pages/ads/edit-model.js';
import { sampleWrite, sampleObjects, sampleLog, resetSample } from '../pages/ads/write-sample.js';

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const nl = () => session().brands.find(b => b.id === NL);
const ss = () => session().brands.find(b => b.id === SS);
const json = v => JSON.parse(JSON.stringify(v));
function recorder(answers = {}) {
  const seen = [];
  setWriter(async (name, body) => { seen.push({ name, body: json(body) }); const a = answers[name]; return typeof a === 'function' ? a(body, seen) : a || { ok: true }; });
  return seen;
}

/* a small tree in the page's row shape: one campaign budget campaign, one ad set budget campaign */
const AD1 = { id: '9000000011', level: 'ad', name: 'BF Bundle | Video A', status: 'ACTIVE', spend: 800, roas: 3.2, roasShown: 3.2, cpa: 30, cpaShown: 30, age: 9 };
const AD2 = { id: '9000000012', level: 'ad', name: 'BF Bundle | Static', status: 'ACTIVE', spend: 200, roas: 1.1, roasShown: 1.1, cpa: 90, cpaShown: 90, age: 2 };
const NP = { id: '9000000010', level: 'adset', name: 'Black Friday | New people', status: 'ACTIVE', budget: null, spend: 1000, roas: 2.8, roasShown: 2.8, cpa: 36, cpaShown: 36, children: [AD1, AD2] };
const PB = { id: '9000000020', level: 'adset', name: 'Black Friday | Past buyers', status: 'ACTIVE', budget: null, spend: 300, roas: 4, roasShown: 4, cpa: 20, cpaShown: 20, children: null };
const CBO = { id: '9000000001', level: 'campaign', name: 'BFCM 2026', status: 'ACTIVE', budget: 1500, spend: 1300, roas: 3, roasShown: 3, children: [NP, PB] };
const ABO_SET = { id: '9000000040', level: 'adset', name: 'Wedges | Broad', status: 'PAUSED', budget: 100, spend: 400, roas: 1.5, roasShown: 1.5, cpa: 60, cpaShown: 60,
  children: [{ id: '9000000041', level: 'ad', name: 'Wedge spin', status: 'ACTIVE', spend: 400, roas: 1.5, roasShown: 1.5, age: 12 }] };
const ABO = { id: '9000000030', level: 'campaign', name: 'Evergreen | ABO', status: 'ACTIVE', budget: null, spend: 400, children: [ABO_SET] };
const ROWS = [CBO, ABO];
const LIVE = {
  campaigns: { [CBO.id]: { name: CBO.name, status: 'ACTIVE', daily: 1500, lifetime: null } },
  adsets: {
    [NP.id]: { name: NP.name, status: 'ACTIVE', campaign: CBO.id, daily: null, lifetime: null, min: 300, cap: null },
    [PB.id]: { name: PB.name, status: 'ACTIVE', campaign: CBO.id, daily: null, lifetime: null, min: null, cap: 150 },
    '9000000021': { name: 'EBF | Past buyers', status: 'ACTIVE', campaign: CBO.id, daily: null, lifetime: null, min: null, cap: 50 },
    '9000000022': { name: 'EBF | Visitors', status: 'PAUSED', campaign: CBO.id, daily: null, lifetime: null, min: 250, cap: null },
    '9000000099': { name: 'Past buyers elsewhere', status: 'ACTIVE', campaign: '1202999', min: 900 },
  },
};

/* ---------- 1. the bodies ---------- */
await ok('statusBody and budgetBody: exactly the worker route fields, the reason names the page and the why', () => {
  assert.deepEqual(E.statusBody(NL, AD2, 'pause', 'Losing money'), { act: NL, kind: 'pause', level: 'ad', object: AD2.id, reason: 'By hand on Ads, Meta: Losing money' });
  assert.deepEqual(E.statusBody(NL, ABO_SET, 'resume', 'x', 'New ads in it'), { act: NL, kind: 'resume', level: 'adset', object: ABO_SET.id, reason: 'By hand on Ads, Meta: x', over_pause: 'New ads in it' });
  assert.equal('over_pause' in E.statusBody(NL, AD2, 'pause', 'x', 'ignored on a pause'), false);
  const h = E.holderOf(NP, E.treeOf(ROWS, NP), LIVE);
  assert.deepEqual(E.budgetBody(NL, h, 1800, 'Selling under goal'), { act: NL, kind: 'budget', level: 'campaign', object: CBO.id, reason: 'By hand on Ads, Meta: Selling under goal', amount: 1800 });
});
await ok('check then write: meta.check carries dry: true; meta.write carries client_why, expect and no dry', async () => {
  const seen = recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'daily_budget', from: '150000', to: '180000' }], before: { daily_budget: '150000' } },
    'meta.write': { ok: true, write: 'mw_1', summary: 'Northlake Golf: campaign "BFCM 2026" budget $1,500/day to $1,800/day (+20%)' } });
  const body = E.budgetBody(NL, E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE), 1800, '');
  const plan = await E.checkEdit(write, body);
  assert.equal(plan.big, false); assert.deepEqual(plan.expect, { daily_budget: '150000' });
  const r = await E.makeEdit(write, plan, 'Raised the sale campaign; it sells under the goal cost.');
  assert.deepEqual(seen.map(s => s.name), ['meta.check', 'meta.write']);
  assert.equal(seen[0].body.dry, true);
  assert.deepEqual(seen[1].body, { act: NL, kind: 'budget', level: 'campaign', object: CBO.id, amount: 1800,
    reason: 'By hand on Ads, Meta: Raised the sale campaign; it sells under the goal cost.', client_why: 'Raised the sale campaign; it sells under the goal cost.', expect: { daily_budget: '150000' } });
  assert.equal(r.writeId, 'mw_1'); assert.deepEqual(r.writes, ['mw_1']);
  assert.equal(r.summary, 'campaign "BFCM 2026" budget $1,500/day to $1,800/day (+20%)');
  setWriter(null);
});
await ok('over 50%: the plan is big and the write says big: true (the existing big flag)', async () => {
  const seen = recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'daily_budget', from: '10000', to: '20000' }], before: { daily_budget: '10000' } }, 'meta.write': { ok: true, write: 'mw_2' } });
  const plan = await E.checkEdit(write, E.budgetBody(NL, E.holderOf(ABO_SET, E.treeOf(ROWS, ABO_SET), {}), 200, ''));
  assert.equal(plan.big, true); assert.equal(Math.round(plan.change * 100), 100);
  await E.makeEdit(write, plan, 'Doubled the best set for the weekend');
  assert.equal(seen[1].body.big, true);
  assert.deepEqual(E.changeOf(100, 151), { change: 0.51, big: true, text: '+51%' });
  assert.equal(E.changeOf(100, 150).big, false);
  setWriter(null);
});

/* ---------- 2. refusals before any write, and Meta's words after ---------- */
await ok('refused before any network: no why, no check, a row with no Meta id, a budget of 0', async () => {
  const seen = recorder();
  assert.match((await E.makeEdit(write, { body: {}, dry: {} }, '   ')).error, /one line the client will read/);
  assert.match((await E.makeEdit(write, null, 'a reason')).error, /Check with Meta first/);
  assert.match((await E.checkEdit(write, E.statusBody(NL, { ...AD1, id: 'ad_nl_101' }, 'pause', 'x'))).error, /no Meta id/);
  assert.match((await E.checkEdit(write, { act: NL, kind: 'budget', level: 'campaign', object: CBO.id, amount: 0 })).error, /Type the new daily budget/);
  assert.equal(seen.length, 0);
  setWriter(null);
});
await ok("a refusal shows Meta's words plainly; the campaign minimum refusal says why in one line", async () => {
  const meta = 'Campaign budget must be at least the sum of ad set daily minimum spend targets (#3858462)';
  recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'daily_budget', from: '150000', to: '40000' }], before: { daily_budget: '150000' } }, 'meta.write': () => { throw Object.assign(new Error(meta), { status: 502 }); } });
  const plan = await E.checkEdit(write, E.budgetBody(NL, E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE), 400, ''));
  const r = await E.makeEdit(write, plan, 'Cut for the night');
  assert.ok(r.error.includes(meta), 'Meta’s own words are kept');
  assert.match(r.error, /cannot be under the sum of its ad set minimums, and paused sets count/);
  assert.equal(E.metaWords('Ad set is already PAUSED.'), 'Meta refused it: Ad set is already PAUSED.');
  assert.match(E.metaWords('"X" changed since you opened this'), /^"X" changed since/);
  setWriter(null);
});
await ok('the turn-on guard: need over_pause comes back with who held it, nothing written', async () => {
  const seen = recorder({ 'meta.check': () => { throw Object.assign(new Error('Ahsan paused "Wedges | Broad" on Nov 20. Say why that no longer holds to turn it back on.'), { body: { need: 'over_pause', held: { by: 'Ahsan', day: 'Nov 20', why: 'no sales' } } }); } });
  const r = await E.checkEdit(write, E.statusBody(NL, ABO_SET, 'resume', 'x'));
  assert.equal(r.need, 'over_pause'); assert.equal(r.held.by, 'Ahsan');
  assert.deepEqual(seen.map(s => s.name), ['meta.check']);
  setWriter(null);
});

/* ---------- 3. who may write ---------- */
await ok('owner and team may change rows; a client, See as client, a viewer and a hands off brand may not', () => {
  const s = session();
  assert.equal(E.mayEdit(s, nl()), true);
  assert.equal(E.mayEdit({ ...s, role: 'team', me: { ...s.me, role: 'team' } }, nl()), true);
  assert.equal(E.mayEdit({ ...s, role: 'client' }, nl()), false);
  assert.equal(E.mayEdit({ ...s, asClient: true }, nl()), false);
  assert.equal(E.mayEdit({ ...s, me: { ...s.me, role: 'viewer' } }, nl()), false);
  assert.equal(E.mayEdit({ ...s, me: { ...s.me, access: 'viewer' } }, nl()), false);
  assert.equal(E.mayEdit(s, ss()), false, 'Summit Sticks is hands off');
});
await ok('edit.js draws no Change button and opens no sheet for someone who may not write (the guard is in each door)', () => {
  const t = src('pages/ads/edit.js');
  assert.match(t, /export function editButton[\s\S]*?!mayEdit\(brand\)\) return null/);
  assert.match(t, /export async function openEdit[\s\S]*?if \(!mayEdit\(brand\) \|\| !row\) return null/);
  assert.match(t, /export function adEditActions[\s\S]*?if \(!mayEdit\(o\.brand\)\) return null/);
  assert.match(t, /if \(!mayEdit\(brand\)\) \{ err\.textContent = 'You can no longer make changes/, 'checked again at the click');
  const mv = src('pages/ads/meta-view.js');
  assert.match(mv, /const editFor = !V7 && mayWriteBrand\(\) && !failed \?/);
  assert.match(mv, /actions: mayWriteBrand\(\) \? \(\) => adEditActions/);
});

/* ---------- 4. who holds the budget ---------- */
await ok('the holder: a campaign budget is the campaign (from its ad set or ad too); otherwise the ad set; a campaign with set budgets has none', () => {
  let h = E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE);
  assert.equal(h.level, 'campaign'); assert.equal(h.cbo, true); assert.equal(h.daily, 1500); assert.equal(h.note, null);
  h = E.holderOf(NP, E.treeOf(ROWS, NP), LIVE);
  assert.equal(h.level, 'campaign'); assert.match(h.note, /goes on the campaign/);
  h = E.holderOf(AD1, E.treeOf(ROWS, AD1), LIVE);
  assert.equal(h.level, 'campaign');
  h = E.holderOf(ABO_SET, E.treeOf(ROWS, ABO_SET), {});
  assert.equal(h.level, 'adset'); assert.equal(h.daily, 100);
  h = E.holderOf(ABO_SET.children[0], E.treeOf(ROWS, ABO_SET.children[0]), {});
  assert.equal(h.level, 'adset'); assert.match(h.note, /Ads have no budget/);
  h = E.holderOf(ABO, E.treeOf(ROWS, ABO), {});
  assert.equal(h.none, true); assert.match(h.note, /Change an ad set/);
  const life = E.holderOf(CBO, E.treeOf(ROWS, CBO), { campaigns: { [CBO.id]: { name: CBO.name, daily: null, lifetime: 9000 } } });
  assert.match(E.lifetimeNote(life), /lifetime budget \(\$9,000 total\)\. Change it in Ads Manager/);
});
await ok('the status move reads Meta live first, then the row', () => {
  assert.equal(E.statusMove(AD1, {}).kind, 'pause');
  assert.equal(E.statusMove(ABO_SET, {}).kind, 'resume');
  assert.equal(E.statusMove(AD1, { ads: { [AD1.id]: { status: 'PAUSED' } } }).kind, 'resume');
  assert.equal(E.statusMove({ ...AD1, status: 'ARCHIVED' }, {}).gone, true);
});

/* ---------- 5. the traps ---------- */
await ok('campaign minimums: the sum counts paused sets, only this campaign; under it warns, at or over it is quiet', () => {
  const h = E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE);
  assert.deepEqual(E.minSum(LIVE, CBO.id).sum, 550);
  assert.match(E.minWarning(h, 500, LIVE), /\$550 across 2 sets \(1 of them off; paused sets count\)/);
  assert.equal(E.minWarning(h, 550, LIVE), null);
  assert.equal(E.minWarning(E.holderOf(ABO_SET, E.treeOf(ROWS, ABO_SET), {}), 1, LIVE), null, 'an ad set budget has no campaign minimum rule');
});
await ok("a cut under today's spend stops it tonight (with today's spend); close to it warns; a raise is quiet", () => {
  const stop = E.cutStopsToday(1500, 600, 720);
  assert.equal(stop.tone, 'bad');
  assert.match(stop.text, /already spent \$720 today\. A \$600 budget stops it for the rest of today; it starts again at midnight/);
  assert.equal(E.cutStopsToday(1500, 800, 720).tone, 'warn');
  assert.match(E.cutStopsToday(1500, 800, 720).text, /only \$80 is left/);
  assert.equal(E.cutStopsToday(1500, 1200, 300), null);
  assert.equal(E.cutStopsToday(1500, 1800, 2000), null, 'a raise never warns');
  assert.equal(E.cutStopsToday(1500, 600, null), null, 'no read, no number (the sheet says it did not load)');
});
await ok('Past buyers caps: every ACTIVE Past buyers set in this campaign, 10% split, an ended set still on is named', () => {
  const h = E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE);
  const c = E.buyerCaps(h, 2000, LIVE, 'TheApp');
  assert.equal(c.cap, 100);
  assert.deepEqual(c.sets, ['Black Friday | Past buyers', 'EBF | Past buyers']);
  assert.match(c.text, /TheApp sets the spend cap on all 2 Past buyers sets that are on to \$100 a day/);
  assert.match(c.text, /An ended set that is still on takes a share/);
  assert.equal(E.buyerCaps(E.holderOf(ABO_SET, E.treeOf(ROWS, ABO_SET), {}), 200, LIVE, 'TheApp'), null, 'an ad set budget: no caps');
});
await ok('the cap writes ride along for Undo, newest first; a cap that failed is said', async () => {
  recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'daily_budget', from: '150000', to: '200000' }], before: { daily_budget: '150000' } },
    'meta.write': { ok: true, write: 'mw_b', summary: 'x: y', caps: [{ name: 'Black Friday | Past buyers', cap: 100, write: 'mw_c1' }, { name: 'EBF | Past buyers', cap: 100, write: 'mw_c2' }, { name: 'Same', cap: 100, same: true }] } });
  const plan = await E.checkEdit(write, E.budgetBody(NL, E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE), 2000, ''));
  const r = await E.makeEdit(write, plan, 'Raised the sale campaign');
  assert.deepEqual(r.writes, ['mw_c2', 'mw_c1', 'mw_b']);
  assert.equal(r.warn, null);
  recorder({ 'meta.check': { ok: true, dry: true, step: [], before: { daily_budget: '150000' } }, 'meta.write': { ok: true, write: 'mw_b', caps: [{ name: 'Black Friday | Past buyers', error: 'Meta said no' }] } });
  const r2 = await E.makeEdit(write, await E.checkEdit(write, E.budgetBody(NL, E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE), 2000, '')), 'Raised');
  assert.match(r2.warn, /a Past buyers cap did not: Black Friday \| Past buyers: Meta said no/);
  setWriter(null);
});

await ok('a failed cap pass (caps: { error }) is said plainly with the set names; a set the server left alone is not counted', async () => {
  recorder({ 'meta.check': { ok: true, dry: true, step: [], before: { daily_budget: '150000' } }, 'meta.write': { ok: true, write: 'mw_b', summary: 'x: y', caps: { error: 'Meta timed out' } } });
  const plan = await E.checkEdit(write, E.budgetBody(NL, E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE), 2000, ''));
  const r = await E.makeEdit(write, plan, 'Raised', { capSets: ['Black Friday | Past buyers', 'EBF | Past buyers'] });
  assert.equal(r.warn, 'The budget changed, but the Past buyers cap was not set (Meta timed out). Set it by hand on "Black Friday | Past buyers", "EBF | Past buyers".');
  assert.deepEqual(r.writes, ['mw_b']);
  recorder({ 'meta.check': { ok: true, dry: true, step: [], before: { daily_budget: '150000' } }, 'meta.write': { ok: true, write: 'mw_b', caps: [{ name: 'A', cap: 100, write: 'mw_c' }, { name: 'B', cap: 100, same: true }] } });
  const r2 = await E.makeEdit(write, await E.checkEdit(write, E.budgetBody(NL, E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE), 2000, '')), 'Raised');
  assert.deepEqual(r2.caps.map(c => c.name), ['A']);
  setWriter(null);
});
await ok("today's spend comes live from Meta (/api/meta/live?today=) with Meta's read time; the read time line", async () => {
  const { todayReadText } = await import('../pages/ads/edit.js');
  const now = Date.parse('2026-11-28T20:30:00Z');
  assert.equal(todayReadText('2026-11-28T20:14:00Z', 'America/Chicago', now), ' (Meta spend today, read 2:14 PM.)');
  assert.match(todayReadText('2026-11-28T19:30:00Z', 'America/Chicago', now), /read 1:30 PM\. That read is 60 minutes old/);
  assert.match(todayReadText(null), /read time unknown/);
  const t = src('pages/ads/edit.js');
  assert.match(t, /'&today=' \+ encodeURIComponent\(ids\)/);
  assert.ok(!/adsTable|hub\/paid/.test(t), 'never the synced spend table (it has no campaigns for today)');
  const h = E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE);
  assert.deepEqual(E.todayOf({ ...LIVE, today: { [CBO.id]: { level: 'campaign', spend: 1318.5, at: '2026-11-28T20:14:00Z' } } }, h), { state: 'ok', spent: 1318.5, at: '2026-11-28T20:14:00Z' });
  assert.deepEqual(E.todayOf({ ...LIVE, today: { [CBO.id]: { level: 'campaign', spend: 0, at: 'x' } } }, h).spent, 0, 'a real 0 from Meta is 0');
});
await ok("today's spend not known (an answer like campaigns: [], an error, a failed read): the plain rule, never $0", () => {
  const h = E.holderOf(CBO, E.treeOf(ROWS, CBO), LIVE);
  for (const live of [{ campaigns: [], adsets: {} }, LIVE, { ...LIVE, today: {} }, { ...LIVE, today: { [CBO.id]: { error: 'Insights unavailable' } } }, { ...LIVE, today: { [CBO.id]: { spend: null } } }, { failed: 'Meta did not answer.' }, null]) {
    const t = E.todayOf(live, h);
    assert.equal(t.state, 'unknown'); assert.equal(t.spent, undefined);
  }
  assert.equal(E.TODAY_UNKNOWN, 'Today’s spend not known: a budget under what it already spent today stops it until midnight.');
  assert.match(src('pages/ads/edit.js'), /today\.state === 'unknown'\) ws\.push\(\{ tone: 'warn', text: E\.TODAY_UNKNOWN \}\)/);
  assert.equal(E.todayOf(LIVE, h, { sample: true, tree: E.treeOf(ROWS, CBO), win: { days: 7 } }).state, 'sample');
});
await ok('phone: one line says a row tap opens Change', () => {
  assert.match(src('pages/ads/meta-view.js'), /if \(editFor && isPhone\(\)\) table\.el\.prepend\(h\('p', \{ class: 'me-hint' \}, 'Tap a campaign or ad set to change it\. Tap an ad to open it\.'\)\)/);
});
await ok('the turn-on reason is part of what was checked: an edit after the check needs a new check', () => {
  const t = src('pages/ads/edit.js');
  assert.match(t, /'status:' \+ move\.kind \+ \(needOver \? ':' \+ overBox\.value\.trim\(\) : ''\)/);
  assert.match(t, /const okPlan = plan && !plan\.error && planKey === keyOf\(\);/);
});
await ok('phone: no Change button in the name cell; a campaign or ad set row tap opens the sheet', () => {
  assert.match(src('pages/ads/edit.js'), /if \(isPhoneNow\(\)\) return null;/);
  assert.match(src('pages/ads/meta-view.js'), /isPhone\(\) && \(r\.level === 'campaign' \|\| r\.level === 'adset'\)\) editRow\(r\)/);
});

/* ---------- 6. the goal read and the house rules ---------- */
await ok('the goal read: the ad set first, then the ad with its share of the set', () => {
  const g = E.goalRead({ level: 'ad', ...E.treeOf(ROWS, AD2) }, 2.5, 40);
  assert.deepEqual(g.map(x => x.label), ['Ad set', 'This ad']);
  assert.match(g[0].text, /ROAS 2\.80x vs 2\.50x, CPA \$36 vs \$40: meets the goal/);
  assert.match(g[1].text, /ROAS 1\.10x vs 2\.50x, CPA \$90 vs \$40: under the goal\. 20% of the set’s spend/);
  assert.equal(E.goalRead({ level: 'adset', ...E.treeOf(ROWS, NP) }, 2.5, 40).length, 1);
  assert.match(E.goalRead({ level: 'campaign', ...E.treeOf(ROWS, CBO) }, null, null)[0].text, /no goal set/);
  assert.match(E.goalRead({ level: 'campaign', campaign: { name: 'Giveaway', lead: true, cpl: 0.6, spend: 10 } }, 2.5, 40)[0].text, /Lead ads, judged on cost per lead/);
});
await ok('house rules: New people off warns; a campaign budget cut does not; the anchor of a working set; an ad in its wait window', () => {
  const w1 = E.warnings({ level: 'adset', ...E.treeOf(ROWS, NP) }, { action: 'pause' }, 2.5, 40);
  assert.match(w1[0].text, /New people set is never turned off or cut/);
  assert.equal(E.warnings({ level: 'adset', ...E.treeOf(ROWS, NP) }, { action: 'budget', dir: 'up' }, 2.5, 40).length, 0);
  assert.equal(E.warnings({ level: 'campaign', campaign: { ...CBO, name: 'New people | CBO' } }, { action: 'budget', dir: 'down' }, 2.5, 40).length, 0, 'a campaign budget cut is allowed (Cole cut whole campaigns 11-28)');
  const anchor = E.warnings({ level: 'ad', ...E.treeOf(ROWS, AD1) }, { action: 'pause' }, 2.5, 40);
  assert.match(anchor[0].text, /takes 80% of a set that meets the goal.*Replace it, don't kill it/);
  const early = E.warnings({ level: 'ad', ...E.treeOf(ROWS, AD2) }, { action: 'pause' }, 2.5, 40);
  assert.match(early.map(x => x.text).join(' '), /Still inside its wait window \(Day 2 of 3/);
  assert.equal(E.warnings({ level: 'ad', ...E.treeOf(ROWS, AD2) }, { action: 'resume' }, 2.5, 40).length, 0);
  /* an old ad on a short range has little range spend: not called early (the wait window is its days live) */
  const old = { ...AD2, age: 40, spend: 20 };
  const set = { ...NP, children: [AD1, old] };
  assert.equal(E.warnings({ level: 'ad', campaign: CBO, adset: set, ad: old }, { action: 'pause' }, 2.5, 40).length, 0);
});

/* ---------- 7. the row after, and the sample world ---------- */
await ok('editsOf and applyEdit: the row shows the new status or budget, Undo puts the old one back', () => {
  const rows = json(ROWS);
  const s = E.editsOf(E.statusBody(NL, AD1, 'pause', 'x'), { before: { status: 'ACTIVE' } });
  assert.equal(E.applyEdit(rows, s.after), true); assert.equal(rows[0].children[0].children[0].status, 'PAUSED');
  E.applyEdit(rows, s.before); assert.equal(rows[0].children[0].children[0].status, 'ACTIVE');
  const b = E.editsOf({ ...E.budgetBody(NL, { level: 'campaign', id: CBO.id }, 1800, 'x') }, { before: { daily_budget: '150000' } });
  E.applyEdit(rows, b.after); assert.equal(rows[0].budget, 1800);
  E.applyEdit(rows, b.before); assert.equal(rows[0].budget, 1500);
  assert.equal(E.applyEdit(rows, { level: 'ad', id: 'nope', status: 'PAUSED' }), false);
});
await ok('sample mode: the dry run reads the page rows, the write lands in the change log with client_why, Undo puts it back, nothing sent', async () => {
  resetSample();
  globalThis.fetch = async () => { throw new Error('a sample write must send nothing'); };
  setWriter(sampleWrite);
  sampleObjects(ROWS);
  const h = E.holderOf(CBO, E.treeOf(ROWS, CBO), E.liveFromTree(CBO));
  assert.equal(h.daily, 1500);
  const plan = await E.checkEdit(write, E.budgetBody(NL, h, 1200, ''), { sample: true });
  assert.deepEqual(plan.dry.step, [{ field: 'daily_budget', from: '150000', to: '120000' }]);
  const r = await E.makeEdit(write, plan, 'Lowered for the night');
  const log = sampleLog();
  assert.equal(log[0].event_type, 'locus_write'); assert.equal(log[0].client_why, 'Lowered for the night');
  assert.match(log[0].note, new RegExp('^Write ' + r.writeId));
  assert.match(r.summary, /budget \$1,500\/day to \$1,200\/day \(-20%\)/);
  /* a second change reads the new value; undo restores it */
  const p2 = await E.checkEdit(write, E.budgetBody(NL, h, 1300, ''), { sample: true });
  assert.equal(p2.dry.before.daily_budget, '120000');
  assert.equal((await write('meta.undo', { act: NL, write: r.writeId })).ok, true);
  assert.equal((await E.checkEdit(write, E.budgetBody(NL, h, 1300, ''), { sample: true })).dry.before.daily_budget, '150000');
  /* a status move from the row's own status; the same status twice is refused like the worker */
  const off = await E.checkEdit(write, E.statusBody(NL, AD2, 'pause', ''), { sample: true });
  assert.deepEqual(off.dry.step, [{ field: 'status', from: 'ACTIVE', to: 'PAUSED' }]);
  await E.makeEdit(write, off, 'Turned off a weak ad');
  assert.match((await E.checkEdit(write, E.statusBody(NL, AD2, 'pause', ''), { sample: true })).error, /already PAUSED/);
  setWriter(null); resetSample();
});
await ok('liveFromTree: the page rows as Meta live (budgets, statuses, campaign of each set)', () => {
  const l = E.liveFromTree(CBO);
  assert.equal(l.campaigns[CBO.id].daily, 1500);
  assert.equal(l.adsets[PB.id].campaign, CBO.id);
  assert.equal(l.ads[AD1.id].adset, NP.id);
});

/* ---------- 8. the door ---------- */
await ok('writes only through write.js names on the list; no network, no innerHTML, no dashes in the copy', () => {
  for (const f of ['pages/ads/edit.js', 'pages/ads/edit-model.js']) {
    const t = src(f);
    const names = [...t.matchAll(/(?:send|write|tryWrite)\((?:send, )?'([\w.]+)'/g)].map(m => m[1]);
    for (const n of names) assert.ok(n in WRITES, n + ' is a write.js name');
    assert.ok(!/innerHTML/.test(t), f + ' has no innerHTML');
    assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(t), f + ' has no em or en dash');
  }
  assert.ok(/'meta\.check'/.test(src('pages/ads/edit-model.js')) && /'meta\.write'/.test(src('pages/ads/edit-model.js')));
});

done('edit');
