/* Offline checks for the full-control pass (2026-10-17): every new write keeps the metawrite.js rules (look up first,
 * the brand's own object only, before -> after, a p_ext_write / p_meta_write row, a Change Log line, undo), Slack's
 * internal vs client line, the card-only list, and refusals that name the fix. In-memory SQLite; Slack, Google Ads,
 * Meta, Shopify, Klaviyo, Asana and Drive mocked; no secrets.
 *   node test-fullcontrol.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { register } from 'node:module';
/* standing.js pulls in a .wasm import; served to node as test-checkinschedule.mjs does */
register('data:text/javascript,' + encodeURIComponent(`
export async function load(url, ctx, next) {
  if (url.endsWith('.wasm')) return { format: 'module', shortCircuit: true,
    source: 'import fs from "node:fs"; export default new WebAssembly.Module(fs.readFileSync(new URL(' + JSON.stringify(url) + ')));' };
  return next(url, ctx);
}`));

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const db = new DatabaseSync(':memory:');
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied ALTER */ } } };
load(path.join(here, 'schema.sql'));
for (const f of ['brand-001.sql', 'brand-002.sql', 'brand-003.sql', 'brand-004.sql', 'brand-005.sql']) load(path.join(root, 'profit', 'worker', 'migrations', f));
load(path.join(here, 'schema.sql'));
/* ?N and plain ? (D1 takes both; a plain ? is the next number in order) */
const bindSql = sql => { let k = 0; return sql.replace(/\?(\d*)/g, (_, n) => ':p' + (n || ++k)); };
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const DB = {
  prepare(sql) {
    let args = [];
    const st = () => db.prepare(bindSql(sql));
    return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; },
      async all() { return { results: st().all(vals(args)) }; }, async run() { const r = st().run(vals(args)); return { meta: { changes: r.changes } }; } };
  },
};
const LUCKY = 'act_111', DARTEE = 'act_222';
db.exec(`INSERT INTO accounts (act_id, name, currency, tz) VALUES ('${LUCKY}', 'Lucky Golf', 'USD', 'America/Chicago'), ('${DARTEE}', 'Dartee Golf', 'USD', 'America/New_York')`);
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, legacy_key, source, internal_channel, client_channel) VALUES
  ('brand_lucky', 'lucky_golf', 'Lucky Golf', 'active', 'USD', 'America/Chicago', '${LUCKY}', 'locus', 'CINT', 'CCLIENT'),
  ('brand_dartee', 'dartee', 'Dartee Golf', 'active', 'USD', 'America/New_York', '${DARTEE}', 'locus', 'CDINT', 'CDCLIENT')`);
db.exec(`INSERT INTO connections (id, brand_id, kind, external_id, is_primary, source) VALUES ('m1', 'brand_lucky', 'meta', '${LUCKY}', 1, 'locus'), ('m2', 'brand_dartee', 'meta', '${DARTEE}', 1, 'locus'),
  ('g1', 'brand_lucky', 'google_ads', '6859198499', 1, 'locus')`);
db.exec(`CREATE TABLE IF NOT EXISTS p_shopify (shop TEXT PRIMARY KEY, act_id TEXT, access_token TEXT, scopes TEXT, installed_at TEXT, uninstalled_at TEXT, last_sync_at TEXT)`);
db.exec(`INSERT INTO p_shopify (shop, act_id, access_token, scopes, installed_at) VALUES ('dartee.myshopify.com', 'brand_dartee', 'tok', 'read_products,read_orders', '2026-10-17'), ('lucky.myshopify.com', 'brand_lucky', 'tok2', 'read_products,write_products,write_discounts', '2026-10-17')`);
db.exec(`INSERT INTO p_br_doc (act_id, line_id, key, data_json) VALUES ('brand_lucky', '', 'asana', '{"project_gid":"P1","workspace":"W1"}')`);

const J = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/* ---------------- Slack ---------------- */
const slackCalls = [];
const CH = {
  CINT: { id: 'CINT', name: 'lucky-internal', is_member: true },
  CCLIENT: { id: 'CCLIENT', name: 'lucky-golf', is_member: true },
  C0EXT0001: { id: 'C0EXT0001', name: 'partner-shared', is_ext_shared: true, is_member: true },
  CTEAM: { id: 'CTEAM', name: 'design-team', is_member: false },
};
const USERS = [{ id: 'U_NOMA', name: 'noma', real_name: 'Nomaqhawe Molife', profile: {} }, { id: 'U_GUEST', name: 'fela', real_name: 'Fela Client', is_restricted: true, profile: {} }, { id: 'U_COLE', name: 'cole', real_name: 'Cole Wetzler', profile: {} }];
const MSGS = { 'CINT:1700000000.000100': { ts: '1700000000.000100', text: 'Locus said this', bot_id: 'B_LOCUS' }, 'CINT:1700000000.000200': { ts: '1700000000.000200', text: 'Noma said this', user: 'U_NOMA' } };
async function slack(env, method, b) {
  slackCalls.push({ method, b });
  if (method === 'conversations.info') return CH[b.channel] ? { ok: true, channel: CH[b.channel] } : (String(b.channel).startsWith('D') ? { ok: true, channel: { id: b.channel, is_im: true, user: 'U_NOMA' } } : { ok: false, error: 'channel_not_found' });
  if (method === 'conversations.list') return { ok: true, channels: Object.values(CH) };
  if (method === 'users.list') return { ok: true, members: USERS };
  if (method === 'users.info') return { ok: true, user: USERS.find(u => u.id === b.user) };
  if (method === 'conversations.open') return { ok: true, channel: { id: 'D_' + b.users } };
  if (method === 'chat.postMessage') return { ok: true, channel: b.channel, ts: '1700000001.000001' };
  if (method === 'chat.getPermalink') return { ok: true, permalink: `https://x.slack.com/archives/${b.channel}/p${b.message_ts.replace('.', '')}` };
  if (method === 'conversations.history') { const m = MSGS[`${b.channel}:${b.latest}`]; return { ok: true, messages: m ? [m] : [] }; }
  if (method === 'auth.test') return { ok: true, bot_id: 'B_LOCUS', user_id: 'U_LOCUSBOT' };
  return { ok: true, scheduled_message_id: 'Q1', channel: b.channel || 'C_NEW' };
}

/* ---------------- Google Ads ---------------- */
const gCalls = [];
let G_FAIL = false;
const GROW = {
  campaign: { campaign: { id: '111', name: 'Lucky | Search Brand', status: 'ENABLED', resourceName: 'customers/6859198499/campaigns/111', biddingStrategyType: 'MAXIMIZE_CONVERSION_VALUE', maximizeConversionValue: { targetRoas: 3 }, campaignBudget: 'customers/6859198499/campaignBudgets/9' }, campaignBudget: { amountMicros: '100000000' } },
  adGroup: { adGroup: { id: '222', name: 'Wedges', status: 'ENABLED', resourceName: 'customers/6859198499/adGroups/222' }, campaign: { name: 'Lucky | Search Brand' } },
};
async function gmock(url, init = {}) {
  const s = String(url);
  if (s.startsWith('https://oauth2.googleapis.com/token')) return J({ access_token: 'gtok', expires_in: 3600 });
  const body = init.body ? JSON.parse(init.body) : {};
  gCalls.push({ url: s, body });
  if (s.endsWith('googleAds:search')) {
    if (G_FAIL) return J({ error: { message: 'Google is down for the test.' } }, 500);
    const q = body.query;
    if (/FROM campaign_criterion/.test(q)) return J({ results: [] });
    if (/FROM campaign\b/.test(q)) return J({ results: [GROW.campaign] });
    if (/FROM ad_group\b/.test(q)) return J({ results: [GROW.adGroup] });
    return J({ results: [] });
  }
  if (/:mutate$/.test(s)) {
    if (body.operations?.some(o => o.create?.keyword?.text === 'refuse me')) return J({ error: { message: 'Request contains an invalid argument.', details: [{ errors: [{ message: 'Keyword text is invalid', errorCode: { criterionError: 'INVALID_KEYWORD_TEXT' } }] }] } }, 400);
    return J({ results: (body.operations || []).map((o, i) => ({ resourceName: o.create ? `customers/6859198499/adGroupCriteria/222~${900 + i}` : (o.update?.resourceName || o.remove) })) });
  }
  return new Response('not mocked ' + s, { status: 404 });
}

/* ---------------- Meta + Shopify + Klaviyo through xfetch ---------------- */
const metaPosts = [];
const MOBJ = { 2300011: { id: '2300011', name: '412 | UGC', status: 'ACTIVE', effective_status: 'ACTIVE', campaign_id: '2300002', daily_budget: '20000', bid_strategy: 'LOWEST_COST_WITHOUT_CAP', account_id: '111', targeting: { age_min: 30, age_max: 65, geo_locations: { countries: ['US'] } } },
  2300002: { id: '2300002', name: 'Lucky | Tests ABO', status: 'ACTIVE', effective_status: 'ACTIVE', objective: 'OUTCOME_SALES', account_id: '111' } };
const shopCalls = [];
async function xfetch(url, init = {}) {
  const s = String(url);
  if (s.startsWith('https://slack.com/api/auth.test')) return J({ ok: true, user: 'locus', bot_id: 'B1' }, 200, { 'x-oauth-scopes': 'chat:write,reactions:write,channels:history' });
  if (s.startsWith('https://graph.facebook.com/')) {
    const u = new URL(s), p = u.pathname.replace('/v23.0/', '');
    if ((init.method || 'GET') === 'POST') {
      const b = Object.fromEntries(new URLSearchParams(init.body)); delete b.access_token; metaPosts.push({ path: p, body: b });
      if (b.execution_options) return J({ success: true });
      if (MOBJ[p]) { for (const [k, v] of Object.entries(b)) MOBJ[p][k] = /^[{[]/.test(v) ? JSON.parse(v) : v; }
      return J({ success: true });
    }
    if (p === 'me/permissions') return J({ data: [{ permission: 'ads_management', status: 'granted' }] });
    if (/^act_\d+$/.test(p)) return J({ id: p, name: p === LUCKY ? 'Lucky Golf' : 'Dartee Golf', user_tasks: p === LUCKY ? ['MANAGE'] : ['ANALYZE'] });
    const o = MOBJ[p]; if (!o) return J({ error: { message: 'nope' } }, 400);
    const f = (u.searchParams.get('fields') || '').split(',').map(x => x.replace(/\{.*$/, ''));
    return J(Object.fromEntries(Object.entries(o).filter(([k]) => f.includes(k) || k === 'id')));
  }
  if (s.includes('.myshopify.com/admin/api/')) {
    const b = JSON.parse(init.body); shopCalls.push(b);
    if (/products\(first/.test(b.query)) return J({ data: { products: { nodes: [{ id: 'gid://shopify/Product/1', title: 'Carver Wedge', handle: 'carver-wedge', status: 'ACTIVE', tags: ['wedge'], variants: { nodes: [{ id: 'gid://shopify/ProductVariant/11', title: '56', price: '149.00', compareAtPrice: null }] } }] } } });
    if (/productUpdate/.test(b.query)) return J({ data: { productUpdate: { product: { id: 'x' }, userErrors: [] } } });
    if (/productVariantsBulkUpdate/.test(b.query)) return J({ data: { productVariantsBulkUpdate: { productVariants: [], userErrors: [] } } });
    if (/codeDiscountNodeByCode/.test(b.query)) return J({ data: { codeDiscountNodeByCode: null } });
    if (/discountCodeBasicCreate/.test(b.query)) return J({ data: { discountCodeBasicCreate: { codeDiscountNode: { id: 'gid://shopify/DiscountCodeNode/5' }, userErrors: [] } } });
    if (/discountCode(De)?[Aa]ctivate/.test(b.query)) return J({ data: { discountCodeDeactivate: { codeDiscountNode: { id: 'x' }, userErrors: [] }, discountCodeActivate: { codeDiscountNode: { id: 'x' }, userErrors: [] } } });
  }
  return new Response('not mocked ' + s, { status: 404 });
}

/* ---------------- Asana + Google token ---------------- */
const asanaCalls = [];
const asanaMock = async (url, init = {}) => {
  const s = String(url);
  if (s.startsWith('https://oauth2.googleapis.com/token')) return J({ access_token: 'gtok', expires_in: 3600 });
  const u = new URL(s), p = u.pathname.replace('/api/1.0', '');
  const body = init.body ? JSON.parse(init.body).data : null;
  asanaCalls.push({ method: init.method || 'GET', path: p, body });
  const json = data => J({ data });
  if (p === '/users') return json([{ gid: 'U_NOMA', name: 'Noma' }]);
  if (p === '/projects/P1/sections') return json([{ gid: 'S_BRIEF', name: 'Creative Briefs' }, { gid: 'S_LIVE', name: 'Live' }]);
  if (/^\/tasks\/\d+$/.test(p) && (init.method || 'GET') === 'GET') return json({ gid: p.split('/')[2], name: '398 - Fix the PDP', notes: 'old notes', completed: false, due_on: '2026-10-20', permalink_url: 'https://app.asana.com/0/P1/' + p.split('/')[2], assignee: null, memberships: [{ project: { gid: 'P1' }, section: { gid: 'S_BRIEF', name: 'Creative Briefs' } }], workspace: { gid: 'W1' } });
  return json({});
};

const asanaBrand = await import('./src/asana-brand.js'); asanaBrand.useFetch(asanaMock);
const google = await import('./src/google.js'); google.useFetch(gmock);
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { DB, META_TOKEN: 'mt', ASANA_TOKEN: 'at', SLACK_BOT_TOKEN: 'xoxb', GOOGLE_ADS_MCC: '5566468199', GOOGLE_SA_KEY: JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }) };
const d = {
  getSetting: async (env, k) => (await env.DB.prepare('SELECT value FROM settings WHERE key = ?1').bind(k).first())?.value ?? null,
  putSetting: async (env, k, v) => env.DB.prepare('INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, typeof v === 'string' ? v : JSON.stringify(v)).run(),
  listAccounts: async env => (await env.DB.prepare('SELECT * FROM brand_accounts').all()).results,
  xfetch, slack,
};
const aw = await import('./src/allwrite.js');
const mw = await import('./src/metawrite.js');
const all = [...aw.extraActions(d), ...mw.writeActions(d)];
const A = Object.fromEntries(all.map(a => [a.name, a]));
const T = Object.fromEntries(aw.extraTools(d).map(t => [t.def.name, t]));
const COLE = { who: 'cole@go-mobius-digital.com', whoId: 'U_COLE' };
const NOMA = { who: 'noma', whoId: 'U_NOMA', channel: 'CINT', ev: { user: 'U_NOMA', ts: '1700000000.000200', channel: 'CINT' } };
const ext = () => db.prepare(`SELECT * FROM p_ext_write ORDER BY at`).all();
const lastLog = () => db.prepare(`SELECT * FROM activities WHERE manual = 1 ORDER BY event_time DESC, rowid DESC LIMIT 1`).get();
const run = async (name, input, ctx = COLE) => { const p = await A[name].propose(env, input, null, ctx); if (p.error) return p; return { p, r: await A[name].apply(env, p.patch, null, ctx) }; };

const checks = [];
async function check(name, fn) { try { await fn(); checks.push({ name, pass: true }); console.log('PASS ', name); } catch (e) { checks.push({ name, pass: false, error: e.message }); console.log('FAIL ', name, '\n      ' + e.message); } }

await check('registered: the new actions and tools exist, slack_post_client is card-only, strategist wires them, no em dashes', async () => {
  for (const n of ['slack_post', 'slack_post_client', 'slack_schedule', 'slack_react', 'slack_pin', 'slack_edit', 'slack_delete', 'slack_invite', 'slack_channel', 'google_status', 'google_budget', 'google_target', 'google_rename', 'google_keywords', 'google_keyword_bid', 'google_negative', 'google_ad_text',
    'tiktok_status', 'tiktok_budget', 'shopify_product', 'shopify_discount', 'undo_change', 'meta_bid', 'meta_targeting', 'meta_schedule', 'meta_create_campaign', 'meta_create_adset', 'meta_ad_copy', 'asana_update', 'drive_folder', 'drive_move', 'drive_rename']) assert.ok(A[n], n);
  for (const n of ['google_read', 'tiktok_read', 'write_access']) assert.ok(T[n], n);
  /* 2026-11-25, always a tap: there is no card-only list because nothing is direct. */
  assert.equal(aw.CARD_ONLY, undefined); assert.ok(aw.TAP_TOOLS.make_image && aw.TAP_TOOLS.frame_share && aw.TAP_TOOLS.post_file);
  const strat = fs.readFileSync(path.join(here, 'src', 'strategist.js'), 'utf8');
  assert.match(strat, /tapTools: TAP_TOOLS/); assert.ok(!/directActions|cardOnly|asked_directly/.test(strat), 'no direct apply left in strategist.js'); assert.match(strat, /\.\.\.extraActions\(d\)/); assert.match(strat, /\.\.\.extraTools\(d\)/);
  for (const f of ['extwrite.js', 'slackwrite.js', 'googlewrite.js', 'tiktokwrite.js', 'shopifywrite.js', 'allwrite.js']) assert.ok(!fs.readFileSync(path.join(here, 'src', f), 'utf8').includes('—'), 'em dash in ' + f);
  const make = fs.readFileSync(path.join(here, 'src', 'stratmake.js'), 'utf8');
  assert.ok(!/frameApi\(env, 'DELETE'/.test(make), 'Frame never deletes');
});

await check('slack: a teammate\'s ask posts in an internal channel at once, logged, undo deletes it', async () => {
  const { p, r } = await run('slack_post', { to: '#lucky-internal', text: 'Heads up — Carver is low.', brand: 'Lucky Golf' }, NOMA);
  assert.ok(r.ok, JSON.stringify(r)); assert.match(p.summary, /#lucky-internal/);
  const post = slackCalls.find(c => c.method === 'chat.postMessage'); assert.equal(post.b.channel, 'CINT'); assert.ok(!post.b.text.includes('—'), 'dash replaced');
  const row = ext().at(-1); assert.equal(row.platform, 'slack'); assert.equal(row.by, 'noma');
  assert.equal(lastLog().event_type, 'slack_write');
  const u = await run('undo_change', { write: row.id }, NOMA); assert.ok(u.r.ok, JSON.stringify(u));
  assert.ok(slackCalls.some(c => c.method === 'chat.delete' && c.b.ts === '1700000001.000001'));
});

await check('slack: the client channel and a Slack Connect channel are refused for slack_post; slack_post_client needs Cole', async () => {
  const a = await A.slack_post.propose(env, { to: '#lucky-golf', text: 'hi' }, null, NOMA); assert.match(a.error, /client channel/);
  const b = await A.slack_post.propose(env, { to: 'C0EXT0001', text: 'hi' }, null, NOMA); assert.match(b.error, /outside Mobius/);
  const p = await A.slack_post_client.propose(env, { to: '#lucky-golf', text: 'Your weekly report is ready.' }, null, NOMA); assert.ok(!p.error, p.error);
  const nope = await A.slack_post_client.apply(env, p.patch, null, NOMA); assert.match(nope.error, /Cole/);
  const yes = await A.slack_post_client.apply(env, p.patch, null, COLE); assert.ok(yes.ok); assert.match(yes.note, /cannot be undone/);
  const g = await A.slack_post.propose(env, { to: '@fela', text: 'hi' }, null, NOMA); assert.match(g.error, /outside Mobius|client/);
});

await check('slack: DM a teammate by first name, react, pin, edit only its own messages, invite refuses guests', async () => {
  const dm = await run('slack_post', { to: 'Noma', text: 'Your brief is due Friday.' }, COLE); assert.ok(dm.r.ok); assert.match(dm.p.summary, /DM to Nomaqhawe/);
  const re = await run('slack_react', { message: 'this', emoji: ':white_check_mark:' }, NOMA); assert.ok(re.r.ok); assert.ok(slackCalls.some(c => c.method === 'reactions.add' && c.b.name === 'white_check_mark'));
  const pin = await run('slack_pin', { message: 'https://x.slack.com/archives/CINT/p1700000000000200' }, NOMA); assert.ok(pin.r.ok);
  const own = await A.slack_edit.propose(env, { message: 'https://x.slack.com/archives/CINT/p1700000000000200', text: 'new' }, null, NOMA); assert.match(own.error, /not one of Locus/);
  const ed = await run('slack_edit', { message: 'https://x.slack.com/archives/CINT/p1700000000000100', text: 'fixed words' }, NOMA); assert.ok(ed.r.ok);
  const undo = await run('undo_change', { write: ext().at(-1).id }, NOMA); assert.ok(undo.r.ok);
  assert.ok(slackCalls.filter(c => c.method === 'chat.update').at(-1).b.text === 'Locus said this');
  const inv = await A.slack_invite.propose(env, { channel: '#lucky-internal', who: ['fela'] }, null, NOMA); assert.match(inv.error, /guest/);
});

await check('google: pause a campaign (validateOnly first), negative + keywords with undo, a refusal shows on the card', async () => {
  const before = gCalls.length;
  const s = await run('google_status', { brand: 'Lucky Golf', level: 'campaign', target: 'Search Brand', status: 'pause', reason: 'test' });
  assert.ok(s.r.ok, JSON.stringify(s)); const muts = gCalls.slice(before).filter(c => /campaigns:mutate$/.test(c.url));
  assert.equal(muts[0].body.validateOnly, true); assert.ok(!muts[1].body.validateOnly); assert.equal(muts[1].body.operations[0].update.status, 'PAUSED');
  const u = await run('undo_change', { write: ext().at(-1).id }); assert.ok(u.r.ok);
  assert.equal(gCalls.at(-1).body.operations[0].update.status, 'ENABLED');
  const k = await run('google_keywords', { brand: 'Lucky Golf', ad_group: 'Wedges', keywords: ['tour wedge', 'spin wedge'], match: 'exact', reason: 'test' });
  assert.ok(k.r.ok); const kr = ext().at(-1); assert.equal(JSON.parse(kr.undo).ops.length, 2);
  await run('undo_change', { write: kr.id }); assert.ok(gCalls.at(-1).body.operations.every(o => o.remove));
  const bad = await A.google_keywords.propose(env, { brand: 'Lucky Golf', ad_group: 'Wedges', keywords: ['refuse me'], reason: 'x' }, null, COLE); assert.match(bad.error, /would refuse.*Keyword text is invalid/);
  const n = await run('google_negative', { brand: 'Lucky Golf', level: 'campaign', target: '111', text: 'free golf', match: 'phrase', reason: 'test' }); assert.ok(n.r.ok); assert.match(n.p.summary, /"free golf"/);
  const t = await run('google_target', { brand: 'Lucky Golf', target: '111', roas: 4, reason: 'test' }); assert.ok(t.r.ok); assert.match(t.p.summary, /300% → 400%/);
  const tro = await A.google_target.propose(env, { brand: 'Dartee Golf', target: '111', roas: 4, reason: 'x' }, null, COLE); assert.match(tro.error, /no Google Ads account/);
});

await check('google from a Locus table: a Change Log row with client_why and an undo the Change Log can run (2026-12-02)', async () => {
  const gw = await import('./src/googlewrite.js');
  const LB = (await d.listAccounts(env)).find(a => a.name === 'Lucky Golf').act_id;
  const n0 = ext().length;
  const dry = await gw.googleLocusWrite(env, LB, { kind: 'pause', object: '111', dry: true }, { who: 'cole@go-mobius-digital.com' });
  assert.ok(dry.ok && dry.dry); assert.equal(ext().length, n0, 'a dry run logs nothing');
  const r = await gw.googleLocusWrite(env, LB, { kind: 'pause', object: '111', expect: { status: 'ENABLED' }, client_why: 'Turned off the Google campaign "Lucky | Search Brand".' }, { who: 'cole@go-mobius-digital.com' });
  assert.ok(r.ok, JSON.stringify(r)); assert.match(r.write, /^xw_/); assert.match(r.note, /Change Log/);
  const w = ext().at(-1);
  assert.equal(w.id, r.write); assert.equal(w.platform, 'google'); assert.equal(w.object, '111'); assert.equal(w.action, 'google_status'); assert.equal(w.brand, LB);
  assert.deepEqual(JSON.parse(w.before), { status: 'ENABLED' }); assert.deepEqual(JSON.parse(w.after), { status: 'PAUSED' });
  const log = lastLog();
  assert.equal(log.event_type, 'google_write'); assert.equal(log.object_type, 'GOOGLE_CAMPAIGN'); assert.equal(log.object_id, '111'); assert.equal(log.object_name, 'Lucky | Search Brand');
  assert.equal(log.category, 'campaign_paused'); assert.equal(log.act_id, LUCKY, 'filed under the brand\'s Meta account, as Ads > Updates reads it');
  assert.equal(log.actor, 'cole@go-mobius-digital.com in Locus'); assert.match(log.note, new RegExp('Write ' + r.write));
  assert.equal(log.client_why, 'Turned off the Google campaign "Lucky | Search Brand".'); assert.match(log.summary, /enabled → paused/);
  /* undo from the Change Log: the live campaign is what we wrote, so the old status goes back and the row reads undone */
  GROW.campaign.campaign.status = 'PAUSED';
  const u = await gw.googleLocusUndo(env, d, { act: LB, write: r.write }, { who: 'cole@go-mobius-digital.com' });
  assert.ok(u.ok, JSON.stringify(u)); assert.equal(u.platform, 'google');
  assert.equal(gCalls.at(-1).body.operations[0].update.status, 'ENABLED');
  assert.ok(ext().find(x => x.id === r.write).undone, 'p_ext_write marks it undone');
  assert.match(lastLog().note, new RegExp('Undo of ' + r.write)); assert.match(lastLog().summary, /^Undone: /);
  const again = await gw.googleLocusUndo(env, d, { act: LB, write: r.write }, {}); assert.match(again.error, /already undone/);
  GROW.campaign.campaign.status = 'ENABLED';
  /* a budget with cents, no client line: still logged for the team, client_why empty */
  const b = await gw.googleLocusWrite(env, LB, { kind: 'budget', object: '111', amount: 171.5 }, { who: 'noma@go-mobius-digital.com' });
  assert.ok(b.ok, JSON.stringify(b)); assert.match(b.summary, /\$100 → \$171\.50/);
  assert.equal(lastLog().category, 'budget'); assert.equal(lastLog().client_why, null);
  assert.deepEqual(JSON.parse(ext().at(-1).undo), { budget: { campaign: '111', amount: 100 } });
  /* someone moved it again in Google Ads (now $150): nothing is written until Undo anyway */
  GROW.campaign.campaignBudget.amountMicros = '150000000';
  const nMut = gCalls.filter(c => /:mutate$/.test(c.url)).length;
  const ch = await gw.googleLocusUndo(env, d, { act: LB, write: b.write }, { who: 'noma@go-mobius-digital.com' });
  assert.equal(ch.need, 'changed'); assert.match(ch.error, /changed this again/);
  assert.equal(gCalls.filter(c => /:mutate$/.test(c.url)).length, nMut, 'nothing sent to Google');
  const other = await gw.googleLocusUndo(env, d, { act: 'brand_dartee', write: b.write }, {}); assert.match(other.error, /another brand/);
  const f = await gw.googleLocusUndo(env, d, { act: LB, write: b.write, force: true }, { who: 'noma@go-mobius-digital.com' });
  assert.ok(f.ok, JSON.stringify(f)); assert.equal(gCalls.at(-1).body.operations[0].update.amountMicros, '100000000');
  GROW.campaign.campaignBudget.amountMicros = '100000000';
  /* the route: /api/google/write goes through googleLocusWrite and an xw_ id on /api/meta/undo through googleLocusUndo */
  const wk = fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8');
  assert.match(wk, /: await googleLocusWrite\(env, act, body, \{ who: who \|\| undefined \}\)\);/);
  assert.match(wk, /path === '\/api\/meta\/undo' && \/\^xw_\/\.test\(String\(body\.write \|\| ''\)\)\) return json\(await googleLocusUndo\(/);
  for (const f2 of ['googlewrite.js', 'extwrite.js']) assert.ok(!/[\u2014\u2013]/.test(fs.readFileSync(path.join(here, 'src', f2), 'utf8')), 'no dashes in ' + f2);
});

await check('review of PR 473: client lines, undone Google rows, what undo refuses, and a failed live read', async () => {
  const gw = await import('./src/googlewrite.js');
  const st = (await import('./src/standing.js'))._test;
  const LB = (await d.listAccounts(env)).find(a => a.name === 'Lucky Golf').act_id;
  const COLEW = { who: 'cole@go-mobius-digital.com' };
  /* 1. a Google turn on reads "paused \u2192 enabled": the category decides, not the words */
  assert.equal(st.changeLine({ summary: 'Turn on Google campaign "Brand": paused \u2192 enabled', category: 'campaign_relaunched', object_type: 'GOOGLE_CAMPAIGN', object_name: 'Brand' }), 'Turned on the Brand campaign');
  assert.equal(st.changeLine({ summary: 'Pause Google campaign "Brand": enabled \u2192 paused', category: 'campaign_paused', object_type: 'GOOGLE_CAMPAIGN', object_name: 'Brand' }), 'Turned off the Brand campaign');
  assert.equal(st.changeLine({ summary: 'Paused ad', category: 'ad_paused', object_type: 'AD', object_name: 'A1' }), 'Turned off the A1 ad', 'Meta rows read as before');
  /* 2. the client update leaves out an undone Google write (p_ext_write.undone by the xw_ id in the note) */
  GROW.campaign.campaign.status = 'ENABLED';
  const off = await gw.googleLocusWrite(env, LB, { kind: 'pause', object: '111', client_why: 'Turned off the Google campaign "Lucky | Search Brand".' }, COLEW);
  assert.ok(off.ok, JSON.stringify(off));
  GROW.campaign.campaign.status = 'PAUSED';
  const on = await gw.googleLocusWrite(env, LB, { kind: 'resume', object: '111', client_why: 'Turned on the Google campaign "Lucky | Search Brand".' }, COLEW);
  assert.ok(on.ok, JSON.stringify(on));
  GROW.campaign.campaign.status = 'ENABLED';
  const und = await gw.googleLocusUndo(env, d, { act: LB, write: on.write }, COLEW);
  assert.ok(und.ok, JSON.stringify(und));
  GROW.campaign.campaign.status = 'PAUSED';
  const did = await st.didRows(env, d, LB);
  const lines = did.items.map(i => i.line);
  assert.ok(lines.includes('Turned off the Lucky | Search Brand campaign'), JSON.stringify(lines));
  assert.ok(!lines.includes('Turned on the Lucky | Search Brand campaign'), 'the undone turn on is left out');
  const wk = fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8');
  assert.match(wk, /xw = p !== 'meta' \? \(xid \? X\.get\(xid\) : X\.get\(/, 'ad-updates matches a Google row by its xw_ id');
  assert.match(wk, /const k = xid \|\| /);
  /* 3. only a campaign budget or on/off undoes from here: a Strategist negative or a keyword status is refused */
  const neg = ext().find(x => x.action === 'google_negative' && !x.undone);
  assert.ok(neg, 'a negative from the earlier check');
  assert.match((await gw.googleLocusUndo(env, d, { act: neg.brand, write: neg.id }, COLEW)).error, /Only a Google campaign budget or on\/off/);
  const st2 = ext().find(x => x.action === 'google_status' && !/^\d+$/.test(x.object || ''));
  assert.ok(st2, 'a Strategist status on a resource name');
  assert.match((await gw.googleLocusUndo(env, d, { act: st2.brand, write: st2.id }, COLEW)).error, /Only a Google campaign/);
  assert.equal(gw.undoableGoogle({ platform: 'google', action: 'google_budget', object: '111' }), true);
  assert.equal(gw.undoableGoogle({ platform: 'google', action: 'url_suffix', object: '6859198499' }), false);
  /* 4. the live read fails: nothing is undone without force */
  GROW.campaign.campaign.status = 'ENABLED';
  const again = await gw.googleLocusWrite(env, LB, { kind: 'pause', object: '111' }, COLEW);
  assert.ok(again.ok);
  const nMut = gCalls.filter(c => /:mutate$/.test(c.url)).length;
  G_FAIL = true;
  const fail = await gw.googleLocusUndo(env, d, { act: LB, write: again.write }, COLEW);
  G_FAIL = false;
  assert.equal(fail.error, 'Could not read the campaign from Google; try again.');
  assert.equal(gCalls.filter(c => /:mutate$/.test(c.url)).length, nMut, 'nothing sent');
  assert.equal(ext().find(x => x.id === again.write).undone, null, 'still undoable');
});

await check('meta: bid, targeting (validate_only first) and new ad copy refusals; writes go to p_meta_write with meta_undo', async () => {
  const b = await run('meta_bid', { brand: 'Lucky Golf', target: '2300011', level: 'adset', strategy: 'cost_cap', amount: 45, reason: 'test' });
  assert.ok(b.r.ok, JSON.stringify(b)); assert.ok(metaPosts.some(x => x.path === '2300011' && x.body.execution_options));
  assert.equal(MOBJ[2300011].bid_strategy, 'COST_CAP'); assert.equal(MOBJ[2300011].bid_amount, '4500');
  const tg = await run('meta_targeting', { brand: 'Lucky Golf', target: '2300011', age_min: 35, countries: ['us', 'ca'], reason: 'test' });
  assert.ok(tg.r.ok, JSON.stringify(tg)); assert.deepEqual(MOBJ[2300011].targeting.geo_locations.countries, ['US', 'CA']);
  const u = await run('undo_change', { brand: 'Lucky Golf', write: 'last' }); assert.ok(u.r.ok, JSON.stringify(u)); assert.equal(MOBJ[2300011].targeting.age_min, 30);
  const ro = await A.meta_bid.propose(env, { brand: 'Dartee Golf', target: '2300011', strategy: 'cost_cap', amount: 1, reason: 'x' }, null, COLE); assert.ok(ro.error);
});

await check('shopify: a read-only store is refused with the fix; a product price change and a new code record undo', async () => {
  const ro = await A.shopify_product.propose(env, { brand: 'Dartee Golf', product: 'belt', price: 10, reason: 'x' }, null, COLE); assert.match(ro.error, /write_products/);
  const p = await run('shopify_product', { brand: 'Lucky Golf', product: 'Carver Wedge', price: 139, tags_add: ['bfcm'], reason: 'test' });
  assert.ok(p.r.ok, JSON.stringify(p)); assert.match(p.p.summary, /\$149.00 → \$139/);
  const und = JSON.parse(ext().at(-1).undo); assert.equal(und.vars[0].price, '149.00');
  const c = await run('shopify_discount', { brand: 'Lucky Golf', code: 'early20', percent: 20, ends: '2026-11-30', reason: 'test' }); assert.ok(c.r.ok); assert.match(c.p.summary, /EARLY20, 20% off/);
  const big = await A.shopify_discount.propose(env, { brand: 'Lucky Golf', code: 'ALLFREE', percent: 95, reason: 'x' }, null, COLE); assert.match(big.error, /90%/);
});

await check('tiktok: not connected says exactly what Cole sets', async () => {
  const t = await A.tiktok_status.propose(env, { brand: 'Lucky Golf', level: 'campaign', target: 'x', status: 'off', reason: 'x' }, null, COLE); assert.match(t.error, /TIKTOK_APP_ID/);
});

await check('asana_update and drive_rename record before-states that undo_change puts back', async () => {
  const a = await run('asana_update', { task: '1200000000000398', due: '2026-10-25', section: 'Live', notes_append: 'Shipped.' });
  assert.ok(a.r.ok, JSON.stringify(a)); assert.match(a.p.summary, /due 2026-10-20 → 2026-10-25/);
  const u = await run('undo_change', { write: ext().at(-1).id }); assert.ok(u.r.ok);
  const put = asanaCalls.filter(c => c.method === 'PUT').at(-1); assert.equal(put.body.due_on, '2026-10-20'); assert.equal(put.body.notes, 'old notes');
  assert.ok(asanaCalls.some(c => c.path === '/sections/S_BRIEF/addTask'));
});

await check('write_access reports Slack scopes from auth.test and the missing ones', async () => {
  const r = JSON.parse((await T.write_access.run(env, { only: 'slack' }, {})).text);
  assert.ok(r.slack.have.includes('chat:write')); assert.ok(r.slack.missing.some(m => m.scope === 'pins:write'));
});

const failed = checks.filter(c => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
