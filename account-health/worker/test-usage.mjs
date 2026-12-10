/* Offline checks for Back office step 5 (usage.js): page use is counted per day, person and page with the brand taken
 * out; the Claude meter reads usage from a JSON answer and from a stream, prices it, names the feature from the stack,
 * never touches the call, and the Back office read adds it all up. node test-usage.mjs (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { pageKey, roleOf, recordSeen, costOf, featureFrom, usageFromSse, meteredFetch, meterAiEnv, flushAiMeter, usageView, pruneUsage, addSpend, _resetUsage, centralDay } from './src/usage.js';
import { handleBackoffice, _resetBackoffice } from './src/backoffice.js';

let db;
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = (sql, a) => { const o = {}; for (const m of sql.matchAll(/\?(\d+)/g)) { const v = a[+m[1] - 1]; o['p' + m[1]] = v === undefined ? null : typeof v === 'boolean' ? +v : v; } return o; };
const prep = sql => {
  let args = [];
  const st = () => db.prepare(bindSql(sql));
  const o = { bind(...a) { args = a; return o; }, async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; },
    async run() { if (!/\?\d/.test(sql)) { db.exec(sql); return { meta: {} }; } st().run(vals(sql, args)); return { meta: {} }; } };
  return o;
};
const fresh = () => { db = new DatabaseSync(':memory:'); _resetUsage(); _resetBackoffice(); db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)'); return { DB: { prepare: prep, batch: async l => { for (const s of l) await s.run(); return []; } }, OWNER_EMAIL: 'cole@go-mobius-digital.com' }; };

let pass = 0;
const t = async (name, fn) => { await fn(); pass++; console.log('ok', name); };

await t('a page key drops the hash, query and brand', () => {
  assert.equal(pageKey('#/brand/grunk-dolfer/ads/meta?x=1'), 'ads/meta');
  assert.equal(pageKey('#/'), 'home');
  assert.equal(pageKey('#/agency/backoffice'), 'agency/backoffice');
  assert.equal(pageKey('#/brand/x/<script>'), 'script');
  assert.equal(roleOf('Cole@go-mobius-digital.com', 'cole@go-mobius-digital.com'), 'owner');
  assert.equal(roleOf('sam@go-mobius-digital.com', 'cole@x'), 'team');
  assert.equal(roleOf('nick@grunk.com', 'cole@x'), 'client');
});

await t('opens count up per day, person and page', async () => {
  const env = fresh();
  for (let i = 0; i < 3; i++) await recordSeen(env, { email: 'Nick@grunk.com', page: '#/brand/grunk/home', owner: env.OWNER_EMAIL });
  await recordSeen(env, { email: 'sam@go-mobius-digital.com', page: '#/brand/lucky/home', owner: env.OWNER_EMAIL });
  await recordSeen(env, { email: 'sam@go-mobius-digital.com', page: '#/brand/lucky/ads/meta', owner: env.OWNER_EMAIL });
  const v = await usageView(env);
  const home = v.pages.find(p => p.page === 'home');
  assert.equal(home.opens, 4); assert.equal(home.people, 2); assert.equal(home.client_opens, 3);
  const nick = v.people.find(p => p.email === 'nick@grunk.com');
  assert.equal(nick.role, 'client'); assert.equal(nick.opens, 3); assert.equal(nick.top_page, 'home');
  assert.equal(await recordSeen(env, { email: null, page: 'x' }), false);
});

await t('prices follow the model, cache reads and writes included', () => {
  assert.equal(costOf('claude-opus-5-5', { input_tokens: 1e6, output_tokens: 1e6 }), 24);
  assert.equal(costOf('claude-haiku-4-5-20251001', { input_tokens: 1e6 }), 1);
  assert.equal(+costOf('claude-sonnet-5-5', { cache_read_input_tokens: 1e6, cache_creation_input_tokens: 1e6 }).toFixed(4), 2.6);
  assert.equal(costOf('claude-new-thing', { input_tokens: 1e6 }), 4, 'unknown = priced as Opus 5.5');
});

await t('the feature is the first caller that is not a shared helper', () => {
  const st = 'Error\n    at fetchMetered (worker.js:1:1)\n    at xfetch (worker.js:2:2)\n    at claude (worker.js:3:3)\n    at async tagOne (worker.js:4:4)\n    at async creativeTick (worker.js:5:5)';
  assert.equal(featureFrom(st), 'Creative tagging');
  assert.equal(featureFrom('Error\n    at async haiku (a.js:1:1)\n    at async handleActionButton (a.js:2:2)'), 'handleActionButton');
  assert.equal(featureFrom('Error\n    at fetchMetered (x)\n    at async Object.answerWeb (engine.js:1:1)'), 'Strategist');
  assert.equal(featureFrom(''), 'Other');
});

await t('a stream answer: usage from message_start and message_delta', () => {
  const sse = 'event: message_start\ndata: {"type":"message_start","message":{"model":"claude-opus-5-5","usage":{"input_tokens":100,"cache_read_input_tokens":2000,"output_tokens":1}}}\n\n'
    + 'data: {"type":"content_block_delta"}\n\ndata: {"type":"message_delta","usage":{"output_tokens":350}}\n\n';
  const r = usageFromSse(sse);
  assert.equal(r.model, 'claude-opus-5-5'); assert.equal(r.usage.input_tokens, 100); assert.equal(r.usage.output_tokens, 350); assert.equal(r.usage.cache_read_input_tokens, 2000);
});

await t('the meter records a JSON answer and a stream, and leaves other calls and the answers alone', async () => {
  const env = fresh(); const waits = [];
  meterAiEnv(env, { waitUntil: p => waits.push(p) });
  const base = async (input, init) => {
    const url = String(input);
    if (url.includes('example.com')) return new Response('plain');
    const body = JSON.parse(init.body);
    if (body.stream) return new Response('data: {"type":"message_start","message":{"model":"claude-sonnet-5-5","usage":{"input_tokens":1000,"output_tokens":1}}}\n\ndata: {"type":"message_delta","usage":{"output_tokens":2000}}\n\n', { headers: { 'content-type': 'text/event-stream' } });
    return new Response(JSON.stringify({ model: body.model, content: [{ type: 'text', text: 'hi' }], usage: { input_tokens: 500000, output_tokens: 100000 } }), { headers: { 'content-type': 'application/json' } });
  };
  const F = meteredFetch(base);
  async function tagOne() { return F('https://api.anthropic.com/v1/messages', { method: 'POST', body: JSON.stringify({ model: 'claude-haiku-4-5' }) }); }
  async function judge() { return F('https://api.anthropic.com/v1/messages', { method: 'POST', body: JSON.stringify({ model: 'claude-sonnet-5-5', stream: true }) }); }
  const a = await tagOne();
  assert.equal((await a.json()).content[0].text, 'hi', 'the caller still reads the body');
  const s = await judge();
  assert.match(await s.text(), /message_delta/, 'the caller still reads the stream');
  assert.equal(await (await F('https://example.com/x')).text(), 'plain');
  await flushAiMeter(); await Promise.allSettled(waits);
  assert.ok(waits.length >= 2, 'each write handed to waitUntil');
  const v = await usageView(env);
  const tag = v.spend.features.find(f => f.feature === 'Creative tagging');
  assert.equal(tag.calls, 1); assert.equal(+tag.usd.toFixed(2), 1);
  const lf = v.spend.features.find(f => f.feature === 'Leak finder');
  assert.equal(+lf.usd.toFixed(3), 0.022);
  assert.equal(v.spend.features[0].feature, 'Creative tagging', 'biggest first');
  assert.equal(+v.spend.today.toFixed(3), 1.022);
});

await t('a broken meter never breaks the call', async () => {
  meterAiEnv({ DB: { prepare() { throw new Error('db down'); } } });
  const F = meteredFetch(async () => new Response('not json', { headers: { 'content-type': 'application/json' } }));
  const r = await F('https://api.anthropic.com/v1/messages', { method: 'POST', body: '{}' });
  assert.equal(await r.text(), 'not json');
  const r2 = await meteredFetch(async () => new Response('{"usage":{}}', { status: 500 }))('https://api.anthropic.com/v1/messages', { method: 'POST', body: '{}' });
  assert.equal(r2.status, 500);
  meterAiEnv(null);
});

await t('old rows are pruned', async () => {
  const env = fresh();
  await addSpend(env, { feature: 'X', model: 'claude-opus-5-5', usage: { input_tokens: 10 } }, new Date('2026-01-01T18:00:00Z'));
  await recordSeen(env, { email: 'a@b.c', page: 'home' }, new Date('2026-01-01T18:00:00Z'));
  await addSpend(env, { feature: 'Y', model: 'claude-opus-5-5', usage: { input_tokens: 10 } });
  await pruneUsage(env);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM p_ai_spend').get().n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM p_page_use').get().n, 0);
  assert.match(centralDay(), /^\d{4}-\d\d-\d\d$/);
});

await t('the seen route needs a sign-in; the back office read carries usage', async () => {
  const env = fresh();
  const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
  const go = async (path, method, body, deps, owner = false) => { const r = new Request('https://ah.test' + path, { method, body: body ? JSON.stringify(body) : undefined }); const u = new URL(r.url); const res = await handleBackoffice(r, env, u, u.pathname, owner, json, deps); return { status: res.status, body: await res.json() }; };
  assert.equal((await go('/api/backoffice/seen', 'POST', { page: '#/' }, {})).status, 401);
  assert.equal((await go('/api/backoffice/seen', 'POST', { page: '#/brand/x/calendar' }, { who: 'jo@client.com' })).body.ok, true);
  const all = await go('/api/backoffice', 'GET', null, {}, true);
  assert.equal(all.status, 200); assert.equal(all.body.usage.pages[0].page, 'calendar'); assert.equal(all.body.usage.recorded, true);
});

console.log(`\n${pass} checks passed`);
