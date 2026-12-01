/* Saved dashboards (the hub, 2026-10-07): a dashboard the team asked for in chat and
 * wants to KEEP. The Strategist writes the spec (blocks bound to named views), this file
 * stores it, Locus draws it live from /api/overview each time it opens, and the
 * account-health hourly tick posts it to Slack on its schedule. One row per dashboard.
 *
 * Routes (authed, mounted by worker.js):
 *   GET    /api/dashboards?act=<act|all>          -> { dashboards: [...] }   (all, or one brand's + agency-wide)
 *   GET    /api/dashboard?id=                      -> the row
 *   PUT    /api/dashboard   { id?, name, act, spec, schedule, channel, for_who, pinned } -> the row (upsert)
 *   DELETE /api/dashboard?id=
 *   PUT    /api/report-layout { act, layout_id }   -> the brand's report layout (team only; see "Report layouts" below)
 *
 * The spec: { scope: 'all' | act_id, range: 'yesterday'|'7'|'30'|'90'|'mtd'|'lastmonth',
 *   compare: 'prev'|'yoy'|'none', blocks: [ { type: 'tiles', title, metrics: [...] }
 *   | { type: 'brands', title, columns: [...] } | { type: 'channels', title }
 *   | { type: 'daily', title } | { type: 'email', title } | { type: 'note', text }
 *   | { type: 'chart', title, spec, question, act, pinned_at } ] }
 * The vocabularies (METRICS, COLUMNS) are the same words the Strategist is told to use.
 * `chart` (2026-10-08) is a Strategist answer pinned from the chat (ask-ui.js "Pin to a dashboard"):
 * `spec` is the ```chart JSON exactly as it was drawn, frozen as of `pinned_at`; Locus draws it with
 * AskUI.chartHTML and offers Refresh (re-asks `question`); the Slack post shows its title only.
 *
 * Per-block dates (2026-10-10): a data block (tiles, brands, channels, daily, email, ads) may carry
 * `dates: { range, from?, to?, compare? }` that overrides the dashboard's range for that block only.
 * range = one of the dashboard presets, a whole number of days 1..90 ("14" = last 14 days), or
 * 'custom' with from/to (YYYY-MM-DD, from <= to, at most 366 days). compare is optional; left out it
 * follows the dashboard's. No `dates` = the dashboard's range, exactly as before. Anything invalid is
 * dropped by `cleanDates` (the block falls back to the dashboard's dates). Locus fetches one
 * /api/overview per distinct range; the account-health Slack post reads storePeriod per range;
 * the Strategist's save_dashboard imports cleanDates from here. */
import { BLOCK, templateKey } from '../../v6/kit/blocks-catalog.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, POST, PATCH, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...CORS } });
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, n);

export const METRICS = ['revenue', 'orders', 'aov', 'spend', 'mer', 'amer', 'new_share', 'new_orders', 'cac', 'cm', 'email_rev', 'email_share', 'meta_spend', 'google_spend'];
export const COLUMNS = ['revenue', 'mtd_vs_plan', 'spend', 'mer', 'amer', 'new_share', 'orders', 'aov', 'cac', 'cm', 'email_rev', 'costs', 'trend'];
const RANGES = new Set(['yesterday', '7', '30', '90', 'mtd', 'lastmonth']);
const COMPARES = new Set(['prev', 'yoy', 'none']);
const SCHEDULES = new Set(['', 'daily', 'monday', 'first']);
const BLOCKS = new Set(['tiles', 'brands', 'channels', 'daily', 'email', 'note', 'chart', 'ads']);
const CHART_MAX = 20000;
/** Blocks that read numbers, so can carry their own dates. A note or a pinned chart cannot. */
export const DATED_BLOCKS = new Set(['tiles', 'brands', 'channels', 'daily', 'email', 'ads']);
const isDay = x => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(x || ''))) return false; const t = Date.parse(x + 'T00:00:00Z'); return isFinite(t) && new Date(t).toISOString().slice(0, 10) === x; };
/** A block's own dates, cleaned; null = invalid or absent, so the block uses the dashboard's. */
export function cleanDates(d) {
  if (!d || typeof d !== 'object') return null;
  const r = String(d.range ?? '').trim(), out = {};
  if (r === 'custom') {
    if (!isDay(d.from) || !isDay(d.to) || d.from > d.to || (Date.parse(d.to) - Date.parse(d.from)) / 86400000 + 1 > 366) return null;
    out.range = 'custom'; out.from = d.from; out.to = d.to;
  } else if (RANGES.has(r)) out.range = r;
  else if (/^\d{1,2}$/.test(r) && +r >= 1 && +r <= 90) out.range = String(+r);
  else return null;
  if (COMPARES.has(d.compare)) out.compare = d.compare;
  return out;
}
/** A pinned chart's spec, cleaned to what AskUI.chartHTML draws: bar | line | table, 15 labels, 3 series. */
function cleanChart(c) {
  if (!c || typeof c !== 'object' || !['bar', 'line', 'table'].includes(c.type)) return null;
  const labels = (Array.isArray(c.labels) ? c.labels : []).slice(0, 15).map(l => String(l ?? '').slice(0, 80));
  const series = (Array.isArray(c.series) ? c.series : []).slice(0, 3).map(x => ({ name: String(x?.name ?? '').slice(0, 60),
    values: (Array.isArray(x?.values) ? x.values : []).slice(0, 15).map(v => (v == null || v === '' || !isFinite(+v) ? null : +v)) }));
  if (!labels.length || !series.length) return null;
  const out = { type: c.type, title: String(c.title ?? '').slice(0, 160), unit: ['$', 'x', '%', ''].includes(c.unit) ? c.unit : '', labels, series };
  if (c.goal != null && isFinite(+c.goal)) out.goal = +c.goal;
  return JSON.stringify(out).length <= CHART_MAX ? out : null;
}

export const DASH_SQL = `CREATE TABLE IF NOT EXISTS p_dashboard (
  id          TEXT PRIMARY KEY,
  act_id      TEXT,
  name        TEXT NOT NULL,
  for_who     TEXT,
  spec_json   TEXT NOT NULL,
  schedule    TEXT,
  channel     TEXT,
  pinned      INTEGER NOT NULL DEFAULT 1,
  created_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  last_posted TEXT,
  team_only   INTEGER NOT NULL DEFAULT 0
)`;
/* team_only (2026-12-01, report builder; migrations/dash-002.sql): a row the client never sees. Live D1 got the column
   from dash-002; an older table gets it here once per isolate, before any query names it. */
const dashReady = new WeakSet();
export async function ensureDash(env) {
  if (!env?.DB || dashReady.has(env.DB)) return;
  await env.DB.prepare(DASH_SQL).run().catch(() => {});
  /* Ready only when the column is there: the ALTER worked, or it failed because the column already exists. Any other
     failure (a busy or unreachable DB) is tried again on the next call. */
  const there = await env.DB.prepare(`ALTER TABLE p_dashboard ADD COLUMN team_only INTEGER NOT NULL DEFAULT 0`).run()
    .then(() => true, e => /duplicate column/i.test(String(e && e.message)));
  if (there) dashReady.add(env.DB);
}

/** Clean a spec down to the vocabulary; anything unknown is dropped, never stored. */
export function cleanSpec(sp, scope) {
  const s = sp && typeof sp === 'object' ? sp : {};
  const clip = (v, n) => String(v ?? '').slice(0, n);
  const blocks = (Array.isArray(s.blocks) ? s.blocks : []).map(b => {
    if (!b || !BLOCKS.has(b.type)) return null;
    const out = { type: b.type, title: clip(b.title, 80) };
    if (b.type === 'tiles') { out.metrics = (Array.isArray(b.metrics) ? b.metrics : []).filter(m => METRICS.includes(m)).slice(0, 8); if (!out.metrics.length) return null; }
    if (b.type === 'brands') out.columns = (Array.isArray(b.columns) ? b.columns : []).filter(c => COLUMNS.includes(c)).slice(0, 8);
    if (b.type === 'note') { out.text = clip(b.text, 600); if (!out.text) return null; }
    /* A saved Creative view (2026-10-09): one brand's ads, sorted, optionally one card per creative. */
    if (b.type === 'ads') {
      out.act = clip(b.act, 64); if (!out.act || out.act === 'all') return null;
      out.sort = ['spend', 'purchases', 'roas', 'cpa', 'hook', 'hold', 'ctr', 'ltv', 'newest'].includes(b.sort) ? b.sort : 'spend';
      out.group = !!b.group; out.n = Math.min(Math.max(+b.n || 8, 4), 16);
      out.tag = b.tag && typeof b.tag === 'object' ? { k: clip(b.tag.k, 30), v: clip(b.tag.v, 80) } : null;
      out.ids = Array.isArray(b.ids) ? b.ids.map(x => clip(x, 30)).filter(x => /^\d{6,25}$/.test(x)).slice(0, 8) : [];
    }
    if (DATED_BLOCKS.has(b.type) && b.dates) { const dt = cleanDates(b.dates); if (dt) out.dates = dt; }
    if (b.type === 'chart') {
      out.spec = cleanChart(b.spec); if (!out.spec) return null;
      out.question = clip(b.question, 600);
      out.act = clip(b.act || 'all', 64);
      out.pinned_at = /^\d{4}-\d{2}-\d{2}/.test(String(b.pinned_at || '')) ? clip(b.pinned_at, 30) : new Date().toISOString();
    }
    return out;
  }).filter(Boolean).slice(0, 10);
  return { scope: scope || (s.scope === 'all' ? 'all' : clip(s.scope, 64) || 'all'), range: RANGES.has(String(s.range)) ? String(s.range) : '30', compare: COMPARES.has(s.compare) ? s.compare : 'prev', blocks };
}

/* ---------------- Report layouts (2026-12-01, the v6 report builder) ----------------
 * A report layout is a p_dashboard row whose spec is v6:
 *   { v: 6, kind: 'report', template: 'both'|'weekly'|'monthly', scope: <brand id>, window: 'period',
 *     compare: 'previous'|'none', model, sections: [{ id, title, items: [{ id, key, block, size, shape? }] }] }
 * The keys come from profit/v6/kit/blocks-catalog.js. A v6 row is ALWAYS team_only, never posts to Slack, and never
 * shows in the v5 dashboard list (GET /api/dashboards hides it unless ?v=6, and then shows only v6 rows). The brand's
 * chosen layout is brands.report_config_json.layout_id. The layout is frozen onto a report's data_json as
 * data.layout = { v: 1, order } (never the layout's id or a time) when the report is made and again when it is sent
 * (account-health reportlayout.js); the no-login link gets clientLayout of it. A client never reads or writes one. */
export const isV6 = sp => !!sp && typeof sp === 'object' && Number(sp.v) === 6;
const NO_LAYOUT_FOR_CLIENT = 'Report layouts are for the Mobius team for now.';
const SIZES = new Set(['s', 'm', 'l', 'wide']);
const SHAPES = new Set(['number', 'spark', 'bars', 'line', 'split']);

/** A v6 report layout spec, cleaned. -> { spec } or { error }. Private and unknown blocks are dropped, never stored. */
export function cleanSpecV6(sp, act) {
  const s = sp && typeof sp === 'object' ? sp : {};
  if (s.kind !== 'report') return { error: 'Only report layouts can be saved here for now.' };
  const scope = typeof act === 'string' ? act.trim().slice(0, 64) : '';
  if (!scope || scope === 'all') return { error: 'A report layout belongs to one brand.' };
  const template = ['both', 'weekly', 'monthly'].includes(s.template) ? s.template : 'both';
  const compare = s.compare === 'none' ? 'none' : 'previous';
  const model = /^[A-Za-z]{2,40}$/.test(String(s.model || '')) ? String(s.model) : 'lastPlatformClick';
  const seenKey = new Set(), seenSec = new Set(), seenItem = new Set();
  let total = 0;
  const top = [];
  const sections = (Array.isArray(s.sections) ? s.sections : []).slice(0, 8).map((sec, n) => {
    const x = sec && typeof sec === 'object' ? sec : {};
    let id = /^[a-z0-9_]{1,24}$/.test(String(x.id || '')) ? String(x.id) : 's' + (n + 1);
    /* A counter, so a sent id that already looks like a made one (s2_1) can never loop. */
    for (let k = 1; seenSec.has(id); k++) id = 's' + (n + 1) + '_' + k;
    seenSec.add(id);
    const items = [];
    for (const it of Array.isArray(x.items) ? x.items : []) {
      if (total >= 24) break;
      const key = templateKey(it && it.key);
      if (!key || seenKey.has(key)) continue;
      seenKey.add(key); total++;
      let iid = /^[a-z0-9_]{1,24}$/.test(String(it.id || '')) ? String(it.id) : 'i' + total;
      for (let k = 1; seenItem.has(iid); k++) iid = 'i' + total + '_' + k;
      seenItem.add(iid);
      const out = { id: iid, key, block: BLOCK[key].block, size: SIZES.has(it.size) ? it.size : BLOCK[key].size };
      if (SHAPES.has(it.shape)) out.shape = it.shape;
      (BLOCK[key].zone === 'top' ? top : items).push(out);
    }
    return { id, title: String(x.title ?? '').slice(0, 60), items };
  });
  if (!total) return { error: 'A report layout needs at least one block.' };
  /* The opening pair always comes first: nothing sits above How we read it and The numbers. */
  if (top.length) sections[0].items.unshift(...top);
  return { spec: { v: 6, kind: 'report', template, scope, window: 'period', compare, model, sections: sections.filter(x => x.items.length) } };
}

/** The layout a stored row gives a brand's report, or null. Pure. row = a p_dashboard row (spec_json) or a dashRow.
 *  act: the row must be that brand's; period: 'weekly'|'monthly' must fit the template.
 *  -> { v: 1, order } only: the order is already template keys (known, freezable, never private). */
export function layoutFromRow(row, { act, period } = {}) {
  if (!row || typeof row !== 'object') return null;
  let spec = row.spec;
  if (!spec || typeof spec !== 'object') { try { spec = JSON.parse(row.spec_json || 'null'); } catch { spec = null; } }
  if (!isV6(spec) || spec.kind !== 'report') return null;
  const owner = row.act_id !== undefined ? row.act_id : row.act;
  if (act !== undefined && (!owner || owner !== act)) return null;
  const tpl = spec.template || 'both';
  if (period && tpl !== 'both' && tpl !== period) return null;
  const seen = new Set(), keys = [];
  for (const sec of Array.isArray(spec.sections) ? spec.sections : []) for (const it of Array.isArray(sec?.items) ? sec.items : []) {
    const k = templateKey(it && it.key);
    if (k && !seen.has(k)) { seen.add(k); keys.push(k); }
  }
  if (!keys.length) return null;
  const order = [...keys.filter(k => BLOCK[k].zone === 'top'), ...keys.filter(k => BLOCK[k].zone !== 'top')];
  return { v: 1, order };
}

const cfgOf = r => { try { const c = JSON.parse(r?.report_config_json || '{}'); return c && typeof c === 'object' && !Array.isArray(c) ? c : {}; } catch { return {}; } };
/* The brand's report config as a JSON object, in SQL: a missing, empty, broken or non-object config counts as {}. */
export const CFG_SQL = `CASE WHEN json_valid(report_config_json) AND json_type(report_config_json) = 'object' THEN report_config_json ELSE '{}' END`;
/* The brand's chosen layout id; a failed read throws (liveLayout tells "no layout" from "could not look"). */
async function readLayoutId(env, act) {
  const r = await env.DB.prepare(`SELECT report_config_json FROM brand_accounts WHERE act_id = ?1`).bind(act).first();
  const id = cfgOf(r).layout_id;
  return typeof id === 'string' && id ? id : null;
}
/** The brand's chosen layout id (report_config_json.layout_id), or null. */
export async function layoutIdOf(env, act) { return readLayoutId(env, act).catch(() => null); }
/** Set (or clear, null) layout_id on the brand's report config in ONE statement, so a save of the other keys that
 *  lands at the same time is never undone and every other key is kept. */
export async function setLayoutId(env, act, id) {
  const sql = id
    ? `UPDATE brands SET report_config_json = json_set(${CFG_SQL}, '$.layout_id', ?2) WHERE id = ?1`
    : `UPDATE brands SET report_config_json = json_remove(${CFG_SQL}, '$.layout_id') WHERE id = ?1`;
  const st = env.DB.prepare(sql);
  await (id ? st.bind(act, String(id)) : st.bind(act)).run();
  return true;
}
/** The brand's LIVE layout for a period (what a draft shows the team), or null = today's default order.
 *  A database error THROWS (null always means there is no layout to use). */
export async function liveLayout(env, act, period) {
  if (!act) return null;
  const id = await readLayoutId(env, act);
  if (!id) return null;
  await ensureDash(env);
  const row = await env.DB.prepare(`SELECT * FROM p_dashboard WHERE id = ?1`).bind(id).first();
  return layoutFromRow(row, { act, period });
}

export function dashRow(r) {
  let spec = {};
  try { spec = JSON.parse(r.spec_json || '{}'); } catch {}
  return { id: r.id, act: r.act_id, name: r.name, for_who: r.for_who || '', spec, schedule: r.schedule || '', channel: r.channel || '', pinned: !!r.pinned, team_only: !!r.team_only, by: r.created_by || null, created_at: r.created_at, updated_at: r.updated_at, last_posted: r.last_posted || null };
}
const rowIsV6 = r => { try { return isV6(JSON.parse(r?.spec_json || '{}')); } catch { return false; } };
/** A row a client may not see, open, change or delete: the team's own (team_only) or a report layout. */
const hiddenFromClient = r => !!r && (!!r.team_only || rowIsV6(r));

/** client = clientScope(request) (null for the team); only = the brands a limited teammate may see (null = all). */
export async function handleDashboard({ path, request, env, email, client = null, only = null }) {
  const url = new URL(request.url);
  await ensureDash(env);
  const inOnly = act => !only || (!!act && only.has(act));
  const noBrand = () => json({ error: 'You do not have access to that brand.' }, 403);
  if (path === '/api/dashboards' && request.method === 'GET') {
    const act = url.searchParams.get('act') || 'all';
    const v6 = url.searchParams.get('v') === '6';
    const { results } = act === 'all'
      ? await env.DB.prepare(`SELECT * FROM p_dashboard ORDER BY pinned DESC, updated_at DESC`).all()
      : await env.DB.prepare(`SELECT * FROM p_dashboard WHERE act_id = ?1 OR act_id IS NULL ORDER BY pinned DESC, updated_at DESC`).bind(act).all();
    const rows = (results || []).filter(r => (v6 ? rowIsV6(r) : !rowIsV6(r)) && (!client || !hiddenFromClient(r)) && inOnly(r.act_id));
    const out = { dashboards: rows.map(dashRow) };
    if (v6 && !client && act !== 'all' && inOnly(act)) out.report_layout_id = await layoutIdOf(env, act);
    return json(out);
  }
  if (path === '/api/dashboard' && request.method === 'GET') {
    const id = url.searchParams.get('id') || '';
    const r = await env.DB.prepare(`SELECT * FROM p_dashboard WHERE id = ?1`).bind(id).first();
    if (!r || (client && hiddenFromClient(r))) return json({ error: 'No dashboard with that id' }, 404);
    if (!inOnly(r.act_id)) return noBrand();
    return json(dashRow(r));
  }
  if (path === '/api/dashboard' && request.method === 'PUT') {
    const b = await request.json().catch(() => ({}));
    const v6 = isV6(b.spec);
    if (v6 && client) return json({ error: NO_LAYOUT_FOR_CLIENT }, 403);
    const act = b.act && b.act !== 'all' ? String(b.act).slice(0, 64) : null;
    if (!inOnly(act)) return noBrand();
    let id = /^db_[0-9a-f]{10}$/.test(String(b.id || '')) ? b.id : null;
    let have = null;
    if (id) {
      have = await env.DB.prepare(`SELECT * FROM p_dashboard WHERE id = ?1`).bind(id).first();
      if (have && client && hiddenFromClient(have)) return json({ error: 'No dashboard with that id' }, 404);
      if (have && !inOnly(have.act_id)) return noBrand();
      if (have && rowIsV6(have) !== v6) return json({ error: v6 ? 'That id is a dashboard, not a report layout.' : 'That id is a report layout. Save it as a report layout.' }, 400);
      /* A report layout stays with its brand: a save naming another brand never moves it there. */
      if (have && v6 && have.act_id !== act) return json({ error: 'That layout belongs to another brand.' }, 400);
      if (!have) id = null;
    }
    /* A report layout save with no (known) id reuses the brand's layout row: the one report_config_json.layout_id
       names, else the newest v6 report row of that brand. A brand never gets a second layout from a double save. */
    if (v6 && !id && act) {
      const mine = r => !!r && r.act_id === act && rowIsV6(r);
      const lid = await layoutIdOf(env, act);
      let reuse = lid ? await env.DB.prepare(`SELECT * FROM p_dashboard WHERE id = ?1`).bind(lid).first().catch(() => null) : null;
      if (!mine(reuse)) {
        const { results } = await env.DB.prepare(`SELECT * FROM p_dashboard WHERE act_id = ?1 ORDER BY updated_at DESC, created_at DESC`).bind(act).all().catch(() => ({ results: [] }));
        reuse = (results || []).find(r => { if (!mine(r)) return false; try { return JSON.parse(r.spec_json).kind === 'report'; } catch { return false; } }) || null;
      }
      if (mine(reuse)) { id = reuse.id; have = reuse; }
    }
    let name, forWho, spec, schedule, channel, pinned, teamOnly;
    if (v6) {
      const c = cleanSpecV6(b.spec, act);
      if (c.error) return json({ error: c.error }, 400);
      spec = c.spec;
      name = String(b.name || '').trim().slice(0, 120) || 'Report layout';
      forWho = String(b.for_who || '').slice(0, 80);
      schedule = ''; channel = ''; pinned = 0; teamOnly = 1;
    } else {
      name = String(b.name || '').trim().slice(0, 120);
      if (!name) return json({ error: 'A dashboard needs a name.' }, 400);
      spec = cleanSpec(b.spec, act || 'all');
      if (!spec.blocks.length) return json({ error: 'A dashboard needs at least one block it can draw.' }, 400);
      schedule = SCHEDULES.has(String(b.schedule || '')) ? String(b.schedule || '') : '';
      channel = /^[CG][A-Z0-9]{6,}$/.test(String(b.channel || '')) ? String(b.channel) : '';
      pinned = b.pinned === false ? 0 : 1;
      forWho = String(b.for_who || '').slice(0, 80);
      /* A client's save is never team only. A teammate's save keeps the row's flag unless the body names it. */
      teamOnly = client ? 0 : 'team_only' in b ? (b.team_only ? 1 : 0) : (have?.team_only ? 1 : 0);
    }
    if (id) {
      await env.DB.prepare(`UPDATE p_dashboard SET name = ?2, act_id = ?3, for_who = ?4, spec_json = ?5, schedule = ?6, channel = ?7, pinned = ?8, team_only = ?9, updated_at = datetime('now') WHERE id = ?1`)
        .bind(id, name, act, forWho, JSON.stringify(spec), schedule, channel, pinned, teamOnly).run();
    } else {
      id = 'db_' + hex(10);
      await env.DB.prepare(`INSERT INTO p_dashboard (id, act_id, name, for_who, spec_json, schedule, channel, pinned, created_by, team_only) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`)
        .bind(id, act, name, forWho, JSON.stringify(spec), schedule, channel, pinned, email || null, teamOnly).run();
    }
    const r = await env.DB.prepare(`SELECT * FROM p_dashboard WHERE id = ?1`).bind(id).first();
    const out = dashRow(r);
    if (v6 && !client) {
      /* use: true = this is the brand's report layout from now on (the builder's autosave sends it). */
      if (b.use === true) await setLayoutId(env, act, id);
      out.report_layout_id = await layoutIdOf(env, act);
    }
    return json(out);
  }
  if (path === '/api/dashboard' && request.method === 'DELETE') {
    const id = url.searchParams.get('id') || '';
    const r = await env.DB.prepare(`SELECT * FROM p_dashboard WHERE id = ?1`).bind(id).first();
    if (r && client && hiddenFromClient(r)) return json({ error: 'No dashboard with that id' }, 404);
    if (r && !inOnly(r.act_id)) return noBrand();
    await env.DB.prepare(`DELETE FROM p_dashboard WHERE id = ?1`).bind(id).run();
    /* A brand whose report layout this was goes back to today's default order. */
    if (r && r.act_id && (await layoutIdOf(env, r.act_id)) === id) await setLayoutId(env, r.act_id, null);
    return json({ ok: true });
  }
  /* PUT /api/report-layout { act, layout_id }: pick (or clear, null) the brand's report layout. Team only: not on
     CLIENT_RULES, and refused here too. */
  if (path === '/api/report-layout' && request.method === 'PUT') {
    if (client) return json({ error: NO_LAYOUT_FOR_CLIENT }, 403);
    const b = await request.json().catch(() => ({}));
    const act = typeof b.act === 'string' && b.act && b.act !== 'all' ? b.act.slice(0, 64) : null;
    if (!act) return json({ error: 'Pick a brand first.' }, 400);
    if (!inOnly(act)) return noBrand();
    const brand = await env.DB.prepare(`SELECT act_id FROM brand_accounts WHERE act_id = ?1`).bind(act).first().catch(() => null);
    if (!brand) return json({ error: 'unknown account' }, 404);
    const lid = b.layout_id == null || b.layout_id === '' ? null : String(b.layout_id);
    if (lid) {
      const r = /^db_[0-9a-f]{10}$/.test(lid) ? await env.DB.prepare(`SELECT * FROM p_dashboard WHERE id = ?1`).bind(lid).first() : null;
      if (!r) return json({ error: 'No layout with that id.' }, 404);
      let sp = null; try { sp = JSON.parse(r.spec_json || 'null'); } catch {}
      if (!isV6(sp) || sp.kind !== 'report') return json({ error: 'That is not a report layout.' }, 400);
      if (r.act_id !== act) return json({ error: 'That layout belongs to another brand.' }, 400);
    }
    await setLayoutId(env, act, lid);
    return json({ ok: true, report_layout_id: lid });
  }
  return null;
}
