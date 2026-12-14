/**
 * The Strategist's hands (2026-10-09): it can CHANGE things in Meta Ads, Asana and Google Drive, the way
 * Viktor does, and every change is an Apply card first (ask/engine.js ACTIONS: propose describes, a person
 * taps Apply, apply writes). Cole: "If he suggests doing something we approve it or change it up."
 *
 *   meta_read (tool)          live campaigns / ad sets / ads with budgets, bid strategy, targeting, creative ids
 *   meta_pause / meta_resume  campaign, ad set or ad
 *   meta_budget               daily or lifetime budget; a change over 50% is refused unless big: true
 *   meta_min_spend            an ad set's daily minimum and daily cap (set or clear)
 *   meta_rename
 *   meta_duplicate_adset      a deep copy into the same campaign, PAUSED, with a new name
 *   meta_create_ad            image (fetched, uploaded to adimages) or an existing video id; PAUSED unless live
 *   meta_undo                 reverts one write within 24 hours (p_meta_write keeps the before-state)
 *   asana_task / asana_comment / asana_complete
 *   drive_list (tool) / drive_copy_to / drive_share
 *
 * Rules every Meta write keeps:
 *   - look the object up first (by name or id) and show the exact before and after on the card;
 *   - only the brand's own ad accounts (the object's account_id must be one of the brand's Meta connections);
 *   - the token must hold MANAGE or ADVERTISE on the account (`metaCan`, cached an hour), else the card is
 *     refused with the exact fix;
 *   - re-read the object at Apply and refuse when it changed since the card was made;
 *   - one row in p_meta_write (for undo) and one manual line in `activities` (the Change Log) naming who
 *     approved it;
 *   - turning something ON (2026-10-31, `pauseGuard`): a pause by someone else in the last 14 days is refused unless
 *     the input says why the pause no longer holds (`over_pause`), and an object a drop or sale locked (drops.js:
 *     the sale ended or it sold out) is refused outright until the drop is reopened.
 * All HTTP goes through d.xfetch (counted, see THE SUBREQUEST BUDGET in account-health/CLAUDE.md).
 */
import { resolveBrandId } from './brands.js';
import { asana, asanaAll, numOf, googleToken } from './asana-brand.js';
import { serveFile } from './prodwork.js';
import { recordWrite, registerUndo, doneNote } from './extwrite.js';
import { frameFileDownload } from './frame.js';
import { lockFor } from './drops.js';
import { urlTagsAction, metaTags } from './adtags.js';

const GRAPH = 'https://graph.facebook.com/v23.0';
const BUSINESS_ID = '695359915477596';
const OWNER = 'cole@go-mobius-digital.com';
const DRIVE_RO = 'https://www.googleapis.com/auth/drive.readonly';
const DRIVE_RW = 'https://www.googleapis.com/auth/drive';
const UNDO_HOURS = 24;
const BIG_STEP = 0.5;

const clip = (s, n) => String(s ?? '').slice(0, n);
const rid = p => p + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
const parse = (v, fb) => { if (v == null) return fb; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return fb; } };

/* ---------------- money ---------------- */
export function money(cents, cur = 'USD') {
  if (cents == null || cents === '' || +cents <= 0) return 'none';
  const v = +cents / 100;
  const s = v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return (cur === 'USD' ? '$' : `${cur} `) + s;
}
/* An image on our own profit worker (Studio ads, Strategist images) cannot be fetched over its workers.dev URL from this
   worker (same account: Cloudflare refuses it, which read as a 404 on the first live Launch to Meta, 2026-10-10). The
   PROFIT service binding reaches it; anything else goes out through xfetch as before. */
const PROFIT_HOST = 'mobius-profit.mobius-digital.workers.dev';
const AH_HOST = 'mobius-account-health.mobius-digital.workers.dev';
function fetchImage(env, d, url) {
  try {
    const u = new URL(url);
    if (env.PROFIT && u.host === PROFIT_HOST) return env.PROFIT.fetch(new Request(url));
    /* a Production file (prodwork.js) lives on THIS worker: the same refusal (the batch launch's dry run read it as a
       404 on 2026-10-14), so read it from R2 here with the same signature check and no network at all */
    const m = u.host === AH_HOST && /^\/api\/production\/f\/([a-f0-9]{16})$/.exec(u.pathname);
    if (m) return serveFile(new Request(url), env, u, m[1]);
  } catch {}
  return d.xfetch(url);
}
const pctText = (from, to) => { const p = Math.round((to - from) / from * 100); return `${p >= 0 ? '+' : ''}${p}%`; };

/* ---------------- Graph API ---------------- */
function graphError(j, status) {
  const e = j?.error || {};
  return Object.assign(new Error(`Meta said: ${e.error_user_msg || e.message || `HTTP ${status}`}`), { code: e.code, status });
}
async function gget(d, env, path, params = {}) {
  if (!env.META_TOKEN) throw new Error('META_TOKEN is not set on the worker.');
  const url = new URL(`${GRAPH}/${String(path).replace(/^\//, '')}`);
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  url.searchParams.set('access_token', env.META_TOKEN);
  const res = await d.xfetch(url.toString());
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw graphError(j, res.status);
  return j;
}
async function gall(d, env, path, params = {}, maxPages = 3) {
  const out = [];
  let page = await gget(d, env, path, params);
  for (let n = 0; page; n++) {
    out.push(...(page.data || []));
    const next = page.paging?.next;
    if (!next || n + 1 >= maxPages) break;
    const res = await d.xfetch(next);
    page = await res.json().catch(() => ({}));
    if (page.error) throw graphError(page, res.status);
  }
  return out;
}
export async function gpost(d, env, path, params = {}) {
  if (!env.META_TOKEN) throw new Error('META_TOKEN is not set on the worker.');
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null) body.set(k, typeof v === 'string' ? v : typeof v === 'number' ? String(v) : JSON.stringify(v));
  body.set('access_token', env.META_TOKEN);
  const res = await d.xfetch(`${GRAPH}/${String(path).replace(/^\//, '')}`, { method: 'POST', body });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw graphError(j, res.status);
  return j;
}

/* ---------------- brands and their Meta accounts ---------------- */
async function brandOf(env, d, want, ctx) {
  const w = String(want || ctx?.screen?.act_id || ctx?.screen?.act || '').trim();
  if (!w) return null;
  const accts = await d.listAccounts(env, false);
  const id = await resolveBrandId(env, w).catch(() => w);
  const lw = w.toLowerCase();
  return accts.find(a => a.act_id === id || a.meta_act === w) || accts.find(a => String(a.name).toLowerCase() === lw) || accts.find(a => String(a.name).toLowerCase().includes(lw)) || null;
}
async function metaActs(env, brandId) {
  const r = await env.DB.prepare(`SELECT c.external_id AS act, a.name AS name FROM connections c LEFT JOIN accounts a ON a.act_id = c.external_id
    WHERE c.brand_id = ?1 AND c.kind = 'meta' ORDER BY c.is_primary DESC, c.added_at`).bind(brandId).all().catch(() => ({ results: [] }));
  return (r.results || []).map(x => ({ act: x.act, name: x.name || x.act }));
}

/* ---------------- A. can Locus write to this ad account? ---------------- */
/** The token's own tasks on the account (MANAGE / ADVERTISE) and its ads_management scope. A yes is cached an
 *  hour in settings `metaCan:<act>`; a no for five minutes, so a grant made in Business settings shows quickly. */
export async function metaCan(env, act, d, name) {
  const key = `metaCan:${act}`;
  const hit = parse(await d.getSetting(env, key).catch(() => null), null);
  const fresh = hit && Date.now() - Date.parse(hit.at) < (hit.can ? 3600e3 : 300e3);
  let r = fresh ? hit : null;
  if (!r) {
    r = { at: new Date().toISOString(), tasks: [], scopes: null, error: null };
    try {
      const u = await gget(d, env, act, { fields: 'user_tasks,name' });
      r.tasks = u.user_tasks || u.tasks || [];
      r.name = u.name || null;
    } catch (e) { r.error = e.message; }
    try {
      const p = await gget(d, env, 'me/permissions');
      if (Array.isArray(p.data)) r.scopes = p.data.filter(x => x.status === 'granted').map(x => x.permission);
    } catch { /* a system-user token may not list permissions: the tasks decide */ }
    r.can = !r.error && r.tasks.some(t => t === 'MANAGE' || t === 'ADVERTISE') && (!r.scopes || r.scopes.includes('ads_management'));
    await d.putSetting(env, key, JSON.stringify(r)).catch(() => {});
  }
  const label = `${name || r.name || act} (${act})`;
  if (r.can) return { can: true, tasks: r.tasks };
  const fix = r.scopes && !r.scopes.includes('ads_management') && r.tasks.some(t => t === 'MANAGE' || t === 'ADVERTISE')
    ? `Locus can only read ${label}: the Meta token has no ads_management permission. Make a new Mobius Tools system user token with ads_management in Business settings > Users > System users (Business ID ${BUSINESS_ID}) and put it on the worker as META_TOKEN.`
    : `Locus can only read ${label}${r.error ? ` (${r.error})` : ''}. Give the Mobius Tools system user Manage campaigns on ${label} in Business settings > Ad accounts > Assign partners (Business ID ${BUSINESS_ID}), then ask again.`;
  return { can: false, tasks: r.tasks, fix };
}

/* ---------------- finding the object ---------------- */
const LEVELS = {
  campaign: { edge: 'campaigns', type: 'CAMPAIGN', fields: 'id,name,status,effective_status,objective,daily_budget,lifetime_budget,bid_strategy,account_id' },
  adset: { edge: 'adsets', type: 'ADSET', fields: 'id,name,status,effective_status,campaign_id,campaign{id,name,daily_budget,lifetime_budget},daily_budget,lifetime_budget,daily_min_spend_target,daily_spend_cap,bid_strategy,optimization_goal,account_id' },
  ad: { edge: 'ads', type: 'AD', fields: 'id,name,status,effective_status,adset_id,campaign_id,adset{id,name},creative{id},account_id' },
};
const LEVEL_WORD = { campaign: 'campaign', adset: 'ad set', ad: 'ad' };
/** The one object a write is about, by id or by name, inside the brand's own ad accounts. */
async function findObject(env, d, brand, target, level) {
  const metas = await metaActs(env, brand.act_id);
  if (!metas.length) return { error: `${brand.name} has no Meta ad account connected in Locus.` };
  const levels = level && LEVELS[level] ? [level] : ['adset', 'campaign', 'ad'];
  const t = String(target || '').trim();
  if (!t) return { error: 'Name the campaign, ad set or ad (or give its id).' };
  if (/^\d{6,}$/.test(t)) {
    let lastErr = null;
    for (const lv of levels) {
      try {
        const o = await gget(d, env, t, { fields: LEVELS[lv].fields });
        const act = `act_${o.account_id}`;
        const m = metas.find(x => x.act === act);
        if (!m) return { error: `${t} is in ad account ${act}, which is not ${brand.name}'s. Nothing outside the brand is touched.` };
        return { level: lv, obj: o, act, actName: m.name };
      } catch (e) { lastErr = e; }
    }
    return { error: `No ${levels.map(l => LEVEL_WORD[l]).join(' or ')} with id ${t} that Locus can read${lastErr ? ` (${lastErr.message})` : ''}.` };
  }
  const hits = [];
  for (const m of metas) for (const lv of levels) {
    const rows = await gall(d, env, `${m.act}/${LEVELS[lv].edge}`, { fields: 'id,name,effective_status', filtering: [{ field: `${lv}.name`, operator: 'CONTAIN', value: t }], limit: '50' }, 2).catch(() => []);
    for (const r of rows) hits.push({ level: lv, id: r.id, name: r.name, status: r.effective_status, act: m.act, actName: m.name });
  }
  const exact = hits.filter(h => String(h.name).toLowerCase() === t.toLowerCase());
  const pick = exact.length === 1 ? exact[0] : (!exact.length && hits.length === 1 ? hits[0] : null);
  if (!pick) {
    if (!hits.length) return { error: `Nothing in ${brand.name}'s Meta account is named like "${t}". Read the structure with meta_read and use the exact name or the id.` };
    const list = (exact.length ? exact : hits).slice(0, 8).map(h => `${LEVEL_WORD[h.level]} "${h.name}" (${h.id}, ${h.status})`).join('; ');
    return { error: `"${t}" matches more than one: ${list}. Say which, by id.` };
  }
  const obj = await gget(d, env, pick.id, { fields: LEVELS[pick.level].fields });
  return { level: pick.level, obj, act: pick.act, actName: pick.actName };
}
/** Brand, object and permission, in that order. Every Meta write's propose starts here. */
async function prep(env, d, input, ctx, level) {
  const brand = await brandOf(env, d, input.brand, ctx);
  if (!brand) return { error: `Which brand? No brand called "${input.brand || ''}".` };
  const f = await findObject(env, d, brand, input.target, level || input.level);
  if (f.error) return f;
  const can = await metaCan(env, f.act, d, f.actName);
  if (!can.can) return { error: can.fix };
  return { brand, cur: brand.currency || 'USD', ...f };
}

/* ---------------- the record: p_meta_write (undo) + activities (Change Log) ---------------- */
const WRITE_SQL = `CREATE TABLE IF NOT EXISTS p_meta_write (id TEXT PRIMARY KEY, act TEXT NOT NULL, brand TEXT, level TEXT, object TEXT NOT NULL,
  name TEXT, action TEXT NOT NULL, field TEXT, before TEXT, after TEXT, summary TEXT, by TEXT, at TEXT NOT NULL DEFAULT (datetime('now')), undone TEXT)`;
let tabled = false;
async function ensureTable(env) {
  if (tabled) return;
  await env.DB.prepare(WRITE_SQL).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_meta_write_brand ON p_meta_write (brand, at)`).run().catch(() => {});
  /* the client-facing why (Ads > Updates, 2026-11-07); a duplicate-column error just means it is there */
  await env.DB.prepare(`ALTER TABLE activities ADD COLUMN client_why TEXT`).run().catch(() => {});
  tabled = true;
}
const approver = ctx => ctx?.who || 'someone';
/* "<who> in Locus", once: a name that already says Locus (a drop's own pause, "Locus (end date passed)") is not doubled. */
const locusActor = by => (/\bLocus\b/i.test(by) ? by : `${by} in Locus`);
async function record(env, p, ctx, { before, after, object, summary, category }) {
  await ensureTable(env);
  const id = rid('mw_');
  const by = approver(ctx);
  await env.DB.prepare(`INSERT INTO p_meta_write (id, act, brand, level, object, name, action, field, before, after, summary, by, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`)
    .bind(id, p.act, p.brand, p.level, object || p.id, p.name || null, p.action, Object.keys(after || {}).join(','), before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null, summary, by, new Date().toISOString()).run();
  await logChange(env, p, { summary, category, by, object: object || p.id, via: ctx?.via, note: `Write ${id}. ${p.proposer && ctx?.via !== 'locus' ? `Proposed for ${p.proposer}. ` : ''}Undo within ${UNDO_HOURS}h${ctx?.via === 'locus' ? ' from the toast in Locus or' : ''} with meta_undo.` });
  return id;
}
async function logChange(env, p, { summary, category, by, object, note, via }) {
  /* A change made by hand on a Locus screen (ctx.via 'locus') is logged as that person's, not the Strategist's. */
  const locus = via === 'locus';
  await env.DB.prepare(`INSERT INTO activities (id, act_id, event_time, event_type, category, summary, reason, note, confirmed, manual, actor, object_type, object_id, object_name, client_why)
    VALUES (?1, ?2, ?3, ?12, ?4, ?5, ?6, ?7, 1, 1, ?8, ?9, ?10, ?11, ?13)`)
    .bind(`manual:${crypto.randomUUID()}`, p.act, new Date().toISOString(), category || 'other', summary, p.reason || null, note || null,
      locus ? locusActor(by) : `the Strategist, approved by ${by}`, LEVELS[p.level]?.type || null, object || p.id, p.name || null, locus ? 'locus_write' : 'strategist_write', p.client_why || null).run().catch(() => {});
}
/** Apply re-reads the object: a card made before someone else changed it must not overwrite that change. */
async function unchanged(env, d, p) {
  const keys = Object.keys(p.before || {});
  if (!keys.length) return null;
  const now = await gget(d, env, p.id, { fields: keys.join(',') });
  const norm = v => v == null || v === '' ? '0' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  for (const k of keys) {
    const was = norm(p.before[k]);
    const is = norm(now[k]);
    if (was !== is) return `${p.name} changed since this card was made (${k} was ${was}, now ${is}). Nothing was written; ask again for a fresh card.`;
  }
  return null;
}
async function applyUpdate(env, d, p, ctx) {
  const moved = await unchanged(env, d, p);
  if (moved) return { error: moved };
  await gpost(d, env, p.id, p.after);
  const wid = await record(env, p, ctx, { before: p.before, after: p.after, summary: p.logLine, category: p.category });
  return { ok: true, write: wid, note: `${p.done} Logged in the Change Log (undo: ${wid}).` };
}

/* ---------------- B. the Meta actions ---------------- */
const TARGET = { type: 'string', description: 'The exact name, or the id, of the campaign / ad set / ad (read it with meta_read first).' };
const LEVEL = { type: 'string', enum: ['campaign', 'adset', 'ad'], description: 'Which kind it is. Give it whenever you know.' };
const REASON = { type: 'string', description: 'Why, in one line with the number behind it (shown on the card and written in the Change Log).' };
const base = (extra, req = []) => ({ type: 'object', properties: { brand: { type: 'string' }, target: TARGET, level: LEVEL, reason: REASON, ...extra }, required: ['brand', 'target', 'reason', ...req] });
const statusLine = o => `${o.status}${o.effective_status && o.effective_status !== o.status ? ` (delivering: ${o.effective_status})` : ''}`;
const common = (r, action, input, ctx) => ({ action, act: r.act, brand: r.brand.act_id, level: r.level, id: r.obj.id, name: r.obj.name, reason: clip(input.reason, 300), client_why: input.client_why ? clip(input.client_why, 600) : null, proposer: ctx?.who || null });

/* ---------------- the turn-on guard (2026-10-31) ----------------
   On 2026-10-27 a chat turned back on three ad sets Ahsan had paused days before, without saying they had been paused or
   why, and all three lost money. Now turning something on first looks up its last pause: p_meta_write (a pause made
   through Locus or the Strategist: by, at, write id) and the Change Log (`activities`: a pause made straight in Meta, by
   whoever did it, and the reason tagged on it). A pause by someone else in the last PAUSE_DAYS is refused unless the
   input carries `over_pause` (one line: why the pause no longer holds); with it, the card and the Change Log say "Paused
   by X on DATE: <reason>. Turned back on because: <over_pause>." A drop lock (drops.js: the sale ended or it sold out)
   refuses with no way past it but reopening the drop. */
const PAUSE_DAYS = 14;
const OVER_PAUSE = { type: 'string', description: 'Only when someone else paused it in the last 14 days (the first try is refused and names who, when and why): one line on why that pause no longer holds. Never invent it; ask the person.' };
const dayWord = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Chicago' });
/* The person behind a name: "cole@go-mobius-digital.com", "Cole Wetzler", "Cole via Claude chat" and "cole in Locus" are
   one person (the first name); a Slack id matches only itself. */
const personOf = s => {
  const t = String(s || '').trim().toLowerCase().replace(/^the strategist, approved by /, '').replace(/ in locus$/, '');
  return (t.includes('@') ? t.split('@')[0] : t).split(/[\s._-]+/)[0] || '';
};
export const samePerson = (a, b) => !!personOf(a) && personOf(a) === personOf(b);
/** The newest pause of one object in the last PAUSE_DAYS: {by, at, why, write} or null. */
export async function lastPause(env, id) {
  await ensureTable(env);
  const since = new Date(Date.now() - PAUSE_DAYS * 864e5).toISOString();
  const [w, a] = await Promise.all([
    env.DB.prepare(`SELECT id, by, at FROM p_meta_write WHERE object = ?1 AND after LIKE '%"status":"PAUSED"%' AND undone IS NULL AND at >= ?2 ORDER BY at DESC LIMIT 1`).bind(String(id), since).first().catch(() => null),
    env.DB.prepare(`SELECT actor, event_time, reason FROM activities WHERE object_id = ?1 AND category IN ('ad_paused', 'campaign_paused') AND event_time >= ?2 ORDER BY event_time DESC LIMIT 1`).bind(String(id), since).first().catch(() => null),
  ]);
  if (!w && !a) return null;
  const at = r => Date.parse(r.at || r.event_time) || 0;
  /* A pause made in Meta AFTER the Locus one (more than two minutes later, so not Meta's own echo of it) is the newer one. */
  const fromMeta = a && (!w || at(a) > at(w) + 120e3);
  const why = a && a.reason ? clip(a.reason, 200) : null;
  if (fromMeta) return { by: String(a.actor || 'someone in Meta').replace(/^the Strategist, approved by /, '').replace(/ in Locus$/, ''), at: a.event_time, why, write: null };
  return { by: w.by, at: w.at, why, write: w.id };
}
async function pauseGuard(env, r, input, ctx) {
  const lock = await lockFor(env, r.brand.act_id, r.obj.id, r.obj.name).catch(() => null);
  if (lock && lock.locked) return { error: lock.text, locked: true };
  const p = await lastPause(env, r.obj.id);
  /* A drop's own pause stops counting once the drop is reopened (back in stock, a new drop). */
  if (!p || (lock && lock.released && lock.released.includes(p.write))) return {};
  const said = `Paused by ${p.by} on ${dayWord(p.at)}${p.why ? `: ${p.why.replace(/\.$/, '')}` : ' (no reason given)'}.`;
  const over = clip(String(input.over_pause || '').trim(), 200).replace(/\.$/, '');
  if (over) return { text: `${said} Turned back on because: ${over}.` };
  if (ctx?.who && samePerson(p.by, ctx.who)) return {};
  return { error: `${p.by} paused "${r.obj.name}" on ${dayWord(p.at)}${p.why ? ` because: ${p.why}` : ' and gave no reason'}. Say why that no longer holds to turn it back on.`,
    need: 'over_pause', held: { by: p.by, at: p.at, day: dayWord(p.at), why: p.why, write: p.write, name: r.obj.name } };
}

function statusAction(d, name, to) {
  const verb = to === 'PAUSED' ? 'Pause' : 'Turn on';
  return {
    name,
    description: `${verb} one campaign, ad set or ad in Meta. Name exactly one; nothing else is touched. Judge the ad set first; never ${to === 'PAUSED' ? 'pause the anchor of a working set' : 'turn on something paused for a reason without saying the reason is gone'}.`,
    input_schema: base(to === 'ACTIVE' ? { over_pause: OVER_PAUSE } : {}),
    propose: async (env, input, h, ctx) => {
      const r = await prep(env, d, input, ctx); if (r.error) return r;
      if (r.obj.status === to) return { error: `${LEVEL_WORD[r.level]} "${r.obj.name}" is already ${to}.` };
      let held = '';
      if (to === 'ACTIVE') {
        const g = await pauseGuard(env, r, input, ctx);
        if (g.error) return g;
        held = g.text || '';
      }
      const parent = r.level !== 'campaign' && /^(CAMPAIGN|ADSET)_PAUSED$/.test(r.obj.effective_status || '') && to === 'ACTIVE'
        ? ` Its ${r.obj.effective_status === 'CAMPAIGN_PAUSED' ? 'campaign' : 'ad set'} is paused, so it will not deliver until that is on too.` : '';
      const cat = r.level === 'ad' ? (to === 'PAUSED' ? 'ad_paused' : 'ad_relaunched') : (to === 'PAUSED' ? 'campaign_paused' : 'campaign_relaunched');
      const line = `${verb} ${LEVEL_WORD[r.level]} "${r.obj.name}"`;
      return { summary: `${r.brand.name}: ${line}`, detail: `${r.obj.status} → ${to}. ${LEVEL_WORD[r.level]} ${r.obj.id} in ${r.actName}.${parent}\nWhy: ${clip(input.reason, 300)}${held ? `\n${held}` : ''}`,
        patch: { ...common(r, name, input, ctx), ...(held ? { reason: clip(`${clip(input.reason, 200)}. ${held}`, 600) } : {}), before: { status: r.obj.status }, after: { status: to }, category: cat, logLine: `${line}: ${r.obj.status} → ${to}`, done: `${line}: done.` } };
    },
    apply: (env, p, h, ctx) => applyUpdate(env, d, p, ctx),
  };
}

const budgetAction = d => ({
  name: 'meta_budget',
  description: 'Change a campaign or ad set budget in Meta (daily or lifetime, whichever it runs on). Give the new amount in dollars. The card shows old and new and the % change. A change of more than 50% in one step is refused unless the person asked for it outright (then big: true). An ad set inside an Advantage campaign budget has no budget of its own: change the campaign.',
  input_schema: base({ amount: { type: 'number', description: 'The new budget in the account currency (dollars, not cents).' }, kind: { type: 'string', enum: ['daily', 'lifetime'] }, big: { type: 'boolean', description: 'Only when the person explicitly asked for a jump over 50%.' } }, ['amount']),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, input, ctx); if (r.error) return r;
    if (r.level === 'ad') return { error: 'Ads have no budget. Name the ad set or the campaign.' };
    const o = r.obj;
    const kind = +o.daily_budget > 0 ? 'daily' : +o.lifetime_budget > 0 ? 'lifetime' : null;
    if (!kind) return { error: r.level === 'adset' ? `"${o.name}" has no budget of its own: the campaign "${o.campaign?.name || o.campaign_id}" holds it (Advantage campaign budget). Change the campaign instead.` : `"${o.name}" has no campaign budget: its ad sets carry the budgets. Change an ad set.` };
    if (input.kind && input.kind !== kind) return { error: `"${o.name}" runs on a ${kind} budget, not a ${input.kind} one.` };
    const field = `${kind}_budget`, from = +o[field], to = Math.round(+input.amount * 100);
    if (!(to > 0)) return { error: 'The new budget must be more than zero.' };
    if (to === from) return { error: `The budget is already ${money(from, r.cur)}.` };
    const pc = pctText(from, to), step = Math.abs(to - from) / from;
    if (step > BIG_STEP && !input.big) return { error: `That is a ${pc} change (${money(from, r.cur)} → ${money(to, r.cur)}). The house rule is 50% or less a step so learning holds. Propose a smaller step, or big: true if the person asked for exactly this.` };
    const per = kind === 'daily' ? '/day' : ' lifetime';
    const line = `${LEVEL_WORD[r.level]} "${o.name}" budget ${money(from, r.cur)}${per} → ${money(to, r.cur)}${per} (${pc})`;
    return { summary: `${r.brand.name}: ${line}`, detail: `${LEVEL_WORD[r.level]} ${o.id} in ${r.actName}, ${statusLine(o)}${o.bid_strategy ? `, ${o.bid_strategy}` : ''}.${step > BIG_STEP ? ' Over 50% in one step, asked for outright.' : ''}\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_budget', input, ctx), before: { [field]: String(from) }, after: { [field]: String(to) }, category: 'budget', logLine: `Budget: ${line}`, done: `Budget changed: ${money(from, r.cur)}${per} → ${money(to, r.cur)}${per}.` } };
  },
  apply: (env, p, h, ctx) => applyUpdate(env, d, p, ctx),
});

const minSpendAction = d => ({
  name: 'meta_min_spend',
  description: 'Set or clear an ad set\'s daily minimum spend (daily_min_spend_target) and/or daily cap (daily_spend_cap) in Meta. Dollars; 0 clears it. Only ad sets inside an Advantage campaign budget have these. Rule (Cole): no spend minimums, ever ("let it fight"); never propose a new or higher minimum unless Cole typed that exact number himself. Clearing one (min 0) and setting a cap are fine.',
  input_schema: base({ min: { type: 'number', description: 'Daily minimum in dollars; 0 clears it (the normal use: never add one on your own). Omit to leave it.' }, cap: { type: 'number', description: 'Daily cap in dollars; 0 clears it. Omit to leave it.' } }),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, { ...input, level: 'adset' }, ctx, 'adset'); if (r.error) return r;
    const o = r.obj;
    if (input.min == null && input.cap == null) return { error: 'Give min, cap or both (0 clears).' };
    if (!(+o.campaign?.daily_budget > 0 || +o.campaign?.lifetime_budget > 0)) return { error: `"${o.name}" is not inside an Advantage campaign budget, so it has no minimum or cap to set.` };
    const before = {}, after = {}, parts = [];
    for (const [k, v, word] of [['daily_min_spend_target', input.min, 'Minimum'], ['daily_spend_cap', input.cap, 'Cap']]) {
      if (v == null) continue;
      const from = +o[k] || 0, to = Math.max(0, Math.round(+v * 100));
      if (from === to) continue;
      before[k] = String(from); after[k] = String(to);
      parts.push(`${word} ${money(from, r.cur)} → ${money(to, r.cur)}${to ? '/day' : ''}`);
    }
    if (!parts.length) return { error: 'Nothing would change: it is already set that way.' };
    const camp = +o.campaign.daily_budget > 0 ? `${money(+o.campaign.daily_budget, r.cur)}/day` : `${money(+o.campaign.lifetime_budget, r.cur)} lifetime`;
    const line = `ad set "${o.name}": ${parts.join(', ')}`;
    return { summary: `${r.brand.name}: ${line}`, detail: `Campaign "${o.campaign.name}" budget ${camp}. Ad set ${o.id}, ${statusLine(o)}.\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_min_spend', input, ctx), before, after, category: 'budget', logLine: `Spend limits: ${line}`, done: `Done: ${parts.join(', ')}.` } };
  },
  apply: (env, p, h, ctx) => applyUpdate(env, d, p, ctx),
});

const renameAction = d => ({
  name: 'meta_rename',
  description: 'Rename one campaign, ad set or ad in Meta. Keep the team\'s naming pattern (the number, the angle, the format after the last |).',
  input_schema: base({ new_name: { type: 'string' } }, ['new_name']),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, input, ctx); if (r.error) return r;
    const to = clip(String(input.new_name || '').trim(), 400);
    if (!to) return { error: 'Give the new name.' };
    if (to === r.obj.name) return { error: 'That is already its name.' };
    const line = `Rename ${LEVEL_WORD[r.level]} "${r.obj.name}" → "${to}"`;
    return { summary: `${r.brand.name}: ${line}`, detail: `${LEVEL_WORD[r.level]} ${r.obj.id} in ${r.actName}.\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_rename', input, ctx), before: { name: r.obj.name }, after: { name: to }, category: 'name', logLine: line, done: `Renamed to "${to}".` } };
  },
  apply: (env, p, h, ctx) => applyUpdate(env, d, p, ctx),
});

const duplicateAction = d => ({
  name: 'meta_duplicate_adset',
  description: 'Copy an ad set WITH its ads into the same campaign, PAUSED, under a new name; optionally with its own daily budget (an ad set that carries its own budget). Use it to scale a winner in a fresh set or to rerun a test. The copy stays paused until someone turns it on (meta_resume).',
  input_schema: base({ new_name: { type: 'string' }, daily_budget: { type: 'number', description: 'Dollars per day for the copy, when the set carries its own budget. Omit to keep the same.' } }, ['new_name']),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, { ...input, level: 'adset' }, ctx, 'adset'); if (r.error) return r;
    const o = r.obj, to = clip(String(input.new_name || '').trim(), 400);
    if (!to) return { error: 'Give the copy a name.' };
    if (input.daily_budget != null && !(+o.daily_budget > 0)) return { error: `"${o.name}" has no daily budget of its own (the campaign holds it), so the copy cannot take one.` };
    const ads = await gall(d, env, `${o.id}/ads`, { fields: 'id,effective_status,creative{object_story_spec,effective_object_story_id,source_instagram_media_id}', limit: '100' }, 2).catch(() => []);
    /* a deep copy keeps every creative as it is: an ad that names no Instagram account runs as the page's LINKED account,
       so only one whose page has none would show on Instagram as the Facebook page (2026-12-14) */
    const memo = new Map();
    let noIg = 0;
    for (const a of ads) if ((await igState(env, d, a.creative, memo)).state === 'page_only') noIg++;
    const nb = input.daily_budget != null ? Math.round(+input.daily_budget * 100) : null;
    const line = `Copy ad set "${o.name}" as "${to}" (PAUSED)`;
    return { summary: `${r.brand.name}: ${line}`, detail: `Into campaign "${o.campaign?.name || o.campaign_id}", with its ${ads.length} ad${ads.length === 1 ? '' : 's'}. Budget: ${+o.daily_budget > 0 ? `${money(nb ?? +o.daily_budget, r.cur)}/day${nb != null ? ` (the original runs ${money(+o.daily_budget, r.cur)}/day)` : ''}` : 'the campaign\'s'}. Stays paused until turned on.${noIg ? `\nWARNING: ${noIg} of its ads run on a Facebook page with no Instagram account linked, so on Instagram they show as the Facebook page, and the copies will too.` : ''}\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_duplicate_adset', input, ctx), new_name: to, daily_budget: nb, ads: ads.length, logLine: line, ...(noIg ? { warnings: [`${noIg} ads run on a page with no Instagram account linked`] } : {}) } };
  },
  apply: async (env, p, h, ctx) => {
    const c = await gpost(d, env, `${p.id}/copies`, { deep_copy: 'true', status_option: 'PAUSED' });
    const nid = c.copied_adset_id || c.id;
    if (!nid) return { error: 'Meta did not return the copy\'s id.' };
    await gpost(d, env, nid, { name: p.new_name, ...(p.daily_budget ? { daily_budget: String(p.daily_budget) } : {}) });
    const wid = await record(env, { ...p, level: 'adset', name: p.new_name }, ctx, { before: null, after: { created: nid, from: p.id }, object: nid, summary: `${p.logLine}: new ad set ${nid}`, category: 'new_adset' });
    return { ok: true, write: wid, created: nid, note: `Copied: "${p.new_name}" (${nid}), paused, ${(c.ad_object_ids || []).length || p.ads} ads. Logged (undo: ${wid}).` };
  },
});

/* Copy one ad into another ad set (2026-11-22, the creator graduate engine). Meta cannot move an ad between ad sets,
   so a "move" is a copy that keeps the same creative (same post, so likes and comments carry over, and the creative's
   url_tags keep the Trybe tag) plus a pause of the original, which the caller sends as its own write. The copy keeps
   the original's name (NO_RENAME) and goes live at once unless `paused`. Undo archives the copy. */
const copyAdAction = d => ({
  name: 'meta_copy_ad',
  description: 'Copy one ad (same creative, same post, so its likes and comments carry over) into another ad set in the same ad account, live unless paused is true. Meta cannot move an ad, so to move one: copy it here, then meta_pause the original.',
  input_schema: base({ adset: { type: 'string', description: 'The ad set to copy into: id or exact name.' }, paused: { type: 'boolean' } }, ['adset']),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, { ...input, level: 'ad' }, ctx, 'ad'); if (r.error) return r;
    const f = await findObject(env, d, r.brand, input.adset, 'adset'); if (f.error) return f;
    if (f.act !== r.act) return { error: `"${f.obj.name}" is in another ad account than the ad. Meta copies ads only inside one account.` };
    if (String(f.obj.id) === String(r.obj.adset_id)) return { error: `"${r.obj.name}" is already in "${f.obj.name}".` };
    const line = `Copy ad "${r.obj.name}" into "${f.obj.name}"${input.paused ? ' (PAUSED)' : ''}`;
    /* the copy keeps the same creative, so it runs as the same Instagram account (2026-12-14) */
    const cr = (await gget(d, env, r.obj.id, { fields: 'creative{object_story_spec,effective_object_story_id,source_instagram_media_id}' }).catch(() => ({}))).creative;
    const noIg = cr && (await igState(env, d, cr)).state === 'page_only';
    const warn = noIg ? `This ad's Facebook page has no Instagram account linked, so on Instagram it shows as the Facebook page, and the copy will too. Link the brand's Instagram to the page in Business settings.` : null;
    return { summary: `${r.brand.name}: ${line}`, detail: `From ad set "${r.obj.adset?.name || r.obj.adset_id}". Same creative and post. The original is not touched by this step.${warn ? `\nWARNING: ${warn}` : ''}
Why: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_copy_ad', input, ctx), to_adset: String(f.obj.id), to_name: f.obj.name, paused: !!input.paused, logLine: line, ...(warn ? { warnings: [warn] } : {}) } };
  },
  apply: async (env, p, h, ctx) => {
    const c = await gpost(d, env, `${p.id}/copies`, { adset_id: p.to_adset, status_option: p.paused ? 'PAUSED' : 'ACTIVE', rename_options: JSON.stringify({ rename_strategy: 'NO_RENAME' }) });
    const nid = c.copied_ad_id || c.ad_object_ids?.[0]?.copied_id || c.id;
    if (!nid) return { error: 'Meta did not return the copy id.' };
    const wid = await record(env, { ...p, level: 'ad' }, ctx, { before: null, after: { created: String(nid), from: p.id, adset: p.to_adset }, object: String(nid), summary: `${p.logLine}: new ad ${nid}`, category: 'new_creative' });
    return { ok: true, write: wid, created: String(nid), note: `Copied into "${p.to_name}" as ${nid}. Logged (undo: ${wid}).` };
  },
});

const CTAS = ['SHOP_NOW', 'LEARN_MORE', 'ORDER_NOW', 'BUY_NOW', 'GET_OFFER', 'SIGN_UP', 'SUBSCRIBE', 'DOWNLOAD', 'CONTACT_US', 'SEE_MORE', 'NO_BUTTON'];
/* Triple Whale + UTM tags on every new ad (2026-10-27; the 2026-10-20 tag pass): without tw_adid Triple Whale cannot
   credit the ad, and a partnership ad cannot be edited afterwards, so the tags go on at launch. */
export const TW_URL_TAGS = metaTags(); // 2026-12-01: the Locus tag standard (adtags.js), Triple Whale tags kept
const ENHANCEMENTS = ['text_optimizations', 'enhance_cta', 'video_auto_crop', 'adapt_to_placement', 'add_text_overlay', 'creative_stickers', 'inline_comment'];
/* ---------------- the Instagram account an ad runs as (2026-12-14) ----------------
   A creative that names no Instagram account (no instagram_user_id) runs on Instagram as the Instagram account LINKED
   TO ITS FACEBOOK PAGE: Ads Manager shows that account under Identity. Only when the page has no linked account does
   the ad show on Instagram as the Facebook page. So "no instagram_user_id" is NOT a problem by itself (the first
   check, PR #655, called 81 of 134 Dartee ads page-only; Ads Manager showed darteegolf on them). pageFor still names
   the brand's account on every new ad (any ad in the set that names one, else the page's linked account, ...). */
/** The Instagram account a creative names, or null when it names none (then Meta uses the page's linked account). */
export function igOf(c) {
  const s = c?.object_story_spec || {};
  const v = s.instagram_user_id || s.instagram_actor_id || c?.instagram_user_id || c?.instagram_actor_id || '';
  return v ? String(v) : null;
}
/** The page a creative runs as. */
export const pageOfCreative = c => String(c?.object_story_spec?.page_id || String(c?.effective_object_story_id || c?.object_story_id || '').split('_')[0] || '') || null;
/** The Instagram account linked to a Facebook page: { ig, username } | { ig: null } (the page has none) |
 *  { unknown: true, why } (Meta did not answer, so nothing may be said). `memo` caches per page for one read. */
export async function pageIg(env, d, pageId, memo) {
  if (!pageId) return { unknown: true, why: 'no page on the ad' };
  if (memo?.has(String(pageId))) return memo.get(String(pageId));
  let out;
  try {
    const p = await gget(d, env, String(pageId), { fields: 'instagram_business_account{id,username}' });
    const a = p?.instagram_business_account;
    out = a?.id ? { ig: String(a.id), username: a.username || null } : { ig: null };
  } catch (e) { out = { unknown: true, why: e.message }; }
  memo?.set(String(pageId), out);
  return out;
}
/** How a creative shows on Instagram: names (it names an account) | post (an existing Instagram post) | linked (names
 *  none, the page's linked account is used) | page_only (names none and the page has no linked account) | unknown. */
export async function igState(env, d, c, memo) {
  if (!c) return { state: 'unknown', why: 'no creative' };
  if (c.source_instagram_media_id) return { state: 'post' };
  const ig = igOf(c);
  if (ig) return { state: 'names', ig };
  const page = pageOfCreative(c), l = await pageIg(env, d, page, memo);
  if (l.unknown) return { state: 'unknown', page, why: l.why };
  return l.ig ? { state: 'linked', page, ig: l.ig, username: l.username } : { state: 'page_only', page };
}
/** The brand's Instagram account for an ad account and its page, read in the order that is surest:
 *  1. the page's own linked Instagram account;
 *  2. the account most used by the ad account's ACTIVE ads on that page (what the brand already runs as);
 *  3. the ad account's instagram_accounts edge, only when it holds exactly one.
 *  -> { ig, from } or { ig: null, why, page_has: 'none' | 'unknown' }. */
export async function brandIg(env, d, act, pageId, memo) {
  const linked = pageId ? await pageIg(env, d, pageId, memo) : { unknown: true };
  if (linked.ig) return { ig: linked.ig, from: `the Instagram account linked to the page${linked.username ? ` (@${linked.username})` : ''}` };
  const ads = await gall(d, env, `${act}/ads`, { filtering: [{ field: 'effective_status', operator: 'IN', value: ['ACTIVE'] }], fields: 'creative{object_story_spec,effective_object_story_id}', limit: '100' }, 2).catch(() => []);
  const count = new Map();
  for (const a of ads) {
    const ig = igOf(a.creative); if (!ig) continue;
    if (pageId && pageOfCreative(a.creative) && pageOfCreative(a.creative) !== String(pageId)) continue;
    count.set(ig, (count.get(ig) || 0) + 1);
  }
  const top = [...count].sort((x, y) => y[1] - x[1])[0];
  if (top) return { ig: top[0], from: `the Instagram account ${top[1]} of the brand's live ads name` };
  const edge = await gget(d, env, `${act}/instagram_accounts`, { fields: 'id,username', limit: '10' }).catch(() => null);
  const list = edge?.data || [];
  if (list.length === 1) return { ig: String(list[0].id), from: `the ad account's only Instagram account${list[0].username ? ` (@${list[0].username})` : ''}` };
  return { ig: null, page_has: linked.unknown ? 'unknown' : 'none', why: linked.unknown ? 'Locus could not read the page\'s linked Instagram account' : 'the page has no Instagram account linked' };
}
/** Said only when the page is KNOWN to have no linked Instagram account. */
export const noIgWarning = (pg = {}) => `The Facebook page${pg.page_id ? ` ${pg.page_id}` : ''} has no Instagram account linked, so on Instagram this ad will show as the Facebook page, not the brand's Instagram. Link the brand's Instagram to the page in Business settings first.`;
/** The Facebook page and Instagram account a new ad in this set should run as. */
async function pageFor(env, d, act, adsetId, given = {}) {
  let out = null;
  if (given.page_id) out = { page_id: String(given.page_id), from: 'given' };
  else {
    const ads = await gall(d, env, `${adsetId}/ads`, { fields: 'creative{object_story_spec,effective_object_story_id}', limit: '50' }, 2).catch(() => []);
    for (const a of ads) {
      const page = pageOfCreative(a.creative); if (!page) continue;
      const ig = igOf(a.creative);
      if (ig) return { page_id: page, ig, from: 'the ads already in this ad set', ig_from: 'an ad already in this ad set' };
      out = out || { page_id: page, from: 'the ads already in this ad set' };
    }
  }
  if (!out) {
    const pages = await gget(d, env, `${act}/promote_pages`, { fields: 'id,name', limit: '10' }).catch(() => ({ data: [] }));
    if ((pages.data || []).length !== 1) return { error: (pages.data || []).length ? `The ad account can run as ${pages.data.length} pages (${pages.data.map(p => `${p.name} ${p.id}`).join(', ')}). Say which with page_id.` : 'No Facebook page found for this ad account. Give page_id.' };
    out = { page_id: pages.data[0].id, page_name: pages.data[0].name, from: 'the ad account\'s page' };
  }
  if (/^\d{6,}$/.test(String(given.instagram_id || ''))) return { ...out, ig: String(given.instagram_id), ig_from: 'given' };
  const b = await brandIg(env, d, act, out.page_id);
  return b.ig ? { ...out, ig: b.ig, ig_from: b.from } : { ...out, ig: null, ig_why: b.why, ig_none: b.page_has === 'none' };
}
const createAdAction = d => ({
  name: 'meta_create_ad',
  description: 'Make a new ad in a named ad set: from an image URL the worker can download (a Studio final PNG, a Locus asset link; it is uploaded to the ad account), a video Meta is handed to upload (frame_file = a Frame file id from frame_list, or video_url = a direct download link; it is uploaded to the ad account first), an existing Meta video id, or cards (2 to 10 images in order = ONE carousel ad, each card with its own headline and optional link), with the headline, primary text, link and button. It is created PAUSED unless live: true. The page and Instagram account are taken from the ads already in that set.',
  input_schema: { type: 'object', properties: {
    brand: { type: 'string' }, adset: { type: 'string', description: 'The ad set, exact name or id.' },
    image_url: { type: 'string' }, video_id: { type: 'string', description: 'An advideos id already in the ad account (instead of image_url).' },
    frame_file: { type: 'string', description: 'A Frame.io file id (from frame_list): the video is sent from Frame straight into the ad account.' },
    video_url: { type: 'string', description: 'A direct download link to a video file Meta can fetch (not a review page).' },
    cards: { type: 'array', description: 'A carousel instead of image_url: 2 to 10 cards, shown in this order.', items: { type: 'object', properties: { image_url: { type: 'string' }, headline: { type: 'string' }, description: { type: 'string' }, link: { type: 'string', description: 'This card\'s own page; default the ad\'s link.' } }, required: ['image_url'] } },
    headline: { type: 'string' }, primary_text: { type: 'string' }, description: { type: 'string' },
    link: { type: 'string', description: 'The landing page URL.' }, cta: { type: 'string', enum: CTAS },
    ad_name: { type: 'string', description: 'The team\'s naming pattern; default the headline.' }, page_id: { type: 'string' },
    instagram_id: { type: 'string', description: 'The Instagram account id to run as. Default: an ad in the set that has one, else the brand\'s account.' },
    sponsor_ig: { type: 'string', description: 'A partnership ad: the creator\'s Instagram user id (they gave the brand partnership permission). The ad runs as the brand with the creator as partner.' },
    plain: { type: 'boolean', description: 'Run the creative as made: Meta\'s automatic edits and other brands\' ads beside it off (creator videos).' },
    live: { type: 'boolean', description: 'Only when the person said to launch it live.' }, reason: REASON },
    required: ['brand', 'adset', 'primary_text', 'link', 'reason'] },
  propose: async (env, input, h, ctx) => {
    const cards = Array.isArray(input.cards) && input.cards.length ? input.cards : null;
    const given = [input.image_url, input.video_id, input.frame_file, input.video_url].filter(Boolean).length;
    if (cards ? given : given !== 1) return { error: 'Give exactly one of image_url, video_id, frame_file, video_url or cards.' };
    if (cards && (cards.length < 2 || cards.length > 10)) return { error: 'A carousel takes 2 to 10 cards.' };
    if (!/^https:\/\//.test(input.link || '')) return { error: 'The link must be a full https:// URL.' };
    const r = await prep(env, d, { ...input, target: input.adset, level: 'adset' }, ctx, 'adset'); if (r.error) return r;
    const pg = await pageFor(env, d, r.act, r.obj.id, { page_id: input.page_id, instagram_id: input.instagram_id });
    if (pg.error) return pg;
    let media;
    if (cards) {
      /* A carousel (2026-10-21): every card's picture is checked now, like a single image; each card keeps its own
         headline and may carry its own page (else the ad's link). The order given is the order Meta shows. */
      const list = [];
      for (const [i, c] of cards.entries()) {
        if (!/^https?:\/\//.test(c?.image_url || '')) return { error: `Card ${i + 1}: image_url must be a full URL the worker can download.` };
        if (c.link && !/^https:\/\//.test(c.link)) return { error: `Card ${i + 1}: its link must be a full https:// URL.` };
        const res = await fetchImage(env, d, c.image_url).catch(e => ({ ok: false, status: e.message }));
        const type = res.headers?.get?.('content-type') || '';
        if (!res.ok || !/^image\//.test(type)) return { error: `Card ${i + 1}: the worker could not download an image from ${c.image_url} (${res.ok ? type || 'not an image' : `HTTP ${res.status}`}).` };
        list.push({ image_url: c.image_url, headline: clip(c.headline, 255), description: clip(c.description, 255), link: c.link || '' });
      }
      media = { cards: list };
    } else if (input.image_url) {
      if (!/^https?:\/\//.test(input.image_url)) return { error: 'image_url must be a full URL the worker can download.' };
      const res = await fetchImage(env, d, input.image_url).catch(e => ({ ok: false, status: e.message }));
      const type = res.headers?.get?.('content-type') || '';
      if (!res.ok || !/^image\//.test(type)) return { error: `The worker could not download an image from ${input.image_url} (${res.ok ? type || 'not an image' : `HTTP ${res.status}`}). Give a public or Locus asset link.` };
      media = { image_url: input.image_url };
    } else if (input.frame_file || input.video_url) {
      /* 2026-10-27: a finished video that only lives in Frame (or behind a download link) is handed to Meta here, the
         same advideos file_url upload Launch to Meta uses. Uploading only fills the ad account's video library; the ad
         itself is made on Apply, once Meta has processed the video. */
      let src;
      try { src = input.frame_file ? await frameFileDownload(env, input.frame_file) : { name: '', url: String(input.video_url) }; }
      catch (e) { return { error: e.message }; }
      if (!/^https:\/\//.test(src.url)) return { error: 'video_url must be a full https:// download link.' };
      let up;
      try { up = await gpost(d, env, `${r.act}/advideos`, { file_url: src.url, name: clip(input.ad_name || src.name || 'Locus upload', 100) }); }
      catch (e) { return { error: `Meta did not take the video: ${e.message}` }; }
      if (!up?.id) return { error: 'Meta did not return a video id. Try again.' };
      media = { video_id: String(up.id), thumb: null, from: input.frame_file ? `Frame: ${src.name}` : src.url };
    } else {
      const v = await gget(d, env, String(input.video_id), { fields: 'id,title,picture' }).catch(e => ({ error: e.message }));
      if (v.error || !v.picture) return { error: `Meta video ${input.video_id} could not be read${v.error ? ` (${v.error})` : ' (no thumbnail yet; is it still processing?)'}.` };
      media = { video_id: String(v.id), thumb: v.picture };
    }
    const cta = CTAS.includes(input.cta) ? input.cta : 'SHOP_NOW';
    const status = input.live ? 'ACTIVE' : 'PAUSED';
    const name = clip(input.ad_name || input.headline || `New ad ${new Date().toISOString().slice(0, 10)}`, 300);
    return { summary: `${r.brand.name}: new ad "${name}" in "${r.obj.name}" (${status})`,
      detail: `${media.cards ? `Carousel, ${media.cards.length} cards in this order:\n${media.cards.map((c, i) => `  ${i + 1}. ${c.headline || '(no headline)'}${c.link ? ` -> ${c.link}` : ''}`).join('\n')}` : media.image_url ? `Image: ${media.image_url}` : `Video: ${media.video_id}${media.from ? ` (uploaded from ${media.from}; Meta is processing it)` : ''}`}\nHeadline: ${input.headline || '(none)'}\nPrimary text: ${clip(input.primary_text, 400)}\nLink: ${input.link} · Button: ${cta}\nPage ${pg.page_id} (${pg.from})${pg.ig ? `, Instagram ${pg.ig} (${pg.ig_from})` : ''}.${pg.ig ? '' : pg.ig_none ? `\nWARNING: ${noIgWarning(pg)}` : `\nInstagram: Meta uses the account linked to the page (${pg.ig_why}).`}\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_create_ad', input, ctx), ad_name: name, media, page_id: pg.page_id, ig: pg.ig, ...(pg.ig_none ? { warnings: [noIgWarning(pg)] } : {}),
        sponsor_ig: /^\d{6,}$/.test(String(input.sponsor_ig || '')) ? String(input.sponsor_ig) : null, plain: !!input.plain, headline: clip(input.headline, 255), primary_text: clip(input.primary_text, 3000), description: clip(input.description, 255), link: input.link, cta, status } };
  },
  apply: async (env, p, h, ctx) => {
    const cta = p.cta === 'NO_BUTTON' ? null : { type: p.cta, value: { link: p.link } };
    let spec;
    if (p.media.cards) {
      /* ONE carousel ad: child_attachments in the order given. multi_share_optimized off so Meta never reorders the
         story, and no automatic end card with the page's picture. */
      const kids = [];
      for (const [i, c] of p.media.cards.entries()) {
        const res = await fetchImage(env, d, c.image_url);
        if (!res.ok) return { error: `Card ${i + 1}: the image could not be downloaded any more (HTTP ${res.status}).` };
        const bytes = new Uint8Array(await res.arrayBuffer());
        let bin = ''; for (let k = 0; k < bytes.length; k += 0x8000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
        const up = await gpost(d, env, `${p.act}/adimages`, { bytes: btoa(bin) });
        const hash = Object.values(up.images || {})[0]?.hash;
        if (!hash) return { error: `Card ${i + 1}: Meta took the image but returned no hash.` };
        const link = c.link || p.link;
        kids.push({ link, image_hash: hash, ...(c.headline ? { name: c.headline } : {}), ...(c.description ? { description: c.description } : {}), ...(cta ? { call_to_action: { type: p.cta, value: { link } } } : {}) });
      }
      spec = { page_id: p.page_id, ...(p.ig ? { instagram_user_id: p.ig } : {}), link_data: { link: p.link, message: p.primary_text, child_attachments: kids, multi_share_optimized: false, multi_share_end_card: false, ...(cta ? { call_to_action: cta } : {}) } };
    } else if (p.media.image_url) {
      const res = await fetchImage(env, d, p.media.image_url);
      if (!res.ok) return { error: `The image could not be downloaded any more (HTTP ${res.status}).` };
      const bytes = new Uint8Array(await res.arrayBuffer());
      let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const up = await gpost(d, env, `${p.act}/adimages`, { bytes: btoa(bin) });
      const hash = Object.values(up.images || {})[0]?.hash;
      if (!hash) return { error: 'Meta took the image but returned no hash.' };
      spec = { page_id: p.page_id, ...(p.ig ? { instagram_user_id: p.ig } : {}), link_data: { image_hash: hash, link: p.link, message: p.primary_text, ...(p.headline ? { name: p.headline } : {}), ...(p.description ? { description: p.description } : {}), ...(cta ? { call_to_action: cta } : {}) } };
    } else {
      let thumb = p.media.thumb;
      /* A video uploaded on the card: wait for Meta's processing (it gives the cover frame), up to about a minute. */
      for (let i = 0; !thumb && i < 8; i++) {
        const v = await gget(d, env, p.media.video_id, { fields: 'status,picture' }).catch(() => ({}));
        if (v.status?.video_status === 'error') return { error: `Meta could not process video ${p.media.video_id}. Upload it again.` };
        if (v.status?.video_status === 'ready' && v.picture) thumb = v.picture;
        else await new Promise(res => setTimeout(res, 8000));
      }
      if (!thumb) return { error: `Video ${p.media.video_id} is in the ad account but Meta is still processing it. Make the ad again in a minute with video_id ${p.media.video_id} (no new upload needed).` };
      spec = { page_id: p.page_id, ...(p.ig ? { instagram_user_id: p.ig } : {}), video_data: { video_id: p.media.video_id, image_url: thumb, message: p.primary_text, ...(p.headline ? { title: p.headline } : {}), ...(p.description ? { link_description: p.description } : {}), call_to_action: cta || { type: 'LEARN_MORE', value: { link: p.link } } } };
    }
    const extra = { url_tags: TW_URL_TAGS };
    /* A partnership ad (the creator gave the brand permission): the brand's page and Instagram run it, the creator is the
       partner, Meta picks one or both names per viewer (ad_format 3), the shape the Lucky creator app proved 2026-10-03. */
    if (p.sponsor_ig) { extra.instagram_branded_content = { sponsor_id: p.sponsor_ig }; extra.branded_content = { ad_format: 3 }; }
    if (p.plain) { extra.contextual_multi_ads = { enroll_status: 'OPT_OUT' }; extra.degrees_of_freedom_spec = { creative_features_spec: Object.fromEntries(ENHANCEMENTS.map(k => [k, { enroll_status: 'OPT_OUT' }])) }; }
    const cr = await gpost(d, env, `${p.act}/adcreatives`, { name: p.ad_name, object_story_spec: spec, ...extra });
    const ad = await gpost(d, env, `${p.act}/ads`, { name: p.ad_name, adset_id: p.id, creative: { creative_id: cr.id }, status: p.status });
    const wid = await record(env, { ...p, level: 'ad', name: p.ad_name }, ctx, { before: null, after: { created: ad.id, creative: cr.id }, object: ad.id, summary: `New ad "${p.ad_name}" in "${p.name}" (${p.status})`, category: 'new_creative' });
    return { ok: true, write: wid, created: ad.id, creative: cr.id, note: `Ad "${p.ad_name}" made (${ad.id}), ${p.status}. Ads Manager: https://adsmanager.facebook.com/adsmanager/manage/ads?act=${p.act.replace('act_', '')}&selected_ad_ids=${ad.id} (undo: ${wid}).` };
  },
});

const undoAction = d => ({
  name: 'meta_undo',
  description: 'Undo one of your own Meta writes from the last 24 hours: puts back the before-state (status, budget, minimum, name), or archives what was created (a copied ad set, a new ad). Give the write id from the Apply note, or "last" with the brand.',
  input_schema: { type: 'object', properties: { brand: { type: 'string' }, write: { type: 'string', description: 'mw_... id, or "last".' }, reason: REASON }, required: ['write'] },
  propose: async (env, input, h, ctx) => {
    await ensureTable(env);
    const since = new Date(Date.now() - UNDO_HOURS * 3600e3).toISOString();
    let w;
    if (/^last$/i.test(input.write || '')) {
      const brand = await brandOf(env, d, input.brand, ctx);
      if (!brand) return { error: 'Which brand\'s last write?' };
      w = await env.DB.prepare(`SELECT * FROM p_meta_write WHERE brand = ?1 AND undone IS NULL AND action != 'meta_undo' ORDER BY at DESC LIMIT 1`).bind(brand.act_id).first();
    } else w = await env.DB.prepare(`SELECT * FROM p_meta_write WHERE id = ?1`).bind(String(input.write || '')).first();
    if (!w) return { error: 'No write by that id (or nothing to undo for that brand).' };
    if (w.undone) return { error: `That write was already undone (${w.undone}).` };
    if (w.at < since) return { error: `That write is older than ${UNDO_HOURS} hours (${w.at}). Make the change again as a new card instead.` };
    const can = await metaCan(env, w.act, d); if (!can.can) return { error: can.fix };
    const after = parse(w.after, {}), before = parse(w.before, null);
    const created = !before && after.created;
    const params = created ? { status: 'ARCHIVED' } : before;
    let warn = '';
    if (!created) {
      const now = await gget(d, env, w.object, { fields: Object.keys(before).join(',') }).catch(() => null);
      if (now && Object.keys(after).some(k => String(now[k] ?? '0') !== String(after[k]))) warn = ' It has been changed again since; undoing puts back the state before your write anyway.';
    }
    return { changed: !!warn, summary: `Undo: ${clip(w.summary, 120)}`, detail: `${created ? `Archive ${w.level === 'ad' ? 'ad' : 'ad set'} ${w.object} (made by this write).` : `Put back ${Object.entries(before).map(([k, v]) => `${k} = ${v}`).join(', ')} on ${w.name || w.object}.`} Approved by ${w.by} at ${w.at.slice(0, 16).replace('T', ' ')} UTC.${warn}${input.reason ? `\nWhy: ${clip(input.reason, 300)}` : ''}`,
      patch: { write: w.id, object: w.object, params, act: w.act, brand: w.brand, level: w.level, name: w.name, summary: w.summary, reason: clip(input.reason, 300) } };
  },
  apply: async (env, p, h, ctx) => {
    await ensureTable(env);
    const w = await env.DB.prepare(`SELECT undone FROM p_meta_write WHERE id = ?1`).bind(p.write).first();
    if (w?.undone) return { error: 'Already undone.' };
    await gpost(d, env, p.object, p.params);
    const by = approver(ctx);
    await env.DB.prepare(`UPDATE p_meta_write SET undone = ?2 WHERE id = ?1`).bind(p.write, `${new Date().toISOString()} by ${by}`).run();
    await logChange(env, { ...p, id: p.object }, { summary: `Undone: ${p.summary}`, category: 'other', by, object: p.object, via: ctx?.via, note: `Undo of ${p.write}.` });
    return { ok: true, note: `Undone: ${p.summary}.` };
  },
});

/* ---------------- B2. more Meta hands (2026-10-17): bids, targeting, schedule, new campaign / ad set, ad copy ----------------
   Same rules as above (prep: brand, object, Manage; before -> after; p_meta_write; Change Log; meta_undo). New here:
   Meta checks each change first with execution_options validate_only, so a refusal shows on the card, never at Apply. */
const validate = async (d, env, path, params) => {
  try { await gpost(d, env, path, { ...params, execution_options: ['validate_only'] }); return null; }
  catch (e) { return `Meta would refuse this: ${e.message.replace(/^Meta said: /, '')}`; }
};
const BIDS = { lowest_cost: 'LOWEST_COST_WITHOUT_CAP', cost_cap: 'COST_CAP', bid_cap: 'LOWEST_COST_WITH_BID_CAP', min_roas: 'LOWEST_COST_WITH_MIN_ROAS' };
const BID_WORD = { LOWEST_COST_WITHOUT_CAP: 'highest volume (no cap)', COST_CAP: 'cost per result goal', LOWEST_COST_WITH_BID_CAP: 'bid cap', LOWEST_COST_WITH_MIN_ROAS: 'ROAS goal' };
const bidAction = d => ({
  name: 'meta_bid',
  description: 'Change how a Meta campaign (Advantage campaign budget) or ad set bids: strategy lowest_cost (highest volume), cost_cap (cost per result goal, dollars), bid_cap (dollars) or min_roas (ROAS goal as a multiple, 2.5 = 250%). The bid sits where the budget sits: the campaign for a CBO, the ad set otherwise.',
  input_schema: base({ strategy: { type: 'string', enum: Object.keys(BIDS) }, amount: { type: 'number', description: 'cost_cap / bid_cap: dollars.' }, roas: { type: 'number', description: 'min_roas: the floor as a multiple (2.5 = 250%).' } }, ['strategy']),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, input, ctx); if (r.error) return r;
    if (r.level === 'ad') return { error: 'Ads have no bid. Name the ad set or the campaign.' };
    const o = await gget(d, env, r.obj.id, { fields: `name,bid_strategy,${r.level === 'adset' ? 'bid_amount,bid_constraints,campaign{bid_strategy,daily_budget,lifetime_budget}' : 'daily_budget,lifetime_budget'}` });
    if (r.level === 'adset' && (+o.campaign?.daily_budget > 0 || +o.campaign?.lifetime_budget > 0)) return { error: `"${o.name}" is inside an Advantage campaign budget, so its campaign holds the bid strategy. Change the campaign.` };
    const to = BIDS[input.strategy];
    const after = { bid_strategy: to };
    if (to === 'COST_CAP' || to === 'LOWEST_COST_WITH_BID_CAP') { if (!(+input.amount > 0)) return { error: 'Give amount in dollars.' }; if (r.level === 'adset') after.bid_amount = String(Math.round(+input.amount * 100)); }
    if (to === 'LOWEST_COST_WITH_MIN_ROAS') { if (!(+input.roas > 0)) return { error: 'Give roas as a multiple (2.5 = 250%).' }; if (r.level === 'adset') after.bid_constraints = { roas_average_floor: Math.round(+input.roas * 10000) }; }
    if (r.level === 'campaign' && to !== 'LOWEST_COST_WITHOUT_CAP') return { error: `On an Advantage campaign budget the ${BID_WORD[to]} amount is set on each ad set; change the campaign strategy in Ads Manager, or name an ad set outside a campaign budget.` };
    const before = { bid_strategy: o.bid_strategy || null, ...(r.level === 'adset' ? { bid_amount: o.bid_amount != null ? String(o.bid_amount) : null, bid_constraints: o.bid_constraints || null } : {}) };
    if (before.bid_strategy === to && (!after.bid_amount || after.bid_amount === before.bid_amount) && (!after.bid_constraints || JSON.stringify(after.bid_constraints) === JSON.stringify(before.bid_constraints))) return { error: 'It already bids that way.' };
    const bad = await validate(d, env, r.obj.id, after); if (bad) return { error: bad };
    const show = (s, a, c) => `${BID_WORD[s] || s || 'unset'}${a ? ` ${money(+a, r.cur)}` : ''}${c?.roas_average_floor ? ` ${Math.round(c.roas_average_floor / 100)}%` : ''}`;
    const line = `${LEVEL_WORD[r.level]} "${o.name}" bidding ${show(before.bid_strategy, before.bid_amount, before.bid_constraints)} → ${show(to, after.bid_amount, after.bid_constraints)}`;
    const keep = Object.fromEntries(Object.keys(after).map(k => [k, before[k] ?? null]));
    return { summary: `${r.brand.name}: ${line}`, detail: `${LEVEL_WORD[r.level]} ${o.id} in ${r.actName}. A new bid goal sends it back into learning.\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_bid', input, ctx), before: keep, after, category: 'bid_strategy', logLine: `Bidding: ${line}`, done: 'Bidding changed.' } };
  },
  apply: (env, p, h, ctx) => applyUpdate(env, d, p, ctx),
});

async function audiencesByName(d, env, act, wants) {
  const list = await gall(d, env, `${act}/customaudiences`, { fields: 'id,name', limit: '200' }, 3).catch(() => []);
  const out = [], bad = [];
  for (const w0 of wants || []) {
    const w = String(w0).trim(), lw = w.toLowerCase();
    const hit = list.find(a => a.id === w) || list.filter(a => a.name.toLowerCase() === lw)[0] || (list.filter(a => a.name.toLowerCase().includes(lw)).length === 1 ? list.find(a => a.name.toLowerCase().includes(lw)) : null);
    if (hit) out.push({ id: hit.id, name: hit.name }); else bad.push(w);
  }
  return { out, bad };
}
const targetingAction = d => ({
  name: 'meta_targeting',
  description: 'Change an ad set\'s targeting in Meta, only the parts named: ages, gender, countries (the full new list), Advantage+ audience on or off, custom audiences to include or exclude (names or ids, added to what is there; remove_audiences takes them out). Read meta_read first; everything not named stays as it is.',
  input_schema: base({ age_min: { type: 'integer' }, age_max: { type: 'integer' }, gender: { type: 'string', enum: ['all', 'men', 'women'] }, countries: { type: 'array', items: { type: 'string' }, description: 'Two-letter codes: US, CA.' },
    advantage_audience: { type: 'boolean' }, include_audiences: { type: 'array', items: { type: 'string' } }, exclude_audiences: { type: 'array', items: { type: 'string' } }, remove_audiences: { type: 'array', items: { type: 'string' } } }),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, { ...input, level: 'adset' }, ctx, 'adset'); if (r.error) return r;
    const o = await gget(d, env, r.obj.id, { fields: 'name,targeting' });
    const cur = o.targeting || {};
    const t = JSON.parse(JSON.stringify(cur));
    const parts = [];
    if (input.age_min != null) { t.age_min = Math.max(18, Math.min(65, +input.age_min)); parts.push(`min age ${cur.age_min || 18} → ${t.age_min}`); }
    if (input.age_max != null) { t.age_max = Math.max(18, Math.min(65, +input.age_max)); parts.push(`max age ${cur.age_max || 65} → ${t.age_max}`); }
    if (input.gender) { if (input.gender === 'all') delete t.genders; else t.genders = [input.gender === 'men' ? 1 : 2]; parts.push(`gender → ${input.gender}`); }
    if (input.countries?.length) { const cs = input.countries.map(c => String(c).trim().toUpperCase()).filter(c => /^[A-Z]{2}$/.test(c)); if (!cs.length) return { error: 'countries are two-letter codes like US.' }; t.geo_locations = { ...(t.geo_locations || {}), countries: cs }; delete t.geo_locations.regions; delete t.geo_locations.cities; delete t.geo_locations.zips; parts.push(`countries → ${cs.join(', ')}`); }
    if (input.advantage_audience != null) { t.targeting_automation = { ...(t.targeting_automation || {}), advantage_audience: input.advantage_audience ? 1 : 0 }; parts.push(`Advantage+ audience ${input.advantage_audience ? 'on' : 'off'}`); }
    for (const [key, field, word] of [['include_audiences', 'custom_audiences', 'include'], ['exclude_audiences', 'excluded_custom_audiences', 'exclude']]) {
      if (!input[key]?.length) continue;
      const a = await audiencesByName(d, env, r.act, input[key]);
      if (a.bad.length) return { error: `No custom audience called ${a.bad.map(x => `"${x}"`).join(', ')} in ${r.actName}.` };
      const have = t[field] || [];
      t[field] = [...have, ...a.out.filter(x => !have.some(h0 => h0.id === x.id))];
      parts.push(`${word} ${a.out.map(x => x.name).join(', ')}`);
    }
    if (input.remove_audiences?.length) {
      const lw = input.remove_audiences.map(x => String(x).toLowerCase());
      for (const field of ['custom_audiences', 'excluded_custom_audiences']) if (t[field]) t[field] = t[field].filter(x => !lw.includes(String(x.id)) && !lw.some(w => String(x.name || '').toLowerCase().includes(w)));
      parts.push(`take out ${input.remove_audiences.join(', ')}`);
    }
    if (!parts.length) return { error: 'Name what to change.' };
    if (JSON.stringify(t) === JSON.stringify(cur)) return { error: 'Nothing would change.' };
    const bad = await validate(d, env, r.obj.id, { targeting: t }); if (bad) return { error: bad };
    const line = `ad set "${o.name}" targeting: ${parts.join('; ')}`;
    return { summary: `${r.brand.name}: ${line}`, detail: `Ad set ${o.id} in ${r.actName}. A targeting change sends it back into learning.\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_targeting', input, ctx), before: { targeting: cur }, after: { targeting: t }, category: 'targeting', logLine: `Targeting: ${line}`, done: 'Targeting changed.' } };
  },
  apply: (env, p, h, ctx) => applyUpdate(env, d, p, ctx),
});

/** "2026-10-31 23:59" in the account's zone, or a full ISO time. */
function metaTime(s, tz) {
  const v = String(s || '').trim();
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(v)) { const t = Date.parse(v); return isNaN(t) ? null : new Date(t); }
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?$/); if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], m[4] != null ? +m[4] : 23, m[5] != null ? +m[5] : 59);
  const off = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map(x => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - t; };
  let t = wall; for (let k = 0; k < 2; k++) t = wall - off(t);
  return new Date(t);
}
const scheduleAction = d => ({
  name: 'meta_schedule',
  description: 'Set when a Meta ad set (or a lifetime-budget campaign) starts and/or stops: end at a date and time (a sale ending Sunday night), or start later. Times are the brand\'s time zone unless a full ISO time is given; a date alone ends at 23:59.',
  input_schema: base({ start: { type: 'string', description: 'YYYY-MM-DD HH:MM or ISO.' }, end: { type: 'string', description: 'YYYY-MM-DD HH:MM or ISO.' } }),
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, input, ctx); if (r.error) return r;
    if (r.level === 'ad') return { error: 'Ads take their schedule from the ad set. Name the ad set.' };
    const field = r.level === 'campaign' ? ['start_time', 'stop_time'] : ['start_time', 'end_time'];
    const o = await gget(d, env, r.obj.id, { fields: `name,${field.join(',')}` });
    const tz = r.brand.tz || 'America/Chicago';
    const before = {}, after = {}, parts = [];
    for (const [k, v, word] of [[field[0], input.start, 'starts'], [field[1], input.end, 'ends']]) {
      if (!v) continue;
      const t = metaTime(v, tz); if (!t) return { error: `${word}: give YYYY-MM-DD HH:MM or a full ISO time.` };
      if (word === 'ends' && t.getTime() < Date.now() + 10 * 60e3) return { error: 'The end must be at least 10 minutes from now. To stop it now, pause it.' };
      before[k] = o[k] || '0'; after[k] = t.toISOString();   /* '0' = not set (and what undo sends to clear it) */
      parts.push(`${word} ${t.toLocaleString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}`);
    }
    if (!parts.length) return { error: 'Give start, end or both.' };
    const bad = await validate(d, env, r.obj.id, after); if (bad) return { error: bad };
    const line = `${LEVEL_WORD[r.level]} "${o.name}" ${parts.join(', ')}`;
    return { summary: `${r.brand.name}: ${line}`, detail: `${Object.keys(before).map(k => `${k.replace('_', ' ')} was ${before[k] === '0' ? 'not set' : before[k]}`).join('; ')}.\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_schedule', input, ctx), before, after, category: 'other', logLine: `Schedule: ${line}`, done: 'Schedule set.' } };
  },
  apply: (env, p, h, ctx) => applyUpdate(env, d, p, ctx),
});

const OBJECTIVES = ['OUTCOME_SALES', 'OUTCOME_TRAFFIC', 'OUTCOME_ENGAGEMENT', 'OUTCOME_LEADS', 'OUTCOME_AWARENESS', 'OUTCOME_APP_PROMOTION'];
async function accountFor(env, d, brand, want) {
  const metas = await metaActs(env, brand.act_id);
  if (!metas.length) return { error: `${brand.name} has no Meta ad account connected in Locus.` };
  const m = want ? metas.find(x => x.act === want || x.act === `act_${String(want).replace(/^act_/, '')}` || String(x.name).toLowerCase().includes(String(want).toLowerCase())) : metas[0];
  if (!m) return { error: `${want} is not one of ${brand.name}'s ad accounts (${metas.map(x => x.name).join(', ')}).` };
  const can = await metaCan(env, m.act, d, m.name);
  return can.can ? m : { error: can.fix };
}
const createCampaignAction = d => ({
  name: 'meta_create_campaign',
  description: 'Make a new Meta campaign, PAUSED: name, objective (sales by default), and a daily budget in dollars for an Advantage campaign budget (omit it and the ad sets carry the budgets). Then add ad sets with meta_create_adset or meta_duplicate_adset. Undo archives it.',
  input_schema: { type: 'object', properties: { brand: { type: 'string' }, account: { type: 'string', description: 'The ad account when the brand has several.' }, name: { type: 'string' }, objective: { type: 'string', enum: OBJECTIVES }, daily_budget: { type: 'number' }, reason: REASON }, required: ['brand', 'name', 'reason'] },
  propose: async (env, input, h, ctx) => {
    const brand = await brandOf(env, d, input.brand, ctx); if (!brand) return { error: `Which brand? No brand called "${input.brand || ''}".` };
    const m = await accountFor(env, d, brand, input.account); if (m.error) return m;
    const name = clip(String(input.name || '').trim(), 300); if (!name) return { error: 'Give the campaign a name.' };
    const objective = OBJECTIVES.includes(input.objective) ? input.objective : 'OUTCOME_SALES';
    const params = { name, objective, status: 'PAUSED', special_ad_categories: [], ...(input.daily_budget > 0 ? { daily_budget: String(Math.round(input.daily_budget * 100)), bid_strategy: 'LOWEST_COST_WITHOUT_CAP' } : { is_adset_budget_sharing_enabled: false }) };
    const bad = await validate(d, env, `${m.act}/campaigns`, params); if (bad) return { error: bad };
    const cur = brand.currency || 'USD';
    return { summary: `${brand.name}: new campaign "${name}" (PAUSED)`, detail: `${objective.replace('OUTCOME_', '').toLowerCase()} · ${input.daily_budget > 0 ? `Advantage campaign budget ${money(Math.round(input.daily_budget * 100), cur)}/day` : 'budgets on the ad sets'} · in ${m.name}.\nWhy: ${clip(input.reason, 300)}`,
      patch: { action: 'meta_create_campaign', act: m.act, brand: brand.act_id, level: 'campaign', name, params, reason: clip(input.reason, 300), proposer: ctx?.who || null } };
  },
  apply: async (env, p, h, ctx) => {
    const c = await gpost(d, env, `${p.act}/campaigns`, p.params);
    const wid = await record(env, { ...p, id: c.id }, ctx, { before: null, after: { created: c.id }, object: c.id, summary: `New campaign "${p.name}" (PAUSED)`, category: 'new_campaign' });
    return { ok: true, write: wid, created: c.id, note: `Campaign "${p.name}" made (${c.id}), paused. Logged (undo: ${wid}).` };
  },
});
const OPT = ['OFFSITE_CONVERSIONS', 'VALUE', 'LINK_CLICKS', 'LANDING_PAGE_VIEWS', 'REACH', 'IMPRESSIONS', 'THRUPLAY', 'POST_ENGAGEMENT'];
const createAdsetAction = d => ({
  name: 'meta_create_adset',
  description: 'Make a new ad set in a Meta campaign, PAUSED: name, daily budget (only when the campaign has no Advantage campaign budget), optimisation (default: what the campaign\'s other ad sets use), and targeting copied from another ad set (like) or set by countries and ages. The pixel and conversion event come from the ad sets already running. Add ads with meta_create_ad. To copy a set WITH its ads use meta_duplicate_adset instead.',
  input_schema: { type: 'object', properties: { brand: { type: 'string' }, campaign: { type: 'string', description: 'The campaign id or exact name.' }, name: { type: 'string' }, daily_budget: { type: 'number' },
    optimization: { type: 'string', enum: OPT }, like: { type: 'string', description: 'An ad set whose targeting, pixel and event to copy (id or name).' }, countries: { type: 'array', items: { type: 'string' } }, age_min: { type: 'integer' }, age_max: { type: 'integer' }, start: { type: 'string', description: 'Launch later: YYYY-MM-DD HH:MM in the brand time zone, or ISO. Meta cannot move a start once the set exists.' }, reason: REASON }, required: ['brand', 'campaign', 'name', 'reason'] },
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, { ...input, target: input.campaign, level: 'campaign' }, ctx, 'campaign'); if (r.error) return r;
    const camp = r.obj, cbo = +camp.daily_budget > 0 || +camp.lifetime_budget > 0;
    if (!cbo && !(input.daily_budget > 0)) return { error: `"${camp.name}" has no campaign budget, so the new ad set needs daily_budget.` };
    if (cbo && input.daily_budget > 0) return { error: `"${camp.name}" runs an Advantage campaign budget; its ad sets carry no budget. Leave daily_budget out (meta_min_spend sets a minimum).` };
    let like = null;
    if (input.like) { const f = await findObject(env, d, r.brand, input.like, 'adset'); if (f.error) return f; like = await gget(d, env, f.obj.id, { fields: 'name,targeting,promoted_object,optimization_goal,billing_event,attribution_spec' }); }
    else {
      const sib = await gall(d, env, `${camp.id}/adsets`, { fields: 'name,targeting,promoted_object,optimization_goal,billing_event,attribution_spec', limit: '5' }, 1).catch(() => []);
      like = sib[0] || (await gall(d, env, `${r.act}/adsets`, { fields: 'name,targeting,promoted_object,optimization_goal,billing_event,attribution_spec', limit: '5', filtering: [{ field: 'effective_status', operator: 'IN', value: ['ACTIVE'] }] }, 1).catch(() => []))[0] || null;
    }
    const targeting = like?.targeting ? JSON.parse(JSON.stringify(like.targeting)) : { geo_locations: { countries: ['US'] }, age_min: 18, age_max: 65 };
    if (input.countries?.length) targeting.geo_locations = { countries: input.countries.map(c => String(c).toUpperCase()).filter(c => /^[A-Z]{2}$/.test(c)) };
    if (input.age_min) targeting.age_min = +input.age_min;
    if (input.age_max) targeting.age_max = +input.age_max;
    const optimization = OPT.includes(input.optimization) ? input.optimization : like?.optimization_goal || 'OFFSITE_CONVERSIONS';
    if (/OFFSITE_CONVERSIONS|VALUE/.test(optimization) && !like?.promoted_object) return { error: 'No running ad set to copy the pixel and conversion event from. Give like: an ad set that optimises for purchases.' };
    const name = clip(String(input.name || '').trim(), 300); if (!name) return { error: 'Give the ad set a name.' };
    const start = input.start ? metaTime(input.start, r.brand.tz || 'America/Chicago') : null;
    if (input.start && !start) return { error: 'start: give YYYY-MM-DD HH:MM or a full ISO time.' };
    const params = { name, campaign_id: camp.id, status: 'PAUSED', optimization_goal: optimization, billing_event: like?.billing_event || 'IMPRESSIONS', targeting,
      ...(like?.promoted_object ? { promoted_object: like.promoted_object } : {}), ...(like?.attribution_spec ? { attribution_spec: like.attribution_spec } : {}),
      ...(!cbo ? { daily_budget: String(Math.round(input.daily_budget * 100)), bid_strategy: 'LOWEST_COST_WITHOUT_CAP' } : {}), ...(start ? { start_time: start.toISOString() } : {}) };
    const bad = await validate(d, env, `${r.act}/adsets`, params); if (bad) return { error: bad };
    const ts = targetingSummary(targeting);
    return { summary: `${r.brand.name}: new ad set "${name}" in "${camp.name}" (PAUSED)`,
      detail: `${!cbo ? `${money(Math.round(input.daily_budget * 100), r.cur)}/day` : 'Campaign budget'} · optimises for ${optimization.toLowerCase().replace(/_/g, ' ')} · ${ts.where || 'everywhere'}, ${ts.ages || '18-65'}${start ? ` · starts ${start.toISOString()}` : ''}${like ? ` · targeting, pixel and event from "${like.name}"` : ''}.\nWhy: ${clip(input.reason, 300)}`,
      patch: { action: 'meta_create_adset', act: r.act, brand: r.brand.act_id, level: 'adset', name, params, campaign: camp.name, reason: clip(input.reason, 300), proposer: ctx?.who || null } };
  },
  apply: async (env, p, h, ctx) => {
    const s = await gpost(d, env, `${p.act}/adsets`, p.params);
    const wid = await record(env, { ...p, id: s.id }, ctx, { before: null, after: { created: s.id }, object: s.id, summary: `New ad set "${p.name}" in "${p.campaign}" (PAUSED)`, category: 'new_adset' });
    return { ok: true, write: wid, created: s.id, note: `Ad set "${p.name}" made (${s.id}), paused. Add ads with meta_create_ad. Logged (undo: ${wid}).` };
  },
});
const adCopyAction = d => ({
  name: 'meta_ad_copy',
  description: 'Change the words or link of a live Meta ad: primary text, headline, description, landing page or button. Meta cannot edit a creative, so a copy of the creative is made with the new words and the ad switches to it (same image or video, same page). Ads built from several options (dynamic / Advantage+ creative) or from an existing post are refused: change those in Ads Manager. A creative change sends the ad back through review.',
  input_schema: { type: 'object', properties: { brand: { type: 'string' }, target: { type: 'string', description: 'The ad, exact name or id.' }, primary_text: { type: 'string' }, headline: { type: 'string' }, description: { type: 'string' }, link: { type: 'string' }, cta: { type: 'string', enum: CTAS }, reason: REASON }, required: ['brand', 'target', 'reason'] },
  propose: async (env, input, h, ctx) => {
    const r = await prep(env, d, { ...input, level: 'ad' }, ctx, 'ad'); if (r.error) return r;
    const ad = await gget(d, env, r.obj.id, { fields: 'name,creative{id,name,url_tags,object_story_spec,asset_feed_spec,effective_object_story_id,object_story_id}' });
    const c = ad.creative || {};
    /* 2026-11-05: keep the tracking tags on the copy (Triple Whale tw_adid + UTMs); an untagged creative gets the standard set. */
    const tags = { url_tags: c.url_tags || TW_URL_TAGS };
    const s = c.object_story_spec;
    if (input.link && !/^https:\/\//.test(input.link)) return { error: 'link must be a full https:// address.' };
    const was = {}, now = {};
    /* 2026-11-02: a creative built from several options (asset_feed_spec: feed + story images, several bodies) is copied
       with the same assets; each text kind is replaced whole (one option) when given, and every link_urls entry takes
       the new page. The BFCM loader made every season ad this way. */
    const afsReal = c.asset_feed_spec && ['images', 'videos', 'bodies', 'titles', 'link_urls'].some(k => Array.isArray(c.asset_feed_spec[k]) && c.asset_feed_spec[k].length);
    if (afsReal) {
      const A = JSON.parse(JSON.stringify(c.asset_feed_spec));
      const one = (k, v, word, field = 'text') => { if (v == null || v === '') return; was[word] = A[k]?.[0]?.[field] ?? ''; A[k] = [{ [field]: v }]; now[word] = v; };
      one('bodies', input.primary_text, 'primary text'); one('titles', input.headline, 'headline'); one('descriptions', input.description, 'description');
      if (input.link) { was.link = A.link_urls?.[0]?.website_url ?? ''; A.link_urls = (A.link_urls?.length ? A.link_urls : [{}]).map(l => ({ ...l, website_url: input.link, ...(l.display_url ? { display_url: input.link } : {}) })); now.link = input.link; }
      if (input.cta) { was.button = A.call_to_action_types?.[0] || ''; A.call_to_action_types = [input.cta]; now.button = input.cta; }
      if (!Object.keys(now).length) return { error: 'Give the new primary text, headline, description, link or button.' };
      const story = { page_id: s?.page_id, ...(s?.instagram_user_id ? { instagram_user_id: s.instagram_user_id } : {}), ...(s?.instagram_actor_id ? { instagram_actor_id: s.instagram_actor_id } : {}) };
      if (!story.page_id) return { error: `"${ad.name}": its creative names no page, so a copy cannot be made here.` };
      const params = { name: clip(`${c.name || ad.name} (copy edit ${new Date().toISOString().slice(0, 10)})`, 300), object_story_spec: story, asset_feed_spec: A, ...tags };
      const bad = await validate(d, env, `${r.act}/adcreatives`, params); if (bad) return { refused: bad, afs: c.asset_feed_spec, story: s, summary: 'refused', detail: bad, patch: { ...common(r, 'meta_ad_copy', input, ctx), old: c.id, params, lines: [], logLine: '' } };
      const lines = Object.keys(now).map(k => `${k}: "${clip(was[k], 160)}" → "${clip(now[k], 160)}"`);
      return { summary: `${r.brand.name}: new words on ad "${ad.name}"`, detail: `${lines.join('\n')}\nThe ad switches to a copy of its creative (same images, every placement) with these words; it goes back through review.\nWhy: ${clip(input.reason, 300)}`,
        patch: { ...common(r, 'meta_ad_copy', input, ctx), old: c.id, params, lines, logLine: `New words on ad "${ad.name}": ${lines.join('; ')}` } };
    }
    if (!s || !(s.link_data || s.video_data)) return { error: `"${ad.name}" runs an existing post${c.object_story_id ? ` (${c.object_story_id})` : ''}, so its words live on the post. Change them on the page, or make a new ad.` };
    const spec = JSON.parse(JSON.stringify(s));
    const set = (obj, k, v, word) => { if (v == null || v === '') return; was[word] = obj[k] ?? ''; obj[k] = v; now[word] = v; };
    if (spec.link_data) {
      const L = spec.link_data;
      set(L, 'message', input.primary_text, 'primary text'); set(L, 'name', input.headline, 'headline'); set(L, 'description', input.description, 'description');
      if (input.link) { set(L, 'link', input.link, 'link'); if (L.call_to_action?.value) L.call_to_action.value.link = input.link; }
      if (input.cta) { was.button = L.call_to_action?.type || ''; L.call_to_action = { type: input.cta, value: { link: L.link } }; now.button = input.cta; }
      delete L.image_url; if (L.picture && L.image_hash) delete L.picture;
    } else {
      const V = spec.video_data;
      set(V, 'message', input.primary_text, 'primary text'); set(V, 'title', input.headline, 'headline'); set(V, 'link_description', input.description, 'description');
      if (input.link || input.cta) { was.button = `${V.call_to_action?.type || ''} ${V.call_to_action?.value?.link || ''}`.trim(); V.call_to_action = { type: input.cta || V.call_to_action?.type || 'SHOP_NOW', value: { ...(V.call_to_action?.value || {}), link: input.link || V.call_to_action?.value?.link } }; now.button = `${V.call_to_action.type} ${V.call_to_action.value.link}`; }
      if (V.image_hash && V.image_url) delete V.image_url;
    }
    if (!Object.keys(now).length) return { error: 'Give the new primary text, headline, description, link or button.' };
    const params = { name: clip(`${c.name || ad.name} (copy edit ${new Date().toISOString().slice(0, 10)})`, 300), object_story_spec: spec, ...(c.asset_feed_spec && !afsReal ? { asset_feed_spec: c.asset_feed_spec } : {}), ...tags };
    const bad = await validate(d, env, `${r.act}/adcreatives`, params); if (bad) return { error: bad };
    const lines = Object.keys(now).map(k => `${k}: "${clip(was[k], 160)}" → "${clip(now[k], 160)}"`);
    return { summary: `${r.brand.name}: new words on ad "${ad.name}"`, detail: `${lines.join('\n')}\nThe ad switches to a copy of its creative with these words; it goes back through review.\nWhy: ${clip(input.reason, 300)}`,
      patch: { ...common(r, 'meta_ad_copy', input, ctx), old: c.id, params, lines, logLine: `New words on ad "${ad.name}": ${lines.join('; ')}` } };
  },
  apply: async (env, p, h, ctx) => {
    const now = await gget(d, env, p.id, { fields: 'creative{id}' });
    if (now.creative?.id !== p.old) return { error: `"${p.name}" changed creative since this card was made. Nothing was written; ask again.` };
    const cr = await gpost(d, env, `${p.act}/adcreatives`, p.params);
    await gpost(d, env, p.id, { creative: { creative_id: cr.id } });
    const wid = await record(env, p, ctx, { before: { creative: { creative_id: p.old } }, after: { creative: { creative_id: cr.id } }, summary: p.logLine, category: 'creative' });
    return { ok: true, write: wid, note: `Ad "${p.name}" now runs the new words (creative ${cr.id}); Meta reviews it again. Logged (undo: ${wid}).` };
  },
});

/* ---------------- E. meta_read (a tool, reads only) ---------------- */
const LIVE = ['ACTIVE', 'IN_PROCESS', 'WITH_ISSUES', 'PENDING_REVIEW', 'PREAPPROVED'];
function targetingSummary(t) {
  if (!t) return null;
  const g = t.geo_locations || {};
  const out = {
    ages: t.age_min || t.age_max ? `${t.age_min || 18}-${t.age_max || 65}` : undefined,
    genders: t.genders?.length ? (t.genders.includes(1) && t.genders.includes(2) ? 'all' : t.genders.includes(1) ? 'men' : 'women') : 'all',
    where: [...(g.countries || []), ...(g.regions || []).map(r => r.name), ...(g.cities || []).map(c => c.name)].slice(0, 8).join(', ') || undefined,
    audiences: (t.custom_audiences || []).map(a => a.name || a.id).slice(0, 6),
    excluded: (t.excluded_custom_audiences || []).map(a => a.name || a.id).slice(0, 6),
    interests: (t.flexible_spec || []).flatMap(f => (f.interests || []).map(i => i.name)).slice(0, 8),
    advantage_audience: t.targeting_automation?.advantage_audience === 1 ? true : undefined,
    placements: t.publisher_platforms ? t.publisher_platforms.join(', ') : 'Advantage+ placements',
  };
  for (const k of Object.keys(out)) if (out[k] === undefined || (Array.isArray(out[k]) && !out[k].length)) delete out[k];
  return out;
}
export function metaTools(d) {
  return [{
    def: { name: 'meta_read',
      description: 'Read a brand\'s Meta ad account LIVE from Meta: every campaign and ad set with status, budget (dollars), bid strategy, optimisation, minimum / cap and a targeting summary; ads (with creative ids) when asked or for one ad set. Read this BEFORE proposing any Meta change, so the card names the right thing with the right numbers. Performance numbers are not here: use the views and query_locus for those (Triple Whale attributed).',
      input_schema: { type: 'object', properties: {
        brand: { type: 'string' }, status: { type: 'string', enum: ['live', 'all'], description: 'live (default) = delivering or about to; all = paused too.' },
        campaign: { type: 'string', description: 'Only this campaign (words in its name, or its id).' },
        adset: { type: 'string', description: 'Only this ad set, with its ads.' }, ads: { type: 'boolean', description: 'Include the ads under every ad set listed.' } } } },
    run: async (env, input, ctx) => {
      const brand = await brandOf(env, d, input.brand, ctx);
      if (!brand) return { is_error: true, text: 'Which brand?' };
      const metas = await metaActs(env, brand.act_id);
      if (!metas.length) return { is_error: true, text: `${brand.name} has no Meta ad account connected.` };
      const cur = brand.currency || 'USD';
      const live = input.status !== 'all';
      const eff = live ? [{ field: 'effective_status', operator: 'IN', value: LIVE }] : null;
      const m$ = c => +c > 0 ? money(+c, cur) : undefined;
      const accounts = [];
      for (const m of metas) {
        try {
          const camps = await gall(d, env, `${m.act}/campaigns`, { fields: LEVELS.campaign.fields, limit: '100', ...(eff ? { filtering: eff } : {}) }, 3);
          const sets = await gall(d, env, `${m.act}/adsets`, { fields: LEVELS.adset.fields.replace('campaign{id,name,daily_budget,lifetime_budget},', '') + ',targeting', limit: '100', ...(eff ? { filtering: eff } : {}) }, 3);
          const cw = String(input.campaign || '').toLowerCase(), sw = String(input.adset || '').toLowerCase();
          const campsF = camps.filter(c => !cw || c.id === input.campaign || String(c.name).toLowerCase().includes(cw));
          const setsF = sets.filter(s => (!cw || campsF.some(c => c.id === s.campaign_id)) && (!sw || s.id === input.adset || String(s.name).toLowerCase().includes(sw)));
          let ads = [];
          if (input.ads || input.adset) {
            const ids = setsF.map(s => s.id).slice(0, 50);
            if (ids.length) ads = await gall(d, env, `${m.act}/ads`, { fields: 'id,name,adset_id,status,effective_status,creative{id,name}', limit: '100',
              filtering: [{ field: 'adset.id', operator: 'IN', value: ids }, ...(eff || [])] }, 3);
          }
          accounts.push({ ad_account: m.act, name: m.name, campaigns: campsF.map(c => ({
            id: c.id, name: c.name, status: c.effective_status || c.status, objective: c.objective, bid_strategy: c.bid_strategy,
            budget: m$(c.daily_budget) ? `${m$(c.daily_budget)}/day (campaign budget)` : m$(c.lifetime_budget) ? `${m$(c.lifetime_budget)} lifetime (campaign budget)` : 'set on the ad sets',
            adsets: setsF.filter(s => s.campaign_id === c.id).map(s => ({
              id: s.id, name: s.name, status: s.effective_status || s.status,
              budget: m$(s.daily_budget) ? `${m$(s.daily_budget)}/day` : m$(s.lifetime_budget) ? `${m$(s.lifetime_budget)} lifetime` : undefined,
              min_per_day: m$(s.daily_min_spend_target), cap_per_day: m$(s.daily_spend_cap), bid_strategy: s.bid_strategy, optimisation: s.optimization_goal,
              targeting: targetingSummary(s.targeting),
              ads: ads.length ? ads.filter(a => a.adset_id === s.id).map(a => ({ id: a.id, name: a.name, status: a.effective_status || a.status, creative: a.creative?.id })) : undefined,
            })),
          })) });
        } catch (e) { accounts.push({ ad_account: m.act, name: m.name, error: e.message }); }
      }
      const s = JSON.stringify({ brand: brand.name, currency: cur, read: new Date().toISOString(), showing: live ? 'live only (status all for paused)' : 'everything not deleted', accounts });
      return { text: s.length > 20000 ? s.slice(0, 20000) + '... (trimmed: narrow it with campaign or adset)' : s };
    },
  }];
}

/* ---------------- C. Asana ---------------- */
const asanaDoc = async (env, act) => parse((await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'asana'`).bind(act).first().catch(() => null))?.data_json, null);
async function asanaUserByName(env, doc, name) {
  if (!name || !doc?.workspace) return null;
  const list = await asanaAll(env, `/users?workspace=${doc.workspace}&opt_fields=name,email`).catch(() => []);
  const w = String(name).toLowerCase().trim();
  return (list || []).find(u => String(u.name || '').toLowerCase() === w) || (list || []).find(u => String(u.name || '').toLowerCase().startsWith(w)) || null;
}
/** A task by gid, Asana link, brief number or words in its name (open tasks of the brand's project). */
async function findTask(env, d, input, ctx) {
  const t = String(input.task || '').trim();
  const gid = /^\d{10,}$/.test(t) ? t : (t.match(/app\.asana\.com\/\S*?(\d{10,})(?:\/f)?\/?(?:\?|$)/) || t.match(/task\/(\d{10,})/) || [])[1];
  if (gid) return { task: await asana(env, `/tasks/${gid}?opt_fields=name,completed,permalink_url,assignee.name,projects.name`) };
  const brand = await brandOf(env, d, input.brand, ctx);
  if (!brand) return { error: 'Which brand? (or give the task link)' };
  const doc = await asanaDoc(env, brand.act_id);
  if (!doc?.project_gid) return { error: `${brand.name} is not connected to Asana yet (Locus, Brand tab, Brand info).` };
  const list = await asanaAll(env, `/tasks?project=${doc.project_gid}&completed_since=now&opt_fields=name,permalink_url,completed`).catch(() => []);
  const num = /^\d{1,5}$/.test(t) ? +t : null;
  const hits = num != null ? list.filter(x => parseInt(numOf(x.name), 10) === num) : list.filter(x => String(x.name).toLowerCase().includes(t.toLowerCase()));
  if (hits.length !== 1) return { error: hits.length ? `"${t}" matches ${hits.length} open tasks: ${hits.slice(0, 6).map(x => x.name).join('; ')}. Give the link.` : `No open task in ${brand.name}'s project matches "${t}".` };
  return { task: hits[0] };
}
export function asanaActions(d) {
  return [
    { name: 'asana_task',
      description: 'Make a task in a brand\'s Asana project (a to-do for the team: fix a page, send footage, check a test). For creative briefs use create_brief instead. Section by name (default the project\'s first), assignee by first name, due date.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, name: { type: 'string' }, notes: { type: 'string' }, section: { type: 'string' }, assignee: { type: 'string' }, due: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['brand', 'name'] },
      propose: async (env, i, h, ctx) => {
        const brand = await brandOf(env, d, i.brand, ctx); if (!brand) return { error: `No brand called "${i.brand}".` };
        const doc = await asanaDoc(env, brand.act_id);
        if (!doc?.project_gid) return { error: `${brand.name} is not connected to Asana yet (Locus, Brand tab, Brand info).` };
        const secs = await asana(env, `/projects/${doc.project_gid}/sections?opt_fields=name`).catch(() => []);
        const sec = i.section ? (secs || []).find(s => String(s.name).toLowerCase().includes(String(i.section).toLowerCase())) : null;
        if (i.section && !sec) return { error: `No section like "${i.section}". Sections: ${(secs || []).map(s => s.name).join(', ')}.` };
        const user = i.assignee ? await asanaUserByName(env, doc, i.assignee) : null;
        if (i.assignee && !user) return { error: `No Asana user called "${i.assignee}".` };
        if (i.due && !/^\d{4}-\d{2}-\d{2}$/.test(i.due)) return { error: 'due is YYYY-MM-DD.' };
        const name = clip(i.name, 200);
        return { summary: `${brand.name}: Asana task "${name}"`, detail: `${sec ? sec.name : 'First section'}${user ? `, assigned to ${user.name}` : ''}${i.due ? `, due ${i.due}` : ''}.${i.notes ? `\n${clip(i.notes, 600)}` : ''}`,
          patch: { project_gid: doc.project_gid, section_gid: sec?.gid || null, name, notes: clip(i.notes, 6000) || '', assignee: user?.gid || null, due: i.due || null } };
      },
      apply: async (env, p) => {
        const t = await asana(env, '/tasks?opt_fields=name,permalink_url', { method: 'POST', body: { name: p.name, projects: [p.project_gid], notes: p.notes, ...(p.assignee ? { assignee: p.assignee } : {}), ...(p.due ? { due_on: p.due } : {}) } });
        if (p.section_gid) await asana(env, `/sections/${p.section_gid}/addTask`, { method: 'POST', body: { task: t.gid } }).catch(() => {});
        return { ok: true, note: `Task made: ${t.permalink_url || t.gid}` };
      } },
    { name: 'asana_comment',
      description: 'Comment on an Asana task (by link, brief number or words in its name): a result, a decision, a nudge. Plain words; it is posted under the Asana account the worker holds.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, task: { type: 'string' }, text: { type: 'string' } }, required: ['task', 'text'] },
      propose: async (env, i, h, ctx) => {
        const f = await findTask(env, d, i, ctx); if (f.error) return f;
        return { summary: `Comment on "${clip(f.task.name, 80)}"`, detail: clip(i.text, 1000), patch: { gid: f.task.gid, url: f.task.permalink_url, text: clip(i.text, 8000) } };
      },
      apply: async (env, p) => { await asana(env, `/tasks/${p.gid}/stories`, { method: 'POST', body: { text: p.text } }); return { ok: true, note: `Commented${p.url ? `: ${p.url}` : '.'}` }; } },
    { name: 'asana_complete',
      description: 'Mark an Asana task complete (by link, brief number or words in its name).',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, task: { type: 'string' } }, required: ['task'] },
      propose: async (env, i, h, ctx) => {
        const f = await findTask(env, d, i, ctx); if (f.error) return f;
        if (f.task.completed) return { error: `"${f.task.name}" is already complete.` };
        return { summary: `Complete "${clip(f.task.name, 80)}"`, detail: f.task.permalink_url || f.task.gid, patch: { gid: f.task.gid, url: f.task.permalink_url, name: f.task.name } };
      },
      apply: async (env, p) => { await asana(env, `/tasks/${p.gid}`, { method: 'PUT', body: { completed: true } }); return { ok: true, note: `Completed: ${p.name}` }; } },
    /* 2026-10-17: everything else on a task, recorded with its before-state so undo_change can put it back. */
    { name: 'asana_update',
      description: 'Change an Asana task (by link, brief number or words in its name): rename it, add to or replace its notes, reassign it (first name), move its due date, move it to another section of the brand\'s project, or reopen it (complete: false). Only the parts named change.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, task: { type: 'string' }, name: { type: 'string' }, notes_append: { type: 'string', description: 'A line added at the end of the description.' }, notes: { type: 'string', description: 'Replaces the whole description (rarely).' },
        assignee: { type: 'string', description: 'First name, or "nobody".' }, due: { type: 'string', description: 'YYYY-MM-DD, or "none".' }, section: { type: 'string' }, complete: { type: 'boolean' }, reason: { type: 'string' } }, required: ['task'] },
      propose: async (env, i, h, ctx) => {
        const f = await findTask(env, d, i, ctx); if (f.error) return f;
        const t = await asana(env, `/tasks/${f.task.gid}?opt_fields=name,notes,completed,due_on,permalink_url,assignee.name,memberships.project.gid,memberships.section.gid,memberships.section.name,workspace.gid`);
        const body = {}, before = {}, lines = [];
        if (i.name && i.name !== t.name) { body.name = clip(i.name, 300); before.name = t.name; lines.push(`name "${clip(t.name, 60)}" → "${clip(body.name, 60)}"`); }
        if (i.notes != null) { body.notes = clip(i.notes, 20000); before.notes = t.notes || ''; lines.push('description replaced'); }
        else if (i.notes_append) { body.notes = `${t.notes || ''}${t.notes ? '\n\n' : ''}${clip(i.notes_append, 4000)}`; before.notes = t.notes || ''; lines.push(`description + "${clip(i.notes_append, 80)}"`); }
        if (i.assignee) {
          if (/^(nobody|none|unassign)/i.test(i.assignee)) { body.assignee = null; lines.push(`unassigned (was ${t.assignee?.name || 'nobody'})`); }
          else {
            const u = await asanaUserByName(env, { workspace: t.workspace?.gid }, i.assignee);
            if (!u) return { error: `No Asana user called "${i.assignee}".` };
            body.assignee = u.gid; lines.push(`assignee ${t.assignee?.name || 'nobody'} → ${u.name}`);
          }
          before.assignee = t.assignee?.gid || null;
        }
        if (i.due) {
          if (/^none$/i.test(i.due)) body.due_on = null; else if (/^\d{4}-\d{2}-\d{2}$/.test(i.due)) body.due_on = i.due; else return { error: 'due is YYYY-MM-DD or "none".' };
          before.due_on = t.due_on || null; lines.push(`due ${t.due_on || 'none'} → ${body.due_on || 'none'}`);
        }
        if (i.complete != null && !!i.complete !== !!t.completed) { body.completed = !!i.complete; before.completed = !!t.completed; lines.push(i.complete ? 'marked complete' : 'reopened'); }
        let section = null;
        if (i.section) {
          const mem = (t.memberships || []).find(m => m.project?.gid) || null;
          if (!mem) return { error: 'That task is in no project, so it has no sections.' };
          const secs = await asana(env, `/projects/${mem.project.gid}/sections?opt_fields=name`).catch(() => []);
          section = (secs || []).find(s => String(s.name).toLowerCase() === String(i.section).toLowerCase()) || (secs || []).find(s => String(s.name).toLowerCase().includes(String(i.section).toLowerCase()));
          if (!section) return { error: `No section like "${i.section}". Sections: ${(secs || []).map(s => s.name).join(', ')}.` };
          if (section.gid === mem.section?.gid) section = null;
          else { before.section = mem.section?.gid || null; lines.push(`section ${mem.section?.name || 'none'} → ${section.name}`); }
        }
        if (!lines.length) return { error: 'Nothing would change.' };
        return { summary: `Asana "${clip(t.name, 70)}": ${lines.join('; ')}`, detail: t.permalink_url || '', patch: { gid: t.gid, name: t.name, url: t.permalink_url, body, section: section?.gid || null, before, lines, brand: (await brandOf(env, d, i.brand, ctx).catch(() => null))?.act_id || null, reason: clip(i.reason, 300) || null } };
      },
      apply: async (env, p, h, ctx) => {
        if (Object.keys(p.body).length) await asana(env, `/tasks/${p.gid}`, { method: 'PUT', body: p.body });
        if (p.section) await asana(env, `/sections/${p.section}/addTask`, { method: 'POST', body: { task: p.gid } });
        const id = await recordWrite(env, { platform: 'asana', brand: p.brand, object: p.gid, name: p.name, action: 'asana_update', before: p.before, after: { ...p.body, ...(p.section ? { section: p.section } : {}) },
          undo: { gid: p.gid, before: p.before }, summary: `Asana "${clip(p.name, 70)}": ${p.lines.join('; ')}`, reason: p.reason, category: 'other', objectType: 'ASANA_TASK', ctx });
        return { ok: true, note: doneNote(`Updated${p.url ? `: ${p.url}` : '.'}`, id) };
      } },
  ];
}
registerUndo('asana', async (env, d, row, u) => {
  const { section, ...rest } = u.before || {};
  if (Object.keys(rest).length) await asana(env, `/tasks/${u.gid}`, { method: 'PUT', body: rest });
  if (section) await asana(env, `/sections/${section}/addTask`, { method: 'POST', body: { task: u.gid } });
  return { ok: true, note: `Undone: ${row.summary}.` };
});

/* ---------------- D. Google Drive (as Cole, through the service account's delegation) ---------------- */
const driveIdOf = s => { const t = String(s || '').trim(); return (t.match(/\/folders\/([\w-]{10,})/) || t.match(/\/d\/([\w-]{10,})/) || t.match(/[?&]id=([\w-]{10,})/) || (/^[\w-]{10,}$/.test(t) ? [0, t] : []))[1] || null; };
async function brandFolder(env, brandId) {
  const c = await env.DB.prepare(`SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'drive' LIMIT 1`).bind(brandId).first().catch(() => null);
  if (c?.external_id) return driveIdOf(c.external_id);
  const p = parse((await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'profile'`).bind(brandId).first().catch(() => null))?.data_json, {});
  if (p?.drive) return driveIdOf(p.drive);
  const n = await env.DB.prepare(`SELECT drive_url FROM p_newclient WHERE act_id = ?1 AND drive_url IS NOT NULL LIMIT 1`).bind(brandId).first().catch(() => null);
  return n?.drive_url ? driveIdOf(n.drive_url) : null;
}
async function gdrive(env, d, scope, path, init = {}) {
  let tok;
  try { tok = await googleToken(env, OWNER, scope); }
  catch (e) { throw new Error(scope === DRIVE_RW ? `Locus may only READ Google Drive. In Google Admin (Security > API controls > Domain-wide delegation) add the scope ${DRIVE_RW} to the Locus service account. (${e.message})` : e.message); }
  const res = await d.xfetch(`https://www.googleapis.com/drive/v3/${path}`, { method: init.method || 'GET', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: init.body ? JSON.stringify(init.body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google Drive: ${j.error?.message || res.status}`);
  return j;
}
const FILE_FIELDS = 'id,name,mimeType,modifiedTime,webViewLink,size';
export function driveTools(d) {
  return [{
    def: { name: 'drive_list',
      description: 'List a Google Drive folder (the brand\'s own folder by default, or any folder link) or search Drive by name. Returns names, kinds, dates and links. Read before copying or sharing.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, folder: { type: 'string', description: 'A folder link or id; default the brand\'s folder.' }, q: { type: 'string', description: 'Words in the file name.' } } } },
    run: async (env, input, ctx) => {
      let folder = driveIdOf(input.folder);
      if (!folder && !input.q) {
        const brand = await brandOf(env, d, input.brand, ctx);
        if (!brand) return { is_error: true, text: 'Which brand, folder or search?' };
        folder = await brandFolder(env, brand.act_id);
        if (!folder) return { is_error: true, text: `${brand.name} has no Drive folder linked (Locus Settings > Connections).` };
      }
      const q = [folder ? `'${folder}' in parents` : null, input.q ? `name contains '${String(input.q).replace(/'/g, "\\'")}'` : null, 'trashed = false'].filter(Boolean).join(' and ');
      try {
        const j = await gdrive(env, d, DRIVE_RO, `files?supportsAllDrives=true&includeItemsFromAllDrives=true&pageSize=100&orderBy=folder,modifiedTime desc&fields=files(${FILE_FIELDS})&q=${encodeURIComponent(q)}`);
        const rows = (j.files || []).map(f => ({ id: f.id, name: f.name, kind: f.mimeType === 'application/vnd.google-apps.folder' ? 'folder' : f.mimeType.replace('application/vnd.google-apps.', 'google ').replace(/^(image|video|application)\//, '$1 '), modified: String(f.modifiedTime || '').slice(0, 10), link: f.webViewLink }));
        return { text: JSON.stringify({ folder, files: rows }).slice(0, 16000) };
      } catch (e) { return { is_error: true, text: e.message }; }
    },
  }];
}
export function driveActions(d) {
  return [
    { name: 'drive_copy_to',
      description: 'Copy a Google Drive file into a folder (the brand\'s folder by default, or a subfolder of it by name, or any folder link), optionally renamed. Files only, not folders.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, file: { type: 'string', description: 'File link or id.' }, to: { type: 'string', description: 'Folder link or id; default the brand\'s folder.' }, subfolder: { type: 'string', description: 'A folder name inside the destination.' }, name: { type: 'string' } }, required: ['file'] },
      propose: async (env, i, h, ctx) => {
        const fid = driveIdOf(i.file); if (!fid) return { error: 'Give the file link or id.' };
        let to = driveIdOf(i.to), brand = null;
        if (!to) { brand = await brandOf(env, d, i.brand, ctx); if (!brand) return { error: 'Which folder or brand?' }; to = await brandFolder(env, brand.act_id); if (!to) return { error: `${brand.name} has no Drive folder linked.` }; }
        const f = await gdrive(env, d, DRIVE_RO, `files/${fid}?supportsAllDrives=true&fields=${FILE_FIELDS}`);
        if (f.mimeType === 'application/vnd.google-apps.folder') return { error: 'That is a folder; only files can be copied.' };
        let dest = await gdrive(env, d, DRIVE_RO, `files/${to}?supportsAllDrives=true&fields=id,name,webViewLink`);
        if (i.subfolder) {
          const kids = (await gdrive(env, d, DRIVE_RO, `files?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name,webViewLink)&q=${encodeURIComponent(`'${to}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`)}`)).files || [];
          const sub = kids.find(k => k.name.toLowerCase() === String(i.subfolder).toLowerCase()) || kids.find(k => k.name.toLowerCase().includes(String(i.subfolder).toLowerCase()));
          if (!sub) return { error: `No folder "${i.subfolder}" in ${dest.name}. Folders there: ${kids.map(k => k.name).join(', ') || 'none'}.` };
          dest = sub;
        }
        const name = clip(i.name || f.name, 300);
        return { summary: `Copy "${clip(f.name, 60)}" to ${clip(dest.name, 60)}`, detail: `${f.webViewLink || fid} → ${dest.webViewLink || dest.id}${name !== f.name ? `, named "${name}"` : ''}.`, patch: { fid, dest: dest.id, destName: dest.name, name } };
      },
      apply: async (env, p) => {
        const c = await gdrive(env, d, DRIVE_RW, `files/${p.fid}/copy?supportsAllDrives=true&fields=id,name,webViewLink`, { method: 'POST', body: { name: p.name, parents: [p.dest] } });
        return { ok: true, note: `Copied to ${p.destName}: ${c.webViewLink || c.id}` };
      } },
    { name: 'drive_share',
      description: 'Share a Google Drive file or folder with one email address as viewer, commenter or editor. Someone outside Mobius is a CLIENT-FACING step: say so in the reason.',
      input_schema: { type: 'object', properties: { file: { type: 'string', description: 'File or folder link or id.' }, email: { type: 'string' }, role: { type: 'string', enum: ['reader', 'commenter', 'writer'] }, notify: { type: 'boolean', description: 'Send Google\'s share email (default no).' } }, required: ['file', 'email'] },
      propose: async (env, i) => {
        const fid = driveIdOf(i.file); if (!fid) return { error: 'Give the file or folder link.' };
        const email = String(i.email || '').trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return { error: 'That is not an email address.' };
        const role = ['reader', 'commenter', 'writer'].includes(i.role) ? i.role : 'reader';
        const f = await gdrive(env, d, DRIVE_RO, `files/${fid}?supportsAllDrives=true&fields=${FILE_FIELDS}`);
        const outside = !email.endsWith('@go-mobius-digital.com');
        const word = { reader: 'view', commenter: 'comment', writer: 'edit' }[role];
        return { summary: `Share "${clip(f.name, 60)}" with ${email} (${word})${outside ? ', outside Mobius' : ''}`, detail: `${f.webViewLink || fid}. ${i.notify ? 'Google emails them.' : 'No email is sent; send them the link.'}${outside ? ' This person is not on the Mobius domain.' : ''}`,
          patch: { fid, email, role, notify: !!i.notify, name: f.name, link: f.webViewLink } };
      },
      apply: async (env, p) => {
        await gdrive(env, d, DRIVE_RW, `files/${p.fid}/permissions?supportsAllDrives=true&sendNotificationEmail=${p.notify}`, { method: 'POST', body: { type: 'user', role: p.role, emailAddress: p.email } });
        return { ok: true, note: `Shared "${p.name}" with ${p.email}.${p.link ? ` ${p.link}` : ''}` };
      } },
    /* 2026-10-17: make a folder, move, rename. Never trash or delete anything that was there before. */
    { name: 'drive_folder',
      description: 'Make a folder in Google Drive: inside the brand\'s folder by default, inside a subfolder of it by name, or inside any folder link. Undo removes it again only while it is still empty.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, name: { type: 'string' }, parent: { type: 'string', description: 'Folder link or id; default the brand\'s folder.' }, subfolder: { type: 'string', description: 'A folder name inside the parent to put it in.' }, reason: { type: 'string' } }, required: ['name'] },
      propose: async (env, i, h, ctx) => {
        let to = driveIdOf(i.parent), brand = await brandOf(env, d, i.brand, ctx).catch(() => null);
        if (!to) { if (!brand) return { error: 'Which folder or brand?' }; to = await brandFolder(env, brand.act_id); if (!to) return { error: `${brand.name} has no Drive folder linked.` }; }
        let dest = await gdrive(env, d, DRIVE_RO, `files/${to}?supportsAllDrives=true&fields=id,name,webViewLink`);
        const kidsOf = async id => (await gdrive(env, d, DRIVE_RO, `files?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name,webViewLink)&q=${encodeURIComponent(`'${id}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`)}`)).files || [];
        if (i.subfolder) { const kids = await kidsOf(to); const sub = kids.find(k => k.name.toLowerCase() === String(i.subfolder).toLowerCase()) || kids.find(k => k.name.toLowerCase().includes(String(i.subfolder).toLowerCase())); if (!sub) return { error: `No folder "${i.subfolder}" in ${dest.name}.` }; dest = sub; }
        const name = clip(String(i.name || '').trim(), 200); if (!name) return { error: 'Give the folder a name.' };
        if ((await kidsOf(dest.id)).some(k => k.name.toLowerCase() === name.toLowerCase())) return { error: `${dest.name} already has a folder called "${name}".` };
        return { summary: `New Drive folder "${name}" in ${clip(dest.name, 60)}`, detail: dest.webViewLink || dest.id, patch: { parent: dest.id, parentName: dest.name, name, brand: brand?.act_id || null, reason: clip(i.reason, 300) || null } };
      },
      apply: async (env, p, h, ctx) => {
        const f = await gdrive(env, d, DRIVE_RW, `files?supportsAllDrives=true&fields=id,name,webViewLink`, { method: 'POST', body: { name: p.name, mimeType: 'application/vnd.google-apps.folder', parents: [p.parent] } });
        const id = await recordWrite(env, { platform: 'drive', brand: p.brand, object: f.id, name: p.name, action: 'drive_folder', after: { folder: f.id, in: p.parentName }, undo: { op: 'unmake', id: f.id }, summary: `New Drive folder "${p.name}" in ${p.parentName}`, reason: p.reason, objectType: 'DRIVE_FOLDER', ctx });
        return { ok: true, note: doneNote(`Folder made: ${f.webViewLink || f.id}`, id) };
      } },
    { name: 'drive_move',
      description: 'Move a Google Drive file or folder into another folder (a link or id, or a subfolder of the brand\'s folder by name). Undo moves it back.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, file: { type: 'string' }, to: { type: 'string', description: 'Folder link or id.' }, subfolder: { type: 'string', description: 'A folder name inside the brand\'s folder (or inside to).' }, reason: { type: 'string' } }, required: ['file'] },
      propose: async (env, i, h, ctx) => {
        const fid = driveIdOf(i.file); if (!fid) return { error: 'Give the file or folder link.' };
        let to = driveIdOf(i.to), brand = await brandOf(env, d, i.brand, ctx).catch(() => null);
        if (!to) { if (!brand) return { error: 'Which folder?' }; to = await brandFolder(env, brand.act_id); if (!to) return { error: `${brand.name} has no Drive folder linked.` }; }
        let dest = await gdrive(env, d, DRIVE_RO, `files/${to}?supportsAllDrives=true&fields=id,name,webViewLink`);
        if (i.subfolder) { const kids = (await gdrive(env, d, DRIVE_RO, `files?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name)&q=${encodeURIComponent(`'${to}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`)}`)).files || []; const sub = kids.find(k => k.name.toLowerCase() === String(i.subfolder).toLowerCase()) || kids.find(k => k.name.toLowerCase().includes(String(i.subfolder).toLowerCase())); if (!sub) return { error: `No folder "${i.subfolder}" in ${dest.name}.` }; dest = sub; }
        const f = await gdrive(env, d, DRIVE_RO, `files/${fid}?supportsAllDrives=true&fields=id,name,parents,webViewLink`);
        if ((f.parents || []).includes(dest.id)) return { error: `"${f.name}" is already in ${dest.name}.` };
        if (dest.id === fid) return { error: 'A folder cannot go inside itself.' };
        return { summary: `Move "${clip(f.name, 60)}" to ${clip(dest.name, 60)} in Drive`, detail: f.webViewLink || fid, patch: { fid, name: f.name, from: (f.parents || []).join(','), to: dest.id, toName: dest.name, brand: brand?.act_id || null, reason: clip(i.reason, 300) || null } };
      },
      apply: async (env, p, h, ctx) => {
        await gdrive(env, d, DRIVE_RW, `files/${p.fid}?supportsAllDrives=true&addParents=${p.to}${p.from ? `&removeParents=${p.from}` : ''}&fields=id`, { method: 'PATCH', body: {} });
        const id = await recordWrite(env, { platform: 'drive', brand: p.brand, object: p.fid, name: p.name, action: 'drive_move', before: { parents: p.from }, after: { parents: p.to }, undo: { op: 'move', id: p.fid, add: p.from, remove: p.to }, summary: `Moved "${p.name}" to ${p.toName} in Drive`, reason: p.reason, objectType: 'DRIVE_FILE', ctx });
        return { ok: true, note: doneNote(`Moved "${p.name}" to ${p.toName}.`, id) };
      } },
    { name: 'drive_rename',
      description: 'Rename a Google Drive file or folder.',
      input_schema: { type: 'object', properties: { brand: { type: 'string' }, file: { type: 'string' }, name: { type: 'string' }, reason: { type: 'string' } }, required: ['file', 'name'] },
      propose: async (env, i, h, ctx) => {
        const fid = driveIdOf(i.file); if (!fid) return { error: 'Give the file or folder link.' };
        const f = await gdrive(env, d, DRIVE_RO, `files/${fid}?supportsAllDrives=true&fields=id,name,webViewLink`);
        const name = clip(String(i.name || '').trim(), 300); if (!name || name === f.name) return { error: 'Give a new name.' };
        const brand = await brandOf(env, d, i.brand, ctx).catch(() => null);
        return { summary: `Rename "${clip(f.name, 60)}" → "${clip(name, 60)}" in Drive`, detail: f.webViewLink || fid, patch: { fid, from: f.name, name, brand: brand?.act_id || null, reason: clip(i.reason, 300) || null } };
      },
      apply: async (env, p, h, ctx) => {
        await gdrive(env, d, DRIVE_RW, `files/${p.fid}?supportsAllDrives=true&fields=id`, { method: 'PATCH', body: { name: p.name } });
        const id = await recordWrite(env, { platform: 'drive', brand: p.brand, object: p.fid, name: p.name, action: 'drive_rename', before: { name: p.from }, after: { name: p.name }, undo: { op: 'rename', id: p.fid, name: p.from }, summary: `Renamed "${p.from}" → "${p.name}" in Drive`, reason: p.reason, objectType: 'DRIVE_FILE', ctx });
        return { ok: true, note: doneNote('Renamed.', id) };
      } },
  ];
}
registerUndo('drive', async (env, d, row, u) => {
  if (u.op === 'rename') await gdrive(env, d, DRIVE_RW, `files/${u.id}?supportsAllDrives=true&fields=id`, { method: 'PATCH', body: { name: u.name } });
  else if (u.op === 'move') await gdrive(env, d, DRIVE_RW, `files/${u.id}?supportsAllDrives=true&addParents=${u.add}&removeParents=${u.remove}&fields=id`, { method: 'PATCH', body: {} });
  else if (u.op === 'unmake') {
    /* Only a folder this write made, and only while nothing was put in it: then it goes to Drive's trash (30 days). */
    const kids = (await gdrive(env, d, DRIVE_RO, `files?supportsAllDrives=true&includeItemsFromAllDrives=true&pageSize=1&fields=files(id)&q=${encodeURIComponent(`'${u.id}' in parents and trashed = false`)}`)).files || [];
    if (kids.length) return { error: 'Something was put in that folder since, so Locus leaves it. Remove it in Drive yourself if it should go.' };
    await gdrive(env, d, DRIVE_RW, `files/${u.id}?supportsAllDrives=true&fields=id`, { method: 'PATCH', body: { trashed: true } });
  } else return { error: `Unknown Drive undo ${u.op}.` };
  return { ok: true, note: `Undone: ${row.summary}.` };
});

/* ---------------- assembly ---------------- */
export function metaActions(d) {
  return [statusAction(d, 'meta_pause', 'PAUSED'), statusAction(d, 'meta_resume', 'ACTIVE'), budgetAction(d), minSpendAction(d), renameAction(d), duplicateAction(d), copyAdAction(d), createAdAction(d), undoAction(d),
    bidAction(d), targetingAction(d), scheduleAction(d), createCampaignAction(d), createAdsetAction(d), adCopyAction(d), urlTagsAction(d)];
}
/** Everything here for strategist.js: `tools` (reads) and `actions` (Apply cards). */
export function writeTools(d) { return [...metaTools(d), ...driveTools(d)]; }
export function writeActions(d) { return [...metaActions(d), ...asanaActions(d), ...driveActions(d)]; }
/* ---------------- C. the same writes from a Locus screen (2026-10-09) ----------------
   Ads > Meta > Campaigns edits in place: a status switch, the budget, the minimum, a rename, a copy of an ad set.
   The route (worker.js POST /api/meta/write) runs the SAME propose and apply as the Strategist's Apply card, so the
   lookup, the brand check, the Manage check, the before/after, the p_meta_write row (undo) and the Change Log line
   are one code path. Two calls: dry (the confirm modal shows the summary and detail), then the write itself, which
   proposes again from a fresh read and refuses when the before-state is not what the modal showed (`expect`). The
   person typed the exact budget, so a step over 50% is allowed (big) and the modal says so. */
const KIND = { pause: 'meta_pause', resume: 'meta_resume', budget: 'meta_budget', min_spend: 'meta_min_spend', rename: 'meta_rename', duplicate: 'meta_duplicate_adset', create_adset: 'meta_create_adset', schedule: 'meta_schedule', ad_copy: 'meta_ad_copy', copy_ad: 'meta_copy_ad', url_tags: 'meta_url_tags' };
export const LOCUS_KINDS = Object.keys(KIND);
function locusInput(b) {
  const lv = ['campaign', 'adset', 'ad'].includes(b.level) ? b.level : undefined;
  const base = { brand: String(b.act || ''), target: String(b.object || ''), level: lv, reason: clip(b.reason || 'Changed by hand in Locus', 300), ...(b.client_why ? { client_why: clip(b.client_why, 600) } : {}),
    ...(b.kind === 'resume' && b.over_pause ? { over_pause: clip(b.over_pause, 200) } : {}) };
  if (b.kind === 'budget') return { ...base, amount: +b.amount, big: true };
  if (b.kind === 'min_spend') return { ...base, ...(b.min != null && b.min !== '' ? { min: +b.min } : {}), ...(b.cap != null && b.cap !== '' ? { cap: +b.cap } : {}) };
  if (b.kind === 'rename') return { ...base, new_name: b.name };
  /* 2026-10-27: a new empty ad set (a creator test) in a campaign; targeting, pixel and event from `like` (else a sibling). */
  if (b.kind === 'create_adset') return { ...base, campaign: String(b.object || ''), name: String(b.name || ''), ...(b.like ? { like: String(b.like) } : {}), ...(b.start ? { start: String(b.start) } : {}), ...(b.daily_budget > 0 ? { daily_budget: +b.daily_budget } : {}) };
  /* 2026-10-27: start later (a scheduled launch day) and/or stop at a time. */
  if (b.kind === 'schedule') return { ...base, ...(b.start ? { start: String(b.start) } : {}), ...(b.end ? { end: String(b.end) } : {}) };
  /* 2026-11-02: new words or a new landing page on one ad (a copy of its creative; Meta reviews it again). */
  if (b.kind === 'ad_copy') return { ...base, ...Object.fromEntries(['primary_text', 'headline', 'description', 'link', 'cta'].filter(k => b[k] != null && b[k] !== '').map(k => [k, String(b[k])])) };
  if (b.kind === 'url_tags') return { ...base, level: 'ad' };
  if (b.kind === 'copy_ad') return { ...base, adset: String(b.adset || ''), ...(b.paused ? { paused: true } : {}) };
  if (b.kind === 'duplicate') return { ...base, new_name: b.name, ...(b.daily_budget != null && b.daily_budget !== '' ? { daily_budget: +b.daily_budget } : {}) };
  return base;
}
export async function locusWrite(env, d, b, ctx) {
  const name = KIND[b.kind];
  if (!name) return { error: 'Unknown change.' };
  if (!/^\d{6,}$/.test(String(b.object || ''))) return { error: 'Which campaign, ad set or ad? (id missing)' };
  const act = metaActions(d).find(a => a.name === name);
  const c = { ...ctx, via: 'locus', screen: { act_id: b.act } };
  const p = await act.propose(env, locusInput(b), null, c);
  /* need 'over_pause' = the turn-on guard: the screen shows who paused it and why, and asks for the reason. */
  if (p.error) return { error: p.error, ...(p.need ? { need: p.need, held: p.held } : {}), ...(p.locked ? { locked: true } : {}) };
  const step = p.patch.before && p.patch.after ? Object.keys(p.patch.after).map(k => ({ field: k, from: p.patch.before[k] ?? null, to: p.patch.after[k] })) : null;
  if (b.dry) return { ok: true, dry: true, summary: p.summary, detail: p.detail, level: p.patch.level, name: p.patch.name, step, before: p.patch.before || null };
  if (b.expect && p.patch.before) {
    for (const [k, v] of Object.entries(b.expect)) if (k in p.patch.before && String(p.patch.before[k] ?? '0') !== String(v ?? '0'))
      return { error: `"${p.patch.name}" changed since you opened this (${k} is now ${p.patch.before[k]}, was ${v}). Nothing was written; look again.`, stale: true };
  }
  const r = await act.apply(env, p.patch, null, c);
  if (r.error) return { error: r.error };
  let caps = null;
  if (b.kind === 'budget' && p.patch.level === 'campaign' && +b.amount > 0)
    caps = await followBuyerCaps(env, d, b.act, p.patch.id, +b.amount, ctx).catch(e => ({ error: e.message }));
  return { ok: true, summary: p.summary, note: r.note, write: r.write || null, created: r.created || null, level: p.patch.level, object: p.patch.id, name: p.patch.name, after: p.patch.after || null, act: p.patch.act, ...(caps ? { caps } : {}) };
}
/* PAST BUYERS = 10% OF THE BUDGET (Cole, 2026-11-22). Meta refuses a % spending limit on these campaigns (#3858462),
   so the cap is dollars and Locus keeps it at 10% of the campaign's daily budget: after every campaign budget write
   through Locus (War Room approve, Meta tab, Claude's meta_write), each ACTIVE ad set named "Past buyers" in that
   campaign gets cap = budget x 10% / number of such sets. Logged like any write (Change Log, undo). */
export const BUYER_SHARE = 0.10;
export async function followBuyerCaps(env, d, brand, campaignId, budget, ctx) {
  const sets = (await gall(d, env, `${campaignId}/adsets`, { fields: 'id,name,status,daily_spend_cap', limit: '200' }, 2))
    .filter(s => s.status === 'ACTIVE' && /past buyers/i.test(s.name || ''));
  if (!sets.length) return null;
  const cap = Math.max(1, Math.round(budget * BUYER_SHARE / sets.length));
  const out = [];
  for (const s of sets) {
    const now = s.daily_spend_cap ? +s.daily_spend_cap / 100 : null;
    if (now != null && Math.abs(now - cap) < 1) { out.push({ id: s.id, name: s.name, cap, same: true }); continue; }
    const r = await locusWrite(env, d, { act: brand, kind: 'min_spend', level: 'adset', object: s.id, cap,
      reason: `Past buyers kept at 10% of the $${Math.round(budget)} campaign budget`,
      client_why: 'Past buyers stay at about 10% of the sale budget; email and texts reach them too.' }, ctx);
    out.push({ id: s.id, name: s.name, cap, ...(r.error ? { error: r.error } : { write: r.write }) });
  }
  return out;
}
/* WRITES-13: a Yes is recorded under its first write (write_id). A Yes can make two writes on the same object (the
   minimum off, then the pause, seconds apart). The Yes comes off only once every write of it is undone: the recorded
   write plus any write on the same object and brand made within 2 minutes after it. Undoing one of the two keeps it. */
const YES_PAIR_MS = 2 * 60e3;
async function clearYesAfterUndo(env, w) {
  const all = ((await env.DB.prepare(`SELECT id, at, undone FROM p_meta_write WHERE brand = ?1 AND object = ?2 AND action != 'meta_undo'`).bind(w.brand, w.object).all()).results) || [];
  const ids = all.map(x => x.id);
  if (!ids.length) return;
  const ph = ids.map((_, i) => `?${i + 1}`).join(',');
  const yes = ((await env.DB.prepare(`SELECT brand, object, action, day, write_id FROM p_buyer_decision WHERE decision = 'yes' AND write_id IN (${ph})`).bind(...ids).all()).results) || [];
  for (const d of yes) {
    const first = all.find(x => x.id === d.write_id);
    if (!first) continue;
    const t0 = Date.parse(first.at);
    const mine = all.filter(x => x.id === first.id || (Date.parse(x.at) >= t0 && Date.parse(x.at) - t0 <= YES_PAIR_MS));
    if (!mine.some(x => x.id === w.id)) continue;
    if (mine.every(x => x.undone || x.id === w.id)) await env.DB.prepare(`DELETE FROM p_buyer_decision WHERE brand = ?1 AND object = ?2 AND action = ?3 AND day = ?4`).bind(d.brand, d.object, d.action, d.day).run();
  }
}
/** Undo from the toast: the write must be this brand's and under 24 hours old (meta_undo's own checks).
 *  2026-12-01 (v6 writes audit WRITES-2): when the object was changed again since the write (a hand change in Ads
 *  Manager, another write), nothing is written and the answer is { error, need: 'changed' }; the page asks first and
 *  sends force: true to put the old value back anyway. A made ad (archive) has nothing to compare and never asks. */
export async function locusUndo(env, d, b, ctx) {
  await ensureTable(env);
  const w = await env.DB.prepare(`SELECT id, brand, object, level, before, after FROM p_meta_write WHERE id = ?1`).bind(String(b.write || '')).first();
  if (!w) return { error: 'Nothing to undo by that id.' };
  if (b.act && w.brand !== b.act) return { error: 'That change belongs to another brand.' };
  const act = metaActions(d).find(a => a.name === 'meta_undo');
  const c = { ...ctx, via: 'locus' };
  const p = await act.propose(env, { write: w.id, reason: 'Undone from the toast in Locus' }, null, c);
  if (p.error) return { error: p.error };
  if (p.changed && !b.force) return { error: 'Someone changed this again since your write (in Ads Manager or another change), so nothing was undone. Undo anyway puts back the value from before your write and overwrites that later change.', need: 'changed', object: w.object, level: w.level };
  const r = await act.apply(env, p.patch, null, c);
  if (r.error) return { error: r.error };
  /* WRITES-9: an undone launch archived the made ad; its p_launch row says so at once (not at the next status read), so
     the card stops counting it as live and the same file can be loaded into the same ad set again. */
  /* WRITES-13: a Yes recorded with this write comes off on the server, so an Undo from Changes (or after a reload)
     reopens the suggestion too, not only an Undo made in the tab that said Yes */
  await clearYesAfterUndo(env, w).catch(() => {});
  const made = parse(w.after, {})?.created;
  if (made && !parse(w.before, null)) await env.DB.prepare(`UPDATE p_launch SET status = 'ARCHIVED', eff_status = 'ARCHIVED', checked_at = ?2 WHERE ad_id = ?1`).bind(String(made), new Date().toISOString()).run().catch(() => {});
  return { ok: true, note: r.note, object: w.object, level: w.level, before: parse(w.before, null), after: parse(w.after, null) };
}
/** Live state for the Campaigns screen: status, budgets and spend limits straight from Meta, plus whether the token
 *  may write, so a read-only account says why on the controls instead of failing at the click. */
export async function metaLive(env, d, brandId, opt = {}) {
  const metas = await metaActs(env, brandId);
  if (!metas.length) return { error: 'No Meta ad account connected.' };
  const out = { accounts: [], campaigns: {}, adsets: {}, ads: {} };
  const c2 = v => (v == null || v === '' || !(+v > 0) ? null : +v / 100);
  for (const m of metas) {
    const can = await metaCan(env, m.act, d, m.name);
    out.accounts.push({ act: m.act, name: m.name, can: can.can, fix: can.can ? null : can.fix });
    const [cs, ss, as] = await Promise.all([
      gall(d, env, `${m.act}/campaigns`, { fields: 'id,name,status,effective_status,daily_budget,lifetime_budget', limit: '200' }, 3).catch(() => []),
      gall(d, env, `${m.act}/adsets`, { fields: `id,name,status,effective_status,campaign_id,daily_budget,lifetime_budget,daily_min_spend_target,daily_spend_cap${opt.season ? ',start_time,end_time' : ''}`, limit: '300' }, 3).catch(() => []),
      /* opt.season (the War Room, 2026-11-21): ad set start and end times, no ads, so all brands read in one go. */
      opt.season ? Promise.resolve([]) : gall(d, env, `${m.act}/ads`, { fields: 'id,name,status,effective_status,adset_id,campaign_id', limit: '500' }, 4).catch(() => []),
    ]);
    for (const c of cs) out.campaigns[c.id] = { act: m.act, name: c.name, status: c.status, eff: c.effective_status, daily: c2(c.daily_budget), lifetime: c2(c.lifetime_budget) };
    for (const s of ss) out.adsets[s.id] = { act: m.act, name: s.name, status: s.status, eff: s.effective_status, campaign: s.campaign_id, daily: c2(s.daily_budget), lifetime: c2(s.lifetime_budget), min: c2(s.daily_min_spend_target), cap: c2(s.daily_spend_cap), ...(opt.season ? { start: s.start_time || null, end: s.end_time || null } : {}) };
    for (const a of as) out.ads[a.id] = { act: m.act, name: a.name, status: a.status, eff: a.effective_status, adset: a.adset_id, campaign: a.campaign_id };
  }
  /* 2026-11-02: one campaign only (its ad sets and ads), so a big account's answer fits a tool call. */
  if (opt.campaign) {
    const cid = String(opt.campaign);
    out.campaigns = Object.fromEntries(Object.entries(out.campaigns).filter(([k]) => k === cid));
    out.adsets = Object.fromEntries(Object.entries(out.adsets).filter(([, v]) => v.campaign === cid));
    out.ads = Object.fromEntries(Object.entries(out.ads).filter(([, v]) => v.campaign === cid));
  }
  /* 2026-12-01 (v6 by-hand change sheet): today's spend so far, live from Meta, for at most two objects of this brand
     (the campaign and the ad set whose budget may be cut), so the sheet can say a cut under it stops the object until
     midnight. One insights GET each, date_preset today (the ad account's own day). The synced spend table walks
     campaigns once a night, so it cannot answer this. -> today: { <id>: { level, spend, at } | { level, error } }. */
  if (opt.today) {
    out.today = {};
    const ids = String(opt.today).split(',').map(x => x.trim()).filter(x => /^\d{6,}$/.test(x)).slice(0, 2);
    for (const id of ids) {
      const level = out.campaigns[id] ? 'campaign' : out.adsets[id] ? 'adset' : null;
      if (!level) { out.today[id] = { error: 'Not one of this brand\u2019s campaigns or ad sets.' }; continue; }
      try {
        const j = await gget(d, env, `${id}/insights`, { fields: 'spend', date_preset: 'today', level });
        const row = (j && j.data && j.data[0]) || null;
        /* no row = no delivery today yet: Meta sends an empty list, so the spend is 0 */
        out.today[id] = { level, spend: row && row.spend != null ? +row.spend : 0, at: new Date().toISOString() };
      } catch (e) { out.today[id] = { level, error: e.message }; }
    }
  }
  out.can = out.accounts.some(a => a.can);
  return out;
}
/** Read only (2026-12-14, corrected the same day): which of a brand's ACTIVE ads would NOT show the brand's Instagram.
 *  Flagged: an ad that names no Instagram account on a page with none linked (it shows as the Facebook page), and an ad
 *  that names an account other than its page's linked one. An ad that names none on a page WITH a linked account uses
 *  that account (Ads Manager > Identity shows it), so it is fine. Pages Locus cannot read are listed, never guessed.
 *  Nothing is changed. GET /api/meta/no-instagram?act= */
export async function noInstagramAds(env, d, brandId) {
  const metas = await metaActs(env, brandId);
  if (!metas.length) return { error: 'No Meta ad account connected.' };
  const out = { brand: brandId, accounts: [], ads: [], unchecked: [], counts: { active: 0, names_account: 0, uses_page_account: 0, instagram_post: 0, flagged: 0, unchecked: 0 } };
  const memo = new Map();
  for (const m of metas) {
    let ads;
    try { ads = await gall(d, env, `${m.act}/ads`, { filtering: [{ field: 'effective_status', operator: 'IN', value: ['ACTIVE'] }], fields: 'id,name,adset{id,name},campaign{id,name},creative{id,object_story_spec,effective_object_story_id,object_story_id,source_instagram_media_id}', limit: '200' }, 5); }
    catch (e) { out.accounts.push({ act: m.act, name: m.name, error: e.message }); continue; }
    let flagged = 0;
    for (const a of ads) {
      const c = a.creative || {}, st = await igState(env, d, c, memo);
      const row = { act: m.act, id: a.id, name: a.name, adset_id: a.adset?.id || null, adset: a.adset?.name || null, campaign: a.campaign?.name || null, page: pageOfCreative(c) };
      out.counts.active++;
      if (st.state === 'post') { out.counts.instagram_post++; continue; }
      if (st.state === 'linked') { out.counts.uses_page_account++; continue; }
      if (st.state === 'unknown') { out.counts.unchecked++; out.unchecked.push({ ...row, why: st.why }); continue; }
      if (st.state === 'names') {
        const l = row.page ? await pageIg(env, d, row.page, memo) : { unknown: true };
        if (!l.ig || l.ig === st.ig) { out.counts.names_account++; continue; }
        flagged++; out.ads.push({ ...row, problem: 'another_account', says: `Names Instagram account ${st.ig}, not ${l.username ? `@${l.username}` : l.ig}, the account linked to the page.`, named: st.ig, page_ig: l.ig });
        continue;
      }
      flagged++; out.ads.push({ ...row, problem: 'page_only', says: 'Its Facebook page has no Instagram account linked, so on Instagram it shows as the Facebook page.' });
    }
    out.counts.flagged += flagged;
    out.accounts.push({ act: m.act, name: m.name, active: ads.length, flagged });
  }
  out.pages = [...memo].map(([page, l]) => ({ page, instagram: l.ig || null, username: l.username || null, ...(l.unknown ? { unknown: true, why: l.why } : {}) }));
  const sets = new Map();
  for (const a of out.ads) { const k = a.adset_id || '?'; const s = sets.get(k) || { adset_id: a.adset_id, adset: a.adset, campaign: a.campaign, ads: 0 }; s.ads++; sets.set(k, s); }
  out.by_adset = [...sets.values()].sort((x, y) => y.ads - x.ads);
  const k = out.counts, handles = out.pages.filter(p => p.username).map(p => `@${p.username}`);
  const fine = `${k.names_account} name the account on the ad, ${k.uses_page_account} use the account linked to the page${handles.length ? ` (${handles.join(', ')})` : ''}${k.instagram_post ? `, ${k.instagram_post} run an Instagram post` : ''}`;
  out.answer = (k.flagged ? `${k.flagged} of ${k.active} active ads would not show the brand's Instagram, in ${out.by_adset.length} ad set${out.by_adset.length === 1 ? '' : 's'}. The rest are fine: ${fine}.`
    : `All ${k.active - k.unchecked} checked active ads show on Instagram as an Instagram account: ${fine}.`)
    + (k.unchecked ? ` ${k.unchecked} could not be checked (Locus could not read their page's linked Instagram account).` : '');
  return out;
}

/* Read helpers for launch.js (Launch to Meta, 2026-10-10): the same Graph reads and the brand's Meta accounts. */
export { gget, gall, metaActs, brandOf, prep, record, validate };
export const _test = { findObject, driveIdOf, targetingSummary, WRITE_SQL, resetTable: () => { tabled = false; } };
