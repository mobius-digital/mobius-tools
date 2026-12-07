// node tests/settings.mjs (from profit/v6). Brand settings: a goal saved on the page is the goal goals.js, Home, Ads
// and the calls read in the same tab; the exact bodies; hands off keeps every other goals key and refuses on a failed
// fresh read; the cost list is read fresh and capped at 60; who may save what; the Shopify states; writes only
// through write.js names.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';
import { goalSheet, goalWrites, goalChanges, changeLines, handsOffState, handsOffBody, nextExpenses, connectionRows, shopifyState, perms, storeView, costSources, valueText,
  badValue, amountOk, itemBody, errText, goneError, RULE_KEYS, MAX_LINES, attrView, attrVisible, ATTR_MODES } from '../pages/settings/model.js';
import { HANDS_OFF_DEFAULT, brandOf } from '../session.js';
import { rulesRead, brandsRead, accountsRead, connectionsRead, saveGoals, saveHandsOff, saveExpenses, saveStore, saveAttr, attrRead, send } from '../pages/settings/reads.js';
import { sampleWrite, resetSample } from '../pages/settings/sample.js';
import { setWriter, WRITES } from '../write.js';
import { setReader, ApiError } from '../data.js';
import { session } from '../session.js';
import { goalFor } from '../goals.js';
import { callsFor } from '../calls.js';
import { setMode } from '../modes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'settings');
const nl = () => session().brands.find(b => b.id === NL);
const sent = [];
const spy = async (name, body, spec) => { sent.push([name, JSON.parse(JSON.stringify(body))]); return sampleWrite(name, body, spec); };
async function fresh(over) { resetSample(); await useFixtures(over); setWriter(spy); sent.length = 0; }
const sheetNow = async () => { const r = await rulesRead(NL, { fresh: true }); return goalSheet(nl(), r.data.rules); };

/* the worker's own keys (profit/worker/src/brand.js TEST_KEYS and GOAL_METRICS): every rules.save key is one it keeps */
const TEST_KEYS = ['judge_spend', 'judge_days', 'yellow_pct', 'min_track', 'min_days', 'min_cap_pct', 'monday_post', 'cr_judge_x', 'cr_min_days', 'cr_scale_buys', 'cr_cut_zero_x',
  'cr_cut_spend_x', 'cr_cut_cpa_x', 'cr_anchor_pct', 'goal_ncpa', 'goal_cpl', 'goal_meta', 'goal_google', 'goal_tiktok'];

await ok('done when: a goal saved here is the goal every page reads, in the same tab', async () => {
  await fresh();
  setMode('rules');
  assert.equal((await goalFor(nl(), 'roas')).value, 2.5);
  const b0 = await sheetNow();
  await saveGoals(nl(), b0, { ...b0, target_roas: 3 });
  const g = await goalFor(nl(), 'roas');
  assert.equal(g.value, 3); assert.equal(g.name, 'Goal ROAS 3.00x');
  /* the Meta goal: Home (index.js) and Ads (metrics.js) ask goalFor(b, 'roas', { platform: 'meta' }) */
  assert.equal((await goalFor(nl(), 'roas', { platform: 'meta' })).value, 2.2);
  const b1 = await sheetNow();
  assert.equal(b1.target_roas, 3, 'the sheet reads the saved goal back');
  await saveGoals(nl(), b1, { ...b1, goal_meta: 2.8 });
  const m = await goalFor(nl(), 'roas', { platform: 'meta' });
  assert.equal(m.value, 2.8); assert.equal(m.name, 'Meta goal 2.80x');
  /* the Meta call carries that goal (calls.js asks the same resolver) */
  const c = (await callsFor(nl())).calls.find(x => x.id === 'bl_nl_1');
  assert.equal(c.goal.name, 'Meta goal 2.80x');
  assert.deepEqual(sent.map(s => s[0]), ['brand.save', 'rules.save']);
  setWriter(null);
});

await ok('the bodies are exact: brand.save { act, goal }, rules.save { act, rules } with only the changed keys', async () => {
  await fresh();
  const b0 = await sheetNow();
  await saveGoals(nl(), b0, { ...b0, target_roas: 3, target_cpa: null, goal_meta: 2.8, cr_judge_x: 2.5 });
  assert.deepEqual(sent, [
    ['brand.save', { act: NL, target_roas: 3 }],
    ['brand.save', { act: NL, target_cpa: '' }],
    ['rules.save', { act: NL, rules: { goal_meta: 2.8, cr_judge_x: 2.5 } }],
  ]);
  /* nothing changed: nothing sent */
  sent.length = 0;
  const b1 = await sheetNow();
  assert.deepEqual(await saveGoals(nl(), b1, { ...b1 }), { sent: [], saved: [] });
  assert.deepEqual(sent, []);
  /* the goal measure goes to the rules doc; a blank rule is 0 (the agency standard) */
  assert.deepEqual(goalWrites(NL, { goal_metric: 'roas', judge_days: 7 }, { goal_metric: 'cpa', judge_days: null }), [['rules.save', { act: NL, rules: { goal_metric: 'cpa', judge_days: 0 } }]]);
  assert.throws(() => goalWrites(NL, { target_roas: 2 }, { target_roas: -1 }), /below 0/);
  for (const k of RULE_KEYS) assert.ok(k === 'goal_metric' || TEST_KEYS.includes(k), k + ' is a key the worker keeps');
  setWriter(null);
});

await ok('the confirm shows every before and after; blank reads Not set', () => {
  const list = goalChanges({ goal_metric: 'cpa', target_roas: 2.5, goal_cpl: null }, { goal_metric: 'roas', target_roas: 3, goal_cpl: 0.75 });
  assert.deepEqual(changeLines(list), ['Goal measure: Cost per sale to ROAS', 'Goal ROAS: 2.50x to 3.00x', 'Goal cost per lead: Not set to $0.75']);
  assert.equal(valueText('target_cpa', null), 'Not set');
  assert.equal(valueText('target_cpa', 0), 'Not set');
});

await ok('hands off: the save keeps every other goals key and lands in the session', async () => {
  await fresh();
  assert.equal(nl().handsOff, false);
  const before = (await accountsRead({ fresh: true })).data.accounts.find(a => a.act_id === NL).goals;
  assert.deepEqual(handsOffState(before), { on: false, saved: false }, 'never saved: the server default applies');
  await saveHandsOff(nl(), true);
  assert.deepEqual(sent, [['brand.save', { id: NL, goals: { ...before, hands_off: true } }]]);
  assert.equal(nl().handsOff, true, 'session.js brandOf reads goals_json');
  const after = (await accountsRead({ fresh: true })).data.accounts.find(a => a.act_id === NL).goals;
  assert.deepEqual(after, { ...before, hands_off: true });
  assert.deepEqual(handsOffState(after), { on: true, saved: true });
  assert.deepEqual(handsOffState({ hands_off: false }), { on: false, saved: true });
  assert.deepEqual(handsOffBody(CK, { a: 1, b: { c: 2 } }, false), { id: CK, goals: { a: 1, b: { c: 2 }, hands_off: false } });
  assert.throws(() => handsOffBody(CK, null, true));
  setWriter(null);
});

await ok('hands off is refused, before any write, when the fresh read failed', async () => {
  await fresh();
  const b = nl();
  setReader(async () => { throw new ApiError('HTTP 500', 500); }, { sample: false });
  await assert.rejects(saveHandsOff(b, true), e => e instanceof ApiError && /nothing was saved/.test(e.message));
  assert.deepEqual(sent, []);
  setWriter(null);
});

await ok('costs: the list read fresh with one change; 61 lines refused before any write', async () => {
  await fresh();
  await saveExpenses(nl(), list => [...list, { name: 'Packing tape', category: 'Supplies', kind: 'monthly', amount: 40, start_date: '2026-12-01' }]);
  assert.equal(sent.length, 1);
  const [name, body] = sent[0];
  assert.equal(name, 'expenses.save'); assert.equal(body.act, NL);
  assert.equal(body.items.length, 4);
  assert.deepEqual(body.items.slice(0, 3).map(x => x.id), [11, 12, 13], 'the lines already there keep their ids');
  assert.deepEqual(body.items[3], { name: 'Packing tape', category: 'Supplies', kind: 'monthly', amount: 40, start_date: '2026-12-01', end_date: null, is_ad_spend: false, is_marketing_cost: false, notes: '' });
  sent.length = 0;
  await assert.rejects(saveExpenses(nl(), list => [...list, ...Array.from({ length: MAX_LINES + 1 - list.length }, (_, i) => ({ name: 'Line ' + i, kind: 'monthly', amount: 1, start_date: '2026-12-01' }))]), /up to 60/);
  assert.deepEqual(sent, []);
  assert.throws(() => nextExpenses(Array.from({ length: 60 }, () => ({ name: 'x' })), l => [...l, { name: 'y' }]));
  /* where each cost comes from: a missing source says so */
  const s = costSources({ cogs: null, ship_cost: 5200, handling: null, fees: 1900, margin_pct: 0.45 });
  assert.deepEqual(s.map(x => x.from), ['Missing', 'Triple Whale', 'Missing', 'Triple Whale', 'This page']);
  setWriter(null);
});

await ok('store source: one write { act, mode }; the label read back', async () => {
  await fresh();
  await saveStore(nl(), 'tw');
  assert.deepEqual(sent, [['store.source', { act: NL, mode: 'tw' }]]);
  assert.deepEqual(storeView({ mode: 'tw', store_label: 'Triple Whale', store_source: 'triple_whale' }), { mode: 'tw', modeLabel: 'Triple Whale', label: 'Triple Whale', source: 'triple_whale' });
  assert.equal(storeView({ mode: 'nope' }).mode, 'auto');
  setWriter(null);
});

await ok('attribution source (own tracking PR 4): attr.save { act, mode }; our own mode waits on the checks; tw by default', async () => {
  await fresh();
  assert.equal((await attrRead(NL, { fresh: true })).data.mode, 'tw');
  const own = ATTR_MODES[1].id;
  await assert.rejects(saveAttr(nl(), own), e => e instanceof ApiError && e.status === 409);
  await saveAttr(nl(), 'tw');
  assert.deepEqual(sent, [['attr.save', { act: NL, mode: own }], ['attr.save', { act: NL, mode: 'tw' }]]);
  assert.equal(attrView(null).mode, 'tw'); assert.equal(attrView({ mode: 'nope' }).mode, 'tw');
  const v = attrView({ mode: own, lc_from: '2026-11-20', gate: true, coverage_14d: { orders: 40, share: 0.9 } });
  assert.deepEqual([v.mode, v.from, v.orders, v.share, v.gate], [own, '2026-11-20', 40, 0.9, true]);
  /* review 8: the block is the team's only; a client and See as client never draw it (nor read it) */
  assert.equal(attrVisible(perms({ role: 'client' })), false);
  assert.equal(attrVisible(perms({ role: 'owner', asClient: true })), false);
  assert.equal(attrVisible(perms({ role: 'team' })), true); assert.equal(attrVisible(perms({ role: 'owner' })), true);
  assert.ok(fs.readFileSync(path.join(DIR, 'index.js'), 'utf8').includes('attrVisible(S.P) ? await attrBlock(S) : null'));
  setWriter(null);
});

await ok('a 200 answer that carries { error } throws with the server words', async () => {
  setWriter(async () => ({ error: 'unknown account' }));
  await assert.rejects(send('brand.save', { id: NL, target_roas: 3 }), e => e instanceof ApiError && e.message === 'unknown account');
  setWriter(null);
});

await ok('who may save: the owner all, the team goals and costs, a client its own goals and ad rules, See as client nothing', async () => {
  const NL = { id: 'brand_northlake_golf', handsOff: false }, OTHER = { id: 'brand_summit_sticks', handsOff: false };
  assert.deepEqual(perms({ role: 'owner', asClient: false }), { save: true, team: true, owner: true });
  assert.deepEqual(perms({ role: 'team', asClient: false }), { save: true, team: true, owner: false });
  assert.deepEqual(perms({ role: 'client', asClient: false }), { save: false, team: false, owner: false }, 'no brand on screen');
  /* Cole 2026-11-26: a real client login edits its own goals and ad rules, never costs, the store source or hands off */
  const client = { role: 'client', realRole: 'client', asClient: false, me: { role: 'client', client: {} }, brands: [NL] };
  assert.deepEqual(perms(client, NL), { save: true, team: false, owner: false });
  assert.equal(perms(client, OTHER).save, false, 'not a brand of theirs');
  assert.equal(perms(client, { ...NL, handsOff: true }).save, false, 'a hands off brand');
  assert.equal(perms({ ...client, me: { role: 'client', client: { readOnly: true } } }, NL).save, false, 'a look and approve login');
  assert.equal(perms({ ...client, me: { role: 'client', client: { hq: true } } }, NL).save, false, 'a pinned HQ login');
  assert.equal(perms({ ...client, preview: { email: 'x@example.com' }, asClient: true }, NL).save, false, 'a client preview');
  assert.deepEqual(perms({ role: 'client', asClient: true, realRole: 'owner', brands: [NL] }, NL), { save: false, team: false, owner: false }, 'See as client');
  assert.equal(perms({ role: 'team', me: { role: 'team', access: 'viewer' } }, NL).save, false, 'a view only teammate');
  await useFixtures({ role: 'team' });
  assert.deepEqual(perms(session()), { save: true, team: true, owner: false });
  /* the page draws the store source and hands off controls only for the owner, costs for the team, and no read only line */
  const page = fs.readFileSync(path.join(DIR, 'index.js'), 'utf8');
  assert.match(page, /const control = P\.owner\s*\?/);
  assert.match(page, /P\.owner \? row\('Change it'/);
  assert.match(page, /P\.save \? h\('div', \{ class: 'st6-bar' \}/);
  assert.match(page, /P\.team \? button\('Add a cost'/);
  assert.match(page, /const P = perms\(session\(\), brand\);/);
  assert.ok(!page.includes('The team changes these settings'), 'the read only line is gone');
});

await ok('connections: the four Shopify states and the missing scopes by name', async () => {
  assert.equal(shopifyState({ status: 'connected', missing_scopes: [] }).label, 'Connected');
  const sc = shopifyState({ status: 'connected', missing_scopes: ['read_analytics', 'read_customers'] });
  assert.equal(sc.label, 'Open the app in Shopify once'); assert.deepEqual(sc.missing, ['read_analytics', 'read_customers']);
  assert.match(sc.note, /read_analytics, read_customers/);
  assert.equal(shopifyState({ status: 'uninstalled', reconnect: false }).label, 'Removed');
  assert.equal(shopifyState({ status: 'uninstalled', reconnect: true }).label, 'Open the app in Shopify once');
  assert.equal(shopifyState({ status: 'not_connected' }).label, 'Not connected');
  assert.equal(shopifyState(null).label, 'Not connected');
  await fresh();
  const shops = (await connectionsRead()).data.clients;
  const rec = (await brandsRead()).data.brands.find(b => b.id === NL);
  const rows = connectionRows(rec, shops.find(c => c.act_id === NL));
  assert.equal(rows[0].id, 'shopify'); assert.deepEqual(rows[0].missing, ['read_analytics']); assert.equal(rows[0].days, 58);
  assert.deepEqual(rows.map(r => r.id), ['shopify', 'triple_whale', 'meta', 'google', 'klaviyo']);
  /* the real connection objects: kind google_ads, a disconnected row, an error */
  const real = connectionRows({ connections: [{ kind: 'meta', status: 'active', label: 'US account' }, { kind: 'google_ads', status: 'disconnected' }, { kind: 'klaviyo', status: 'active', last_error: 'Key expired' }] }, null);
  assert.deepEqual(real.map(r => [r.id, r.label]), [['shopify', 'Not connected'], ['meta', 'Connected'], ['google', 'Not connected'], ['klaviyo', 'Needs a look']]);
  setWriter(null);
});

await ok('a goal measure change clears the platform goals still in the old unit, and the confirm says so', () => {
  const b = { goal_metric: 'roas', goal_meta: 2.2, goal_google: 3, goal_tiktok: null };
  assert.deepEqual(goalWrites(NL, b, { ...b, goal_metric: 'cpa' }), [['rules.save', { act: NL, rules: { goal_metric: 'cpa', goal_meta: 0, goal_google: 0 } }]]);
  assert.deepEqual(changeLines(goalChanges(b, { ...b, goal_metric: 'cpa' })), ['Goal measure: ROAS to Cost per sale',
    'Meta goal: 2.20x to Not set (cleared: it was a ROAS goal)', 'Google goal: 3.00x to Not set (cleared: it was a ROAS goal)']);
  /* one typed again in the new unit is kept, and printed as money */
  assert.deepEqual(goalWrites(NL, b, { ...b, goal_metric: 'cpa', goal_meta: 40 }), [['rules.save', { act: NL, rules: { goal_metric: 'cpa', goal_meta: 40, goal_google: 0 } }]]);
  assert.equal(changeLines(goalChanges(b, { ...b, goal_metric: 'cpa', goal_meta: 40 }))[1], 'Meta goal: 2.20x to $40');
  /* no measure change: nothing cleared */
  assert.deepEqual(goalWrites(NL, b, { ...b }), []);
});

await ok('a platform goal prints in its goal measure: a ratio for ROAS, money for a cost', () => {
  assert.equal(valueText('goal_meta', 2.2, 'roas'), '2.20x');
  assert.equal(valueText('goal_meta', 40, 'cpa'), '$40');
  assert.equal(valueText('goal_google', 55, 'ncpa'), '$55');
  assert.equal(valueText('goal_tiktok', 0.6, 'cpl'), '$0.60');
  assert.equal(valueText('goal_meta', null, 'cpa'), 'Not set');
});

await ok('goal boxes: sane bounds, whole days, and text that is not a number is refused (never saved as Not set)', () => {
  assert.match(badValue('target_roas', 25), /cannot be over 20\.00x/);
  assert.equal(badValue('target_roas', 20), null);
  assert.match(badValue('goal_meta', 25, 'roas'), /over/);
  assert.equal(badValue('goal_meta', 25, 'cpa'), null, 'a $25 Meta cost goal is fine');
  assert.match(badValue('cr_min_days', 2.5), /whole number/);
  assert.match(badValue('judge_days', 1.5), /whole number/);
  assert.match(badValue('cr_scale_buys', 2.5), /whole number/);
  assert.match(badValue('target_cpa', NaN), /not a number/);
  assert.match(badValue('target_cpa', 'abc'), /not a number/);
  /* a box with bad text is a change (not "no change" and not "Not set") and the save refuses it before any write */
  const b = { goal_metric: 'cpa', target_cpa: null };
  assert.equal(goalChanges(b, { ...b, target_cpa: NaN }).length, 1);
  assert.throws(() => goalWrites(NL, b, { ...b, target_cpa: NaN }), /not a number/);
  assert.throws(() => goalWrites(NL, { cr_min_days: 3 }, { cr_min_days: 2.5 }), /whole number/);
  assert.equal(valueText('target_cpa', NaN), 'Not a number');
});

await ok('a goal save that stops part way names what saved and still reads the brands fresh', async () => {
  await fresh();
  setWriter(async (name, body, spec) => { if (name === 'rules.save') throw new ApiError('Server busy', 503); sent.push([name, body]); return sampleWrite(name, body, spec); });
  const b0 = await sheetNow();
  await assert.rejects(saveGoals(nl(), b0, { ...b0, target_roas: 3, goal_meta: 2.8 }),
    e => e instanceof ApiError && /Server busy/.test(e.message) && /Saved before it stopped: Goal ROAS/.test(e.message) && e.saved.includes('Goal ROAS'));
  assert.equal(nl().target_roas, 3, 'the session holds what did save');
  assert.equal((await goalFor(nl(), 'roas', { platform: 'meta' })).value, 2.2, 'the part that failed is not shown as saved');
  setWriter(null);
});

await ok('hands off: the server default list matches the worker, and decides when never saved', async () => {
  const src = fs.readFileSync(path.join(ROOT, '..', 'worker', 'src', 'handsoff.js'), 'utf8');
  const m = src.match(/HANDS_OFF_DEFAULT\s*=\s*Object\.freeze\(\[([^\]]*)\]\)/);
  assert.ok(m, 'the worker list is found');
  const worker = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  assert.deepEqual([...HANDS_OFF_DEFAULT], worker);
  const id = HANDS_OFF_DEFAULT[0];
  assert.deepEqual(handsOffState({}, id), { on: true, saved: false });
  assert.deepEqual(handsOffState({ hands_off: false }, id), { on: false, saved: true });
  assert.deepEqual(handsOffState({}, NL), { on: false, saved: false });
  assert.equal(brandOf({ id, name: 'X' }).handsOff, true, 'never saved: the default');
  assert.equal(brandOf({ id, name: 'X', goals_json: '{"hands_off":false}' }).handsOff, false, 'a saved flag wins');
  assert.equal(brandOf({ id: NL, name: 'X', goals_json: '{"hands_off":"true"}' }).handsOff, true);
});

await ok('hands off refuses unless the fresh goals is an object: never { hands_off } alone', async () => {
  await fresh();
  const b = nl();
  for (const goals of [null, undefined, [], 'x']) {
    setReader(async p => (p === '/api/accounts' ? { accounts: [{ act_id: NL, goals }] } : {}), { sample: false });
    await assert.rejects(saveHandsOff(b, true), /nothing was saved/);
  }
  assert.deepEqual(sent, []);
  setWriter(null);
});

await ok('costs: the amount is a number, "1e3" style text refused, a line already gone says so and sends nothing', async () => {
  for (const t of ['1200', '49.50', '0', '.5']) assert.ok(amountOk(t), t);
  for (const t of ['1e3', '-5', '', '12,000', '1.2.3', 'abc', ' ']) assert.ok(!amountOk(t), JSON.stringify(t));
  assert.equal(itemBody({ name: 'x', kind: 'monthly', amount: '40', start_date: '2026-12-01' }).amount, 40);
  await fresh();
  await assert.rejects(saveExpenses(nl(), list => { if (!list.some(y => y.id === 999)) throw Object.assign(new Error('Already removed.'), { gone: true }); return list; }), e => e.gone && e.message === 'Already removed.');
  assert.deepEqual(sent, []);
  const page = fs.readFileSync(path.join(DIR, 'index.js'), 'utf8');
  assert.match(page, /past months too/, 'the Remove confirm says past months change');
  assert.match(page, /if \(bad\) \{ err\.textContent = bad; err\.hidden = false; \} else sh\.close\(\)/, 'the sheet closes only after the save lands');
  setWriter(null);
});

await ok('editing a line a teammate removed: refused before any write, said plainly (no ReferenceError)', async () => {
  await fresh();
  const x = { id: 999, name: 'Gone line' };
  const edit = list => {
    if (!list.some(y => String(y.id) === String(x.id))) throw goneError('This line was removed by someone else. Nothing was saved.');
    return list;
  };
  await assert.rejects(saveExpenses(nl(), edit), e => e.gone === true && /removed by someone else/.test(e.message));
  assert.deepEqual(sent, []);
  /* the page builds the error from one module level helper, never a name local to another section */
  const page = fs.readFileSync(path.join(DIR, 'index.js'), 'utf8');
  assert.ok(!/const gone\b/.test(page), 'no section-local gone helper');
  assert.equal((page.match(/throw goneError\(/g) || []).length, 2);
  setWriter(null);
});

await ok('a measure change resets every platform goal, typed ones too (never saved in the new unit)', () => {
  const page = fs.readFileSync(path.join(DIR, 'index.js'), 'utf8');
  assert.match(page, /for \(const k of PLATFORM_KEYS\) \{ touched\.delete\(k\); after\[k\] = id === before\.goal_metric \? before\[k\] : null; \}/);
  /* a Meta goal typed in ROAS, then the measure moved to cost per sale: the page sets it to null, so it is cleared */
  const b = { goal_metric: 'roas', goal_meta: 2.2 };
  assert.deepEqual(goalWrites(NL, b, { goal_metric: 'cpa', goal_meta: null }), [['rules.save', { act: NL, rules: { goal_metric: 'cpa', goal_meta: 0 } }]]);
});

await ok('a partial save stopped by a sign in or rights refusal keeps the names of what saved', () => {
  const e401 = Object.assign(new ApiError('Unauthorized', 401), { saved: ['Goal ROAS'] });
  assert.equal(errText(e401), 'Your sign in ran out. Sign in again, then save. Saved before it stopped: Goal ROAS. The rest was not saved.');
  const e403 = Object.assign(new ApiError('owner only', 403), { saved: ['Goal ROAS', 'Goal cost per sale'] });
  assert.match(errText(e403), /^This login is not allowed to change that\. Saved before it stopped: Goal ROAS, Goal cost per sale\./);
  assert.equal(errText(new ApiError('x', 403)), 'This login is not allowed to change that.');
  assert.equal(errText(new ApiError('Server busy Saved before it stopped: Goal ROAS.', 503)), 'Server busy Saved before it stopped: Goal ROAS.');
  assert.equal(errText(null), 'No answer from the server.');
});

await ok('writes only through write.js, every name on the list, no network of its own', () => {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));
  for (const f of files) {
    const s = fs.readFileSync(path.join(DIR, f), 'utf8');
    assert.ok(!/\bfetch\b/.test(s.replace(/\/\*[\s\S]*?\*\//g, '')), f + ' opens no network');
    for (const m of s.matchAll(/send\('([a-z.]+)'/g)) assert.ok(m[1] in WRITES, f + ': ' + m[1] + ' is on the list');
  }
  const reads = fs.readFileSync(path.join(DIR, 'reads.js'), 'utf8');
  for (const n of ['brand.save', 'rules.save', 'expenses.save', 'store.source']) assert.ok(reads.includes("'" + n + "'") || n === 'rules.save', n + ' is sent from reads.js');
  assert.ok(fs.readFileSync(path.join(ROOT, 'router.js'), 'utf8').includes("BUILT.add('settings/index')"));
});

done('settings');
