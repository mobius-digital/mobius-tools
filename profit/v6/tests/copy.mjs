// node tests/copy.mjs (from profit/v6). The copy rules the copy audit (P1) asks the code to keep:
//   COPY-2  no "Buyer list" anywhere on screen or in a change reason
//   COPY-3  Meta's raw status words never reach a change row ("ACTIVE to PAUSED" reads "On to Off")
//   COPY-4  one client filter (pages/changes/model.js clientChanges) for every client surface: only rows with a
//           client line, never an undone row, never a staff name; Home, Ads, Sale day and Changes all use it
//   COPY-5  one cleanError (kit/states.js): no API path, id, model key or HTTP code reaches the screen
//   COPY-6  Orders for a count, Sales for dollars
//   COPY-7  one store sales name per scope; COPY-8 the Store MER goal is never named as a ROAS goal
//   COPY-9  one name per number: Cost per new customer (not CAC), Sales (not Sales value); money refunded stays "Refunds"
//   COPY-10 the client's Brand settings: whole sentences, no team-only tabs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { session, setSession } from '../session.js';
import { clientChanges, clientCount, CLIENT_ACTOR, teamRows, fromRaw, fromUpdates } from '../pages/changes/model.js';
import { changesFor } from '../pages/changes/reads.js';
import { forClient } from '../pages/sale-day/reads.js';
import { cleanError } from '../kit/states.js';
import { cleanError as homeClean } from '../pages/home/homedata.js';
import { bodyOf } from '../pages/ads/act-model.js';
import { STORE_SCOPE } from '../metrics.js';
import { FROZEN_SCOPE } from '../pages/reports/model.js';
import { goalFor } from '../goals.js';
import { windowFor } from '../window.js';
import { sectionsFor, sectionFor, ruleText, RULE_STANDARD, perms } from '../pages/settings/model.js';
import { fixture } from '../data.js';
import { APP_NAME } from '../config.js';

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);
const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
/** every .js file under profit/v6, tests and the owner-only preview pages left out */
function sources() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const out = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!/^(tests|node_modules)$/.test(f)) walk(p); } else if (/\.js$/.test(f)) out.push([p.slice(root.length).replace(/\\/g, '/'), readFileSync(p, 'utf8')]); } };
  walk(root);
  return out;
}

await ok('COPY-2: no "Buyer list" in any source string, and a Yes writes "From a suggestion" as its reason', () => {
  const hits = sources().filter(([p, s]) => /['"`][^'"`\n]*Buyer list/.test(s) && !/^calls(-war)?\.js$/.test(p)).map(([p]) => p);
  assert.deepEqual(hits, []);
  const b = bodyOf({ act_id: NL, do: 'pause', level: 'ad', ad_id: '1', action: 'Turn off', why: 'No sale.' });
  assert.equal(b.reason, 'From a suggestion: Turn off. No sale.');
});

await ok('COPY-3: a change row never carries ACTIVE, PAUSED or another raw Meta status word', () => {
  const raw = { id: 'x', act_id: NL, event_time: '2026-11-27T15:00:00Z', summary: 'Turn off ad "Wedge | Video": ACTIVE to PAUSED', category: 'ad_paused', object_type: 'AD' };
  const [t] = teamRows([fromRaw(raw)]);
  assert.equal(t.what, 'Turn off ad "Wedge | Video": On to Off');
  const [u] = fromUpdates([{ id: 'u', at: raw.event_time, summary: 'Ad set PENDING_REVIEW to ACTIVE', category: 'review' }]);
  assert.ok(!/ACTIVE|PAUSED|PENDING_REVIEW/.test(u.what), u.what);
  /* the pages print plainStatus over the summary (aria labels too) */
  assert.match(src('pages/home/index.js'), /'aria-label': `\$\{M\.plainStatus\(/);
  assert.match(src('pages/sale-day/index.js'), /M\.plainStatus\(M\.wholeMoney\(r\.summary\)\)/);
});

/* the log: a write with a client line, a write later undone (and its "Undone:" row), a row with no client line,
   a Meta event, a dismissed row */
const LOG = [
  { id: '1', at: '2026-11-27T15:00:00Z', actor: 'pat.doyle@example.com', eventType: 'locus_write', note: 'Write mw_a1.', summary: 'Budget: $200/day to $260/day', category: 'budget', clientWhy: 'Sales ran ahead of the goal, so we raised the budget.', manual: true },
  { id: '2', at: '2026-11-27T16:00:00Z', actor: 'sam.rivera@example.com', eventType: 'locus_write', note: 'Write mw_b2.', summary: 'Budget: $100/day to $150/day', category: 'budget', clientWhy: 'More budget on the winner.', manual: true },
  { id: '3', at: '2026-11-27T17:00:00Z', actor: 'sam.rivera@example.com', eventType: 'locus_write', note: 'Undo of mw_b2.', summary: 'Undone: Budget: $100/day to $150/day', category: 'other', clientWhy: null, manual: true },
  { id: '4', at: '2026-11-27T18:00:00Z', actor: 'Strategist', eventType: 'strategist_write', note: 'Write mw_c3.', summary: 'New ad', category: 'new_creative', clientWhy: null, manual: true },
  { id: '5', at: '2026-11-27T19:00:00Z', actor: 'Meta', summary: 'Ad delivered', category: 'other', clientWhy: null },
  { id: '6', at: '2026-11-27T20:00:00Z', actor: 'Pat Doyle', summary: 'Turned off ad "Old"', category: 'ad_paused', clientWhy: 'This ad stopped selling.', confirmed: -1 },
];

await ok('COPY-4: clientChanges keeps only rows with a client line, drops undone writes and their Undone rows, names no one', () => {
  const rows = clientChanges(LOG);
  assert.deepEqual(rows.map(r => r.id), ['1']);
  assert.ok(rows.every(r => r.actor === CLIENT_ACTOR && r.actor === 'Our team'));
  assert.ok(rows.every(r => r.reason === r.clientWhy && r.note === null), 'the team reason and the write note never ride along');
  assert.equal(clientCount(1), '1 change made for you'); assert.equal(clientCount(3), '3 changes made for you');
});

await ok('COPY-4: the Changes page, Sale day, Home and Ads all read a client list through clientChanges', async () => {
  setSession({ asClient: true });
  try {
    const d = await changesFor(nl(), windowFor(nl(), { preset: '7d' }), { client: true });
    assert.ok(d.rows.every(r => r.who == null && !r.undone && r.why), 'no names, no undone rows, a client line on each');
    const all = (await fixture('activities')).rows;
    const allowed = new Set(clientChanges(all.map(fromRaw)).map(r => r.id));
    assert.ok(d.rows.every(r => allowed.has(r.id)));
    const sd = forClient({ changes: { rows: LOG, state: 'ok' } });
    assert.deepEqual(sd.changes.rows.map(r => [r.id, r.actor]), [['1', 'Our team']]);
  } finally { setSession({ asClient: false }); }
  /* the other two surfaces call the same function for a client */
  assert.match(src('pages/home/index.js'), /client \? clientChanges\(all\) : all/);
  assert.match(src('pages/ads/meta-view.js'), /chClient \? clientChanges/);
  assert.match(src('pages/ads/detail.js'), /clientView\(\) \? clientChanges\(ch\.rows\)/);
  assert.match(src('pages/changes/reads.js'), /clientRows\(teamRows\(clientChanges\(raw\)/);
  assert.match(src('pages/sale-day/reads.js'), /return team \? b : forClient\(b\)/);
  /* the client never reads "team changes" */
  assert.match(src('pages/ads/changes.js'), /client \? clientCount\(team\.length\)/);
});

await ok('COPY-5: one cleanError that redacts, never replaces: the sentence stays, ids, paths and emails go', () => {
  assert.equal(homeClean, cleanError, 'Home uses the kit one');
  const eq = (inp, out) => assert.equal(cleanError(inp), out, inp);
  /* machine words become plain words; a leading name or clause is kept */
  eq('TikTok: No sample fixture for profit /api/hub/paid?platform=tiktok&act=brand_fairway_supply&from=2026-11-24&to=2026-11-30&cmp=prev&model=lastPlatformClick', 'TikTok: that did not load. Try again in a minute.');
  eq('HTTP 500', 'That did not load. Try again in a minute.');
  eq('HTTP 502 Bad Gateway', 'Busy right now. Try again in a moment.');
  eq('d1_error: d1 db is overloaded. too many resources consumed within a 10 second window', 'Busy right now. Try again in a moment.');
  eq('Not in v6 yet', 'This cannot be changed here yet.');
  eq('v6 is read only', 'This cannot be changed here yet.');
  eq('Failed to fetch', APP_NAME + ' did not answer. Try again.');
  eq("TypeError: Cannot read properties of undefined (reading 'rows')", 'Something went wrong on our side. Try again in a minute.');
  eq('Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON', 'Something went wrong on our side. Try again in a minute.');
  eq('KV GET failed: 401 Unauthorized', 'Something went wrong on our side. Try again in a minute.');
  /* half-done writes keep what happened */
  eq('The minimum came off, but the ad set was not paused: HTTP 500', 'The minimum came off, but the ad set was not paused: that did not load. Try again in a minute.');
  eq('The minimum came off, but the ad set was not paused: Failed to fetch', 'The minimum came off, but the ad set was not paused: ' + APP_NAME + ' did not answer. Try again.');
  eq('The minimum came off, but the ad set was not paused: Meta did not take it.', 'The minimum came off, but the ad set was not paused: Meta did not take it.');
  /* ids, uuids, emails and paths come out, the words stay */
  eq('campaign ' + '1202512740' + '10350115 not found', 'campaign not found');   /* split so the public check sees no real id */
  eq('Brand 3f2a1b4c-1234-4abc-9def-0123456789ab has no store', 'Brand has no store');
  eq('Not saved: owner only (cole@example.com)', 'Not saved: owner only');
  eq('Meta refused act' + '_1234567890: budget too low', 'Meta refused: budget too low');
  /* never touched: money, counts, Upload failed, Meta's own refusal, plain info, a team note with ?sample=1 */
  for (const keep of ['Raised the budget to $503/day', 'Sent to 504 people', 'Upload failed: the picture is over 10 MB.', 'Rate limits: Meta lets us change a budget 4 times an hour.',
    'Meta: Your campaign budget must be at least $51.00 because of ad_set minimums.', 'Timed out',
    'Orders by day and hour, and order value distribution: not connected yet. They need a read of each order; with ?sample=1 they draw on sample numbers']) eq(keep, keep);
  for (const bad of ['/api/x?act=1', 'brand_northlake_golf', 'lastPlatformClick', 'mw_ab12cd', 'a@example.com']) assert.ok(!cleanError('Could not save ' + bad + ' now').includes(bad), bad);
  /* errorState, notConnected and empty clean their text; a toast only when it is a failure */
  assert.match(src('kit/states.js'), /export function errorState[^]*?text = text && screenText\(text\)/);
  assert.match(src('kit/states.js'), /export function empty[^]*?text = text && screenText\(text\)/);
  assert.match(src('kit/blocks.js'), /missingText\(screenText\(text\)\)/);
  assert.match(src('kit/overlay.js'), /toast-t' \}, tone === 'bad' \? screenText\(text\) : text\)/);
  /* the pages that print an error themselves clean it too */
  for (const [p, re] of [['pages/sale-day/index.js', /cleanError\(A\.stateNote\)/], ['pages/my-day/index.js', /cleanError\(bell\.error\)/], ['pages/notifications/index.js', /cleanError\(bell\.error\)/],
    ['pages/settings/index.js', /'Last error: ' \+ cleanError\(c\.error\)/], ['kit/metric.js', /cleanError\(m\.stateNote\)/]]) assert.match(src(p), re, p);
});

await ok('COPY-6 and COPY-9: Orders for counts, Sales for dollars, Cost per new customer', () => {
  const ad = src('kit/adcard.js');
  assert.match(ad, /purchases: \{ label: 'Orders', format: 'count'/); assert.match(ad, /revenue: \{ label: 'Sales', format: 'money'/);
  const hits = sources().filter(([, s]) => /label: 'Sales', format: 'count'|'Sales value'|\['CAC',|label: 'CAC'/.test(s)).map(([p]) => p);
  assert.deepEqual(hits, []);
  assert.match(src('pages/creative/ww/model.js'), /\{ value: 'purchases', label: 'Orders' \}/);
});

await ok('COPY-7: one store sales name per scope, on Home, Reports and the client report', () => {
  assert.equal(STORE_SCOPE.web.name, 'Online store sales'); assert.equal(STORE_SCOPE.all.name, 'Store sales (all channels)');
  assert.equal(FROZEN_SCOPE.web.name, STORE_SCOPE.web.name); assert.equal(FROZEN_SCOPE.all.name, STORE_SCOPE.all.name);
  assert.ok(!/not read yet/.test(STORE_SCOPE.all.label));
  assert.match(src('metrics.js'), /label: scope\.webOnly \? 'Online store' : 'All Shopify channels'/, 'Sales by channel never calls every channel "Online store"');
  assert.ok(!/all Shopify sales \(not tax\)/.test(src('pages/email/overview.js')));
});

await ok('COPY-8: the Store MER goal is never named as a ROAS goal', async () => {
  await useFixtures({ client: j => ({ ...j, goals_planned: false }) });
  const g = await goalFor(nl(), 'store_mer', { date: '2026-11-27', now: Date.parse('2026-12-02T18:00:00Z') });
  if (g.value != null && g.rung === 'brand') { assert.match(g.name, /^Store MER goal /); assert.ok(!/ROAS/.test(g.name)); }
  assert.match(src('pages/settings/index.js'), /'The goal each page shows now\. A sale or a month plan replaces it while it runs\.'/);
  await useFixtures();
});

await ok('COPY-10: a client reads whole sentences and no team-only tabs on Brand settings', () => {
  const client = perms({ role: 'client' }), seeAs = perms({ role: 'owner', asClient: true }), team = perms({ role: 'team' });
  for (const P of [client, seeAs]) {
    assert.deepEqual(sectionsFor(P).map(s => s.id), ['goals', 'costs', 'connections']);
    assert.equal(sectionFor('handsoff', P), 'goals'); assert.equal(sectionFor('store', P), 'goals');
  }
  assert.deepEqual(sectionsFor(team).map(s => s.id), ['goals', 'costs', 'connections', 'store', 'handsoff']);
  assert.equal(ruleText('cr_judge_x', null), '2x (agency standard)');
  assert.equal(ruleText('cr_min_days', 0), '3 days (agency standard)');
  assert.equal(ruleText('cr_min_days', 5), '5 days');
  assert.equal(ruleText('judge_spend', null), 'the agency standard');
  for (const k of Object.keys(RULE_STANDARD)) assert.ok(!/Not set/.test(ruleText(k, null)), k);
  const s = src('pages/settings/index.js');
  assert.match(s, /'The rules our team uses to judge your ads\.'/);
  assert.match(s, /'Suggestions judge every ad set on this measure\.'/);
  assert.ok(!/Ad calls judge|Make no call/.test(s));
});

await ok('COPY-4 (re-check): the number panel, Reports and Ads > Google read a client list through clientChanges too', async () => {
  assert.match(src('pages/metric/index.js'), /changeSplit\(clientView\(\) \? clientChanges\(c\.rows \|\| \[\]\)/);
  assert.match(src('pages/metric/index.js'), /M\.plainStatus\(r\.summary \|\| 'Change'\)/);
  assert.match(src('pages/reports/report.js'), /changeSplit\(TEAM \? \(d\.ch\.rows \|\| \[\]\) : clientChanges\(d\.ch\.rows \|\| \[\]\)\)/);
  assert.match(src('pages/ads/google-view.js'), /client \? clientChanges\(base\) : base/);
  /* the worker answers a client the same list (account-health brandguard.js clientActivities, both copies) */
  const bg = n => readFileSync(new URL('../../../' + n + '/worker/src/brandguard.js', import.meta.url), 'utf8');
  assert.equal(bg('account-health'), bg('profit'), 'brandguard.js is the same in both workers');
  assert.match(bg('account-health'), /export function clientActivities\(rows\)/);
  assert.match(readFileSync(new URL('../../../account-health/worker/src/worker.js', import.meta.url), 'utf8'), /rows: clientScope\(request\) \? clientActivities\(results\) : results/);
});

await ok('COPY-7 (re-check): one short scope word inside a line, the long one only under the hero', () => {
  assert.equal(STORE_SCOPE.all.short, 'every Shopify channel'); assert.equal(STORE_SCOPE.web.short, 'online store only');
  assert.match(src('metrics.js'), /label: scope\.webOnly \? 'Online store' : 'All Shopify channels', note: null/);
  assert.ok(!/'Store sales: ' \+/.test(src('pages/store/sales.js') + src('pages/reports/report.js')));
  assert.match(src('pages/settings/index.js'), /P\.save \? 'What this brand is judged on\. Blank means Not set\.' : 'What your brand is judged on\.'/);
});

await ok('COPY-5 (round 2): a half-done sentence keeps its first clause; no broken sentence after a redaction', () => {
  const eq = (inp, out) => assert.equal(cleanError(inp), out, inp);
  eq('The report is made, but the talking points did not come: the model is overloaded right now', 'The report is made, but the talking points did not come: busy right now. Try again in a moment.');
  eq('Not saved: brand_id is required', 'Not saved: a field is missing.');
  eq('cole@example.com is not allowed to change that', 'This login is not allowed to change that');
  eq('brand_alpha has no store', 'This brand has no store');
  eq('Could not save the budget (HTTP 500) so nothing changed', 'Could not save the budget so nothing changed');
  eq('d1_error: d1 db is overloaded. too many resources', 'Busy right now. Try again in a moment.');
  eq('KV GET failed: 401 Unauthorized', 'Something went wrong on our side. Try again in a minute.');
});

await ok('COPY-5 (round 3): a part-way save keeps its "Saved before it stopped" list whatever the error said', async () => {
  const eq = (inp, out) => assert.equal(cleanError(inp), out, inp);
  const LIST = 'Saved before it stopped: Goal ROAS, Goal CPA. The rest was not saved.';
  eq('Not saved. HTTP 400 ' + LIST, 'Not saved. ' + LIST);
  eq('Failed to fetch ' + LIST, APP_NAME + ' did not answer. Try again. ' + LIST);
  eq('Not all saved: ' + cleanError('') + ' ' + LIST, 'Not all saved: that did not load. Try again in a minute. ' + LIST);
  eq('Could not save (HTTP 404 Not Found) Then retry', 'Could not save Then retry');
  /* the save cleans the server's words before it adds the list (pages/settings/reads.js) */
  assert.match(src('pages/settings/reads.js'), /new ApiError\(cleanError\(\(e && e\.message\) \|\| ''\) \+ ' Saved before it stopped: '/);
});

/* ---------- P2 (COPY-11 to COPY-31) ---------- */
/** The string literals on code lines (comments left out) of every source file but calls-war.js (copied from v5) and
    defs.js (its RENAMED map holds the old names on purpose). */
function uiStrings() {
  const out = [];
  for (const [p, s] of sources()) {
    if (/^(calls-war|defs)\.js$/.test(p)) continue;
    let inBlock = false;
    for (const line of s.split(/\r?\n/)) {
      const t = line.trim();
      if (inBlock) { if (t.includes('*/')) inBlock = false; continue; }
      if (/^\/\*/.test(t) && !t.includes('*/')) { inBlock = true; continue; }
      if (/^(\/\/|\/\*|\*)/.test(t)) continue;
      for (const m of line.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) out.push([p, m[1] ?? m[2] ?? m[3]]);
    }
  }
  return out;
}
const hitsOf = re => uiStrings().filter(([, s]) => re.test(s)).map(([p, s]) => p + ': ' + s.slice(0, 80));

await ok('COPY-11: American spelling (canceled)', () => {
  assert.deepEqual(hitsOf(/\bCancelled\b|\bcancelled and\b/), []);
});

await ok('COPY-12: no developer words on screen', () => {
  assert.deepEqual(hitsOf(/\?sample=1 they|[Tt]he server (did not (?!answer)|has not|listed|says|totals|default)|No answer from the server|server could not file|\(server default\)|dedup and|Amazon Ads API|Klaviyo key|brand's key|linear \(all\)|tw_adid, left|Carries tw_adid|Dry run first|'No suffix'|Our suffix on|Could not draw |a part with no read yet|Claude key or credit|product mailbox/), []);
});

await ok('COPY-13: "updated", not "read", for a data update', async () => {
  const { syncedItem } = await import('../pages/ads/shared.js');
  assert.equal(syncedItem('Meta', '2026-11-30T12:00:00Z').label, 'Meta updated');
  const { reportState } = await import('../pages/reports/model.js');
  assert.equal(reportState({ status: 'draft', read_status: 'drafted', period_start: '2026-11-23', period_end: '2026-11-29' }).text, 'Summary drafted, not approved');
  assert.deepEqual(hitsOf(/checks? not read yet|Read again|Oldest read |Store read and|in the store read|store read (did|sends|has)|Thumbnail not read|at the read\.|, read ' \+|Trybe read |Last read /), []);
});

await ok('COPY-14: one no-value word, and a cell says what is missing', async () => {
  const { DASH } = await import('../pages/creative/ww/model.js');
  assert.equal(DASH, 'No data');
  const ch = src('kit/channels.js');
  assert.ok(!/'None'\)/.test(ch)); assert.match(ch, /'No spend'/); assert.match(ch, /'No sales'/);
});

await ok('COPY-15: the compare value reads its dates or "Previous period", never "prev" or "Was"', () => {
  assert.deepEqual(hitsOf(/^prev $|^, prev $|^Was $|vs prev period/), []);
  assert.match(src('kit/table.js'), /'last year' : 'previous period'/);
  assert.match(src('pages/reports/report.js'), /const prevText = d =>/);
});

await ok('COPY-16: dates read "Dec 1", times "12:26 PM", ranges "0 to 3"', async () => {
  const { dueDay } = await import('../bell-model.js');
  assert.equal(dueDay('2026-12-01'), 'Dec 1'); assert.equal(dueDay('Fri'), 'Fri');
  const { clock } = await import('../pages/sale-day/model.js');
  assert.equal(clock(Date.parse('2026-11-28T18:26:00Z'), 'America/Chicago'), '12:26 PM');
  const { tireColumns } = await import('../pages/creative/ww/model.js');
  assert.deepEqual(tireColumns([{ label: 'Days 0-3', cpa: 30 }, { label: 'Days 4-7', cpa: 40 }]).map(c => c.label), ['Days 0 to 3', 'Days 4 to 7']);
  assert.ok(!/\.replace\('-', '\/'\)/.test(src('pages/plan/profit.js')), 'no 09/02 style dates');
});

await ok('COPY-17 and COPY-18: plurals and the Pace line', () => {
  assert.match(src('pages/creative/what-works.js'), /\$\{p\.n === 1 \? 'ad' : 'ads'\}/);
  assert.match(src('pages/plan/calendar.js'), /sd\.length === 1 \? ' send' : ' sends'/);
  assert.match(src('pages/all-brands/index.js'), /\['change', 'changes'\]/);
  assert.deepEqual(hitsOf(/^About\. $|^Final\. $/), []);
});

await ok('COPY-19 to COPY-23: one name each (Other ad costs, CPA, last click, Sale day, Suggestions, SMS)', () => {
  assert.deepEqual(hitsOf(/Custom ad spend/), []);
  assert.deepEqual(hitsOf(/^Cost per sale$|Goal cost per sale|ROAS and cost per sale/), []);
  assert.deepEqual(hitsOf(/last platform click/), []);
  assert.deepEqual(hitsOf(/War Room check-in|Open the War Room|^War Room$|Ad calls waiting|Ad calls judge/), []);
  assert.deepEqual(hitsOf(/=== 'sms' \? 'Text'|^Text campaign$|^Text: $/), []);
  assert.match(src('pages/email/sheet.js'), /h\('span', \{ class: 'em-ch' \}, 'SMS'\)/);
});

await ok('COPY-24: a worked-out source note is lower case after its first word', () => {
  assert.match(src('metrics.js'), /`\$\{top\.label\} over \$\{String\(bottom\.label \|\| ''\)\.toLowerCase\(\)\}`/);
});

await ok('COPY-25: client wording (the idea line, no suggestion modes, no old-app button)', () => {
  const r = src('pages/creative/review.js');
  assert.match(r, /'The idea is waiting on your answer\.'/); assert.ok(!/h\('b', null, 'The idea'\), done/.test(r));
  assert.match(src('pages/profile/index.js'), /client \? null : deviceCard\('Suggestions'/);
  assert.match(src('router.js'), /action: clientSide\(\) \? null : oldLink\(/);
});

await ok('COPY-26: sign-in link, "vs last week", whole dollars on the client report platforms', () => {
  assert.deepEqual(hitsOf(/\bsign in link\b/), []);
  const p = src('pages/reports/public.js');
  assert.match(p, /% vs last \$\{unit\}/); assert.match(p, /spend: dollars\(c\.cur\.spend\)/);
});

await ok('COPY-27: team notes in plain words, "these dates" not "this window"', () => {
  assert.deepEqual(hitsOf(/this window|Not read in full|muted last row|Last 30 days, fixed|Flows are read on/), []);
  assert.match(src('kit/gallery.js'), /same channel/);
});

await ok('COPY-28: Team, Clients, Approvals and Tracking say when and where their numbers come from', () => {
  for (const p of ['pages/team/index.js', 'pages/clients/index.js', 'pages/approvals/index.js', 'pages/tracking/index.js'])
    assert.match(src(p), /setHead\(\{ title: '[A-Za-z]+', asOf: [^}]*sources: /, p);
});

await ok('COPY-29 to COPY-31: no sample-world aside, a real sample summary, owner-only previews, the 9pm line', async () => {
  const { SAMPLE_SUMMARY } = await import('../pages/reports/sample.js');
  assert.ok(!/•|exactly as approved|Sample read/.test(SAMPLE_SUMMARY)); assert.equal(SAMPLE_SUMMARY.split('\n').length, 3);
  assert.ok(!/sample world’s spend/.test(src('pages/store/sales.js')));
  assert.ok(!/SAMPLE && \(r\.top === 'design'/.test(src('router.js')), 'no sample-mode way into Design or Gallery');
  assert.deepEqual(hitsOf(/9pm fix run/), []);
});

await ok('P2 re-check: the last "prev", "read" and raw dates, plurals, and a real as-of on Approvals and Tracking', async () => {
  assert.match(src('pages/ads/shared.js'), /const short = k === 'year' \? 'last year' : k === 'week' \? 'a week back' : 'previous period';/);
  assert.deepEqual(hitsOf(/^Not read$|not read yet|^read $|^, read $|^Calls on$|goal cost per sale|^last yr$|^wk back$/), []);
  assert.match(src('pages/my-day/index.js'), /'due ' \+ dueDay\(it\.due\)/);
  assert.ok(!/\.toLowerCase\(\)/.test((src('pages/team/reads.js').match(/const clock = [^\n]*/) || [''])[0]), 'Team times read 7:40 AM');
  assert.match(src('pages/plan/calendar.js'), /sd\.length - 2 === 1 \? ' send' : ' sends'/);
  const { dayText, isoDays } = await import('../fmt.js');
  assert.equal(dayText('2026-09-01'), 'Sep 1'); assert.equal(isoDays('Monday call 2026-11-16'), 'Monday call Nov 16');
  assert.match(src('pages/settings/index.js'), /'from ', dayText\(x\.start_date\)/);
  assert.match(src('pages/meetings/past.js'), /title: isoDays\(row\.title\)/);
  assert.ok(!/replace\('T', ' '\)\.slice\(0, 16\)/.test(src('pages/tracking/pixel.js')), 'pixel times in the app form');
  /* the stamp is the data's own time: the oldest read (Approvals) or the read's record (Tracking), never page-open */
  assert.match(src('pages/approvals/reads.js'), /answers\.asOf = Number\.isFinite\(at\) \? at : null/);
  assert.ok(!/asOf: Date\.now\(\) \}/.test(src('pages/approvals/index.js')));
  assert.match(src('pages/tracking/index.js'), /const r = await loadOverviewRec\(\); LOADED = r && Number\.isFinite\(\+r\.asOf\)/);
});

done('copy');
