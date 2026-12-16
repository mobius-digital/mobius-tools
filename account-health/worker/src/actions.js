/* ACTION ITEMS (2026-10-13). The team's to-do list lives in Locus, not Asana.
 *
 * Cole, 2026-10-13: "if there are tasks inside Locus, why aren't we moving everything inside Locus." The Asana round
 * trip (Locus writes a task, reads it back, reminds in Slack) was pointless when Locus is the one tracking. So every
 * team item from a call (meetings.js confirm), the Monday page's add box, Today's "Something else" and the Strategist
 * is one row in `p_action` on the shared D1. Locus Work > Action items draws them; Slack reminds the owner.
 *
 * Table p_action (created on first use; asana_url added by a guarded ALTER):
 *   id, act_id ('' = agency-wide), text, owner (first name), owner_email, due (YYYY-MM-DD),
 *   kind team | brief | client | client_owes (brief = a numbered task made in the brand's Asana Creative Brief
 *   section on confirm; the row carries asana_gid + asana_url so the list links it), status open | done | dropped,
 *   source meeting | monday | today | strategist | manual, source_id (meeting id, today row key...),
 *   asana_gid (only while a mirror runs; nothing writes it today), done_at, done_by, done_how (tick | slack | auto:<signal>),
 *   reminded_on (the Central day the last reminder went), slack_channel + slack_ts (the reminder line, so a ✅ on it works),
 *   detail (2026-10-20, the tasks audit: a task is a SHORT title that reads at a glance plus the details underneath, like
 *   Asana; every writer splits a long line with splitTitle so the list, the board and the morning card stay one line each),
 *   created_at, created_by, area (2026-10-13 fourth pass: ads | email | organic | site | ops | client, '' = Other, NULL = not
 *   judged yet; the call extractor sets it, quick add sets it, and actionTick has Haiku judge any open row still NULL).
 *
 * Routes (admin, team only; not on brandguard CLIENT_RULES, and refused for a client scope here too):
 *   GET  /api/actions?act=<brand|all|''>&status=open|done|all
 *   POST /api/actions        {act, text, owner, due, kind, source, source_id}
 *   POST /api/actions/done   {id, done}
 *   POST /api/actions/edit   {id, text, owner, due, kind, act, area}
 *   POST /api/actions/quick  {text, act?} one line typed in Work > Tasks; Haiku reads brand, owner, due and area out of it,
 *                            and any failure keeps the raw words as the task (never lost, never blocked)
 *   POST /api/actions/areas  judge the area of open rows that have none (the hourly tick does this too)
 *
 * Reminders (actionTick, hourly, from settings.actionHour (7 Central) until noon, switch settings.actionRemind = 'off'):
 * the morning an item is due (and every morning it is overdue, never more than once a day) one Slack line per owner per
 * brand in the brand's INTERNAL channel (agency-wide items go to strategistChannel; no channel = a DM to the owner by the
 * roster email), with a Done button per item (action id `act_done`, routed by slack-router like idea_*). A ✅ reaction on
 * that line marks every item in it done (handleReaction, from the reaction_added event).
 */

import { laneBlocks, laneOfArea } from './lane.js';
import { jobOn } from './jobflags.js';
import { personAllows } from './notifyareas.js';
const LOCUS = 'https://mobiuslocus.com/profit/';
const SQL = [
  `CREATE TABLE IF NOT EXISTS p_action (
    id            TEXT PRIMARY KEY,
    act_id        TEXT NOT NULL DEFAULT '',
    text          TEXT NOT NULL,
    owner         TEXT NOT NULL DEFAULT '',
    owner_email   TEXT,
    due           TEXT NOT NULL DEFAULT '',
    kind          TEXT NOT NULL DEFAULT 'team',
    status        TEXT NOT NULL DEFAULT 'open',
    source        TEXT NOT NULL DEFAULT 'manual',
    source_id     TEXT,
    asana_gid     TEXT,
    done_at       TEXT,
    done_by       TEXT,
    done_how      TEXT,
    reminded_on   TEXT,
    slack_channel TEXT,
    slack_ts      TEXT,
    created_at    TEXT NOT NULL,
    created_by    TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS p_action_open ON p_action (status, act_id, due)`,
];
let ensured = false;
/** Tests that swap in a fresh database call this so the tables are made again. */
export const _resetEnsured = () => { ensured = false; };
export async function ensureActions(env) {
  if (ensured) return;
  for (const s of SQL) await env.DB.prepare(s).run();
  await env.DB.prepare(`ALTER TABLE p_action ADD COLUMN asana_url TEXT`).run().catch(() => {});   // 2026-10-13: Brief items link their Asana task
  await env.DB.prepare(`ALTER TABLE p_action ADD COLUMN area TEXT`).run().catch(() => {});        // 2026-10-13 fourth pass: Tasks groups by it
  await env.DB.prepare(`ALTER TABLE p_action ADD COLUMN detail TEXT`).run().catch(() => {});      // 2026-10-20: the details under a short title
  ensured = true;
}

/* The team, by first name (the owner field) and the email Slack knows them by. */
export const ROSTER = [
  { name: 'Cole', email: 'cole@go-mobius-digital.com' }, { name: 'Ahsan', email: 'ahsan@go-mobius-digital.com' },
  { name: 'Noma', email: 'molifenomaqhawe36@gmail.com' }, { name: 'William', email: 'william@go-mobius-digital.com' },
  { name: 'Ravo', email: 'schubertchannel123@gmail.com' }, { name: 'Radhesh', email: '' }, { name: 'Hamza', email: '' },
];
const KINDS = ['team', 'brief', 'client', 'client_owes'];
/* The part of the business a task touches. The model judges it from the words; nothing here matches keywords. */
export const AREAS = ['ads', 'email', 'organic', 'site', 'ops', 'client'];
export const AREA_RULE = `area = the part of the business the task touches: ads (paid ads: budgets, launches, naming, audiences, creative in the account), email (flows, campaigns, Klaviyo, SMS), organic (social posts, creators, community), site (discounts, pages, offers, the theme, checkout), ops (admin, setup, docs, billing, Amazon listings, anything internal), client (sending or sharing something with the client, a call with them). '' when none fits.`;
const areaOf = a => AREAS.includes(a) ? a : (a === '' ? '' : null);
const HAIKU = 'claude-haiku-5-5';
const SOURCES = ['meeting', 'monday', 'today', 'strategist', 'manual', 'checkin'];
const now = () => new Date().toISOString();
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const sEsc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ymdOk = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
/** A task is a short title and the details under it. A long line (a sentence with its reasons, a bracket, "Plan: ...")
 *  is cut at its first natural break into the two, so nothing typed is lost and the list reads one line per task.
 *  Returns {text, detail}. 2026-10-20 (Cole: "so much text on there; if you want details, you click into it"). */
export const TITLE_MAX = 90;
export function splitTitle(raw, detail) {
  const text = clean(raw, 300), extra = clean(detail, 2000);
  if (!text || text.length <= TITLE_MAX) return { text, detail: extra };
  const breaks = [/\. (?=[A-Z(])/, / \((?=[^)]{12,})/, /: (?=[A-Za-z])/, /; /, /, (?=(?:from|because|so that|which|using|with|and then|then) )/];
  let cut = -1;
  for (const re of breaks) { const m = re.exec(text); if (m && m.index >= 18 && m.index <= TITLE_MAX && (cut < 0 || m.index < cut)) cut = m.index; }
  if (cut < 0) {
    /* No sentence break: the last clause joiner before the limit (", aimed at", " with", " to draw"), else the last space. */
    const head = text.slice(0, TITLE_MAX);
    let j = -1;
    for (const re of [/, (?=[a-z])/g, / (?:with|to|for|from|using|so|that|aimed|and) /g]) { let m; while (j < 0 && (m = re.exec(head))) if (m.index >= 30) j = m.index; }
    const sp = head.lastIndexOf(' ');
    cut = j >= 30 ? j : sp > 30 ? sp : TITLE_MAX;
  }
  const title = text.slice(0, cut).replace(/[\s,;:.(]+$/, '').trim();
  let rest = text.slice(cut).replace(/^[\s,;:.]+/, '').trim();
  const balanced = t => { let n = 0; for (const ch of t) { if (ch === '(') n++; else if (ch === ')') { n--; if (n < 0) return false; } } return n === 0; };
  if (/^\(/.test(rest) && /\)$/.test(rest) && balanced(rest.slice(1, -1))) rest = rest.slice(1, -1).trim();
  return { text: title || text.slice(0, TITLE_MAX), detail: [rest, extra].filter(Boolean).join('\n') };
}
const newId = () => 'ac_' + Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2, '0')).join('');
const ownerName = s => { const w = clean(s, 40).toLowerCase(); const r = ROSTER.find(x => x.name.toLowerCase() === w); return r ? r.name : clean(s, 40); };
const emailOf = name => (ROSTER.find(x => x.name.toLowerCase() === String(name || '').toLowerCase()) || {}).email || null;
const centralToday = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })).toISOString().slice(0, 10);
const md = s => ymdOk(s) ? new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
async function getSetting(env, k) { const r = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(k).first().catch(() => null); return r?.value ?? null; }
async function putSetting(env, k, v) { await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(k, String(v)).run(); }

/* ---------- rows ---------- */
export async function addAction(env, it) {
  await ensureActions(env);
  const cut = splitTitle(it.text, it.detail);
  const row = {
    id: newId(), act_id: String(it.act || it.act_id || ''), text: cut.text, detail: cut.detail || null, owner: ownerName(it.owner), due: ymdOk(it.due) ? it.due : '',
    kind: KINDS.includes(it.kind) ? it.kind : 'team', source: SOURCES.includes(it.source) ? it.source : 'manual', source_id: it.source_id ? clean(it.source_id, 120) : null,
    created_at: now(), created_by: it.created_by ? clean(it.created_by, 120) : null,
    asana_gid: it.asana_gid ? String(it.asana_gid) : null, asana_url: it.asana_url ? String(it.asana_url).slice(0, 300) : null,
    area: areaOf(it.area),
  };
  if (!row.text) throw Object.assign(new Error('Write the item first.'), { status: 400 });
  row.owner_email = emailOf(row.owner);
  await env.DB.prepare(`INSERT INTO p_action (id, act_id, text, owner, owner_email, due, kind, status, source, source_id, created_at, created_by, asana_gid, asana_url, area, detail) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'open', ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`)
    .bind(row.id, row.act_id, row.text, row.owner, row.owner_email, row.due, row.kind, row.source, row.source_id, row.created_at, row.created_by, row.asana_gid, row.asana_url, row.area, row.detail).run();
  const out = { ...row, status: 'open', url: itemUrl(row) };
  /* noPlace (2026-12-01, the v6 Meetings Finish): no place hook (Cole's calendar block: a model call and a Google
     Calendar write); the daily block roll places the task later */
  if (it.noPlace === true) return out;
  return { ...out, ...(await runPlaced(env, out)) };
}

/* Anything that files a new or re-dated row somewhere else (Cole's calendar blocks, blocks.js). Registered once by
   worker.js; a hook returns extra fields for the answer ({calendar: {...}}); a failing hook never fails the write. */
const PLACE_HOOKS = [];
export function onActionPlaced(fn) { if (typeof fn === 'function') PLACE_HOOKS.push(fn); }
async function runPlaced(env, row) {
  const extra = {};
  for (const h of PLACE_HOOKS) Object.assign(extra, (await Promise.resolve().then(() => h(env, row)).catch(e => { console.log('place hook:', e.message); return null; })) || {});
  return extra;
}
export const itemUrl = r => `${LOCUS}?open=actions${r.act_id ? `&act=${encodeURIComponent(r.act_id)}` : ''}&item=${encodeURIComponent(r.id)}`;

export async function listActions(env, { act = 'all', status = 'open', since = 60 } = {}) {
  await ensureActions(env);
  const where = [], bind = [];
  if (act !== 'all') { where.push(`act_id = ?${bind.length + 1}`); bind.push(String(act)); }
  if (status === 'open') where.push(`status = 'open'`);
  else if (status === 'done') { where.push(`status != 'open' AND done_at >= ?${bind.length + 1}`); bind.push(new Date(Date.now() - since * 864e5).toISOString()); }
  const sql = `SELECT * FROM p_action${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, CASE WHEN due = '' THEN 1 ELSE 0 END, due, created_at`;
  const q = env.DB.prepare(sql);
  const { results } = await (bind.length ? q.bind(...bind) : q).all();
  return (results || []).map(r => ({ ...r, url: itemUrl(r) }));
}

/* Anything that wants to know a row was done or opened again (the morning card strikes its line, morningcard.js).
   Registered once by worker.js; a failing hook never fails the tick or the tap. */
const DONE_HOOKS = [];
export function onActionDone(fn) { if (typeof fn === 'function') DONE_HOOKS.push(fn); }
export async function markDone(env, id, done, { by, how, quiet } = {}) {
  await ensureActions(env);
  const r = await env.DB.prepare(`SELECT * FROM p_action WHERE id = ?1`).bind(String(id || '')).first();
  if (!r) throw Object.assign(new Error('No such item.'), { status: 404 });
  /* v6 writes audit WRITES-28 (2026-12-01): the answer is the row as written (done_at, done_by, done_how), not the row
     from before the update with only the status changed */
  const at = now(), byName = clean(by, 120) || null, howWord = clean(how, 40) || 'tick';
  if (done === false) await env.DB.prepare(`UPDATE p_action SET status = 'open', done_at = NULL, done_by = NULL, done_how = NULL WHERE id = ?1`).bind(r.id).run();
  else await env.DB.prepare(`UPDATE p_action SET status = 'done', done_at = ?2, done_by = ?3, done_how = ?4 WHERE id = ?1`).bind(r.id, at, byName, howWord).run();
  const out = done === false ? { ...r, status: 'open', done_at: null, done_by: null, done_how: null } : { ...r, status: 'done', done_at: at, done_by: byName, done_how: howWord };
  if (!quiet) for (const h of DONE_HOOKS) await Promise.resolve().then(() => h(env, out)).catch(() => {});
  return out;
}

export async function editAction(env, id, patch) {
  await ensureActions(env);
  const r = await env.DB.prepare(`SELECT * FROM p_action WHERE id = ?1`).bind(String(id || '')).first();
  if (!r) throw Object.assign(new Error('No such item.'), { status: 404 });
  const next = {
    text: 'text' in patch ? clean(patch.text, TITLE_MAX + 60) : r.text,
    detail: 'detail' in patch ? (clean(patch.detail, 2000) || null) : (r.detail ?? null),
    owner: 'owner' in patch ? ownerName(patch.owner) : r.owner,
    due: 'due' in patch ? (ymdOk(patch.due) ? patch.due : '') : r.due,
    kind: 'kind' in patch && KINDS.includes(patch.kind) ? patch.kind : r.kind,
    act_id: 'act' in patch ? String(patch.act || '') : r.act_id,
    status: patch.status === 'dropped' ? 'dropped' : r.status,
    area: 'area' in patch ? (areaOf(patch.area) ?? '') : r.area,
  };
  if (!next.text) throw Object.assign(new Error('The item needs words.'), { status: 400 });
  /* A new due date is a new reminder. */
  const remind = next.due !== r.due ? null : r.reminded_on;
  await env.DB.prepare(`UPDATE p_action SET text = ?2, owner = ?3, owner_email = ?4, due = ?5, kind = ?6, act_id = ?7, status = ?8, reminded_on = ?9, area = ?10, detail = ?11 WHERE id = ?1`)
    .bind(r.id, next.text, next.owner, emailOf(next.owner), next.due, next.kind, next.act_id, next.status, remind, next.area ?? null, next.detail).run();
  const out = { ...r, ...next, url: itemUrl({ ...r, ...next }) };
  /* A new owner, date, brand or wording can mean a different block (or none): place it again. */
  const moved = next.owner !== r.owner || next.due !== r.due || next.act_id !== r.act_id || next.text !== r.text || next.status !== r.status;
  return moved ? { ...out, ...(await runPlaced(env, { ...out, was: r })) } : out;
}

/** Open items grouped per brand (agency-wide first), the shape the Calls page and the Monday screen read. */
export async function openItems(env, d) {
  const rows = await listActions(env, { act: 'all', status: 'open' });
  const brands = await d.listBrands(env);
  const nameOf = id => id ? (brands.find(b => b.act_id === id)?.name || id) : 'Agency-wide';
  const by = new Map();
  for (const r of rows) {
    if (!by.has(r.act_id)) by.set(r.act_id, { brand_id: r.act_id, name: nameOf(r.act_id), items: [] });
    by.get(r.act_id).items.push({ id: r.id, name: r.text, text: r.text, detail: r.detail || '', owner: r.owner, due: r.due, kind: r.kind, area: r.area || '', source: r.source, source_id: r.source_id, url: r.url, asana_url: r.asana_url || null, created: String(r.created_at || '').slice(0, 10) });
  }
  return [...by.values()].sort((a, b) => (a.brand_id ? 1 : 0) - (b.brand_id ? 1 : 0) || a.name.localeCompare(b.name));
}

/* ---------- quick add and the area judge (Haiku 5.5, a fraction of a cent each) ---------- */
async function haiku(env, d, system, user, schema, max = 800) {
  if (!env.ANTHROPIC_API_KEY || !d.xfetch) throw new Error('no model');
  const r = await d.xfetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: HAIKU, max_tokens: max, system, output_config: { format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content: user }] }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || `Claude HTTP ${r.status}`);
  const out = safe((j.content || []).filter(b => b.type === 'text').map(b => b.text).join(''));
  if (!out) throw new Error('empty');
  return out;
}
const QUICK_SCHEMA = { type: 'object', additionalProperties: false, required: ['act', 'text', 'detail', 'owner', 'due', 'area'],
  properties: { act: { type: 'string' }, text: { type: 'string' }, detail: { type: 'string' }, owner: { type: 'string' }, due: { type: 'string' }, area: { type: 'string', enum: [...AREAS, ''] } } };
/** One typed line -> {act, text, owner, due, area}. Any failure (no key, budget, a bad answer) = the raw words as the task,
 *  with the brand the page was on. Never throws. */
export async function parseQuick(env, d, raw, { act = '', today } = {}) {
  const text = clean(raw, 300);
  const fallback = { act: String(act || ''), ...splitTitle(text), owner: '', due: '', area: null, parsed: false };
  if (!text) return fallback;
  try {
    if (d.canAfford && !d.canAfford(2)) return fallback;
    const brands = await d.listBrands(env);
    const day = today || (d.centralDate ? d.centralDate() : centralToday());
    const dow = new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    const system = `You read one line a Mobius Digital team member typed into their task list and split it into fields. Plain words, no em dashes.
BRANDS (act = the id, '' when no brand is named or meant): ${brands.map(b => `${b.act_id} = ${b.name}`).join('; ')}.
TEAM (owner = one of these first names when the line names or clearly means them, else ''): ${ROSTER.map(r => r.name).join(', ')}.
TODAY is ${day} (${dow}). due = YYYY-MM-DD when the line gives a day ("by Wed", "tomorrow", "Friday", "end of week" = this Friday), else ''.
text = the task as a SHORT title: starts with a verb, at most 8 words, specific enough to tick off, without the brand name, the owner or the date words ("Raise Prospecting 1 to $400/day").
detail = everything else the line says that the title left out (the reason, the numbers, a link, what exactly), in the person's own words; '' when the title holds it all.
${AREA_RULE}`;
    /* 2026-11-03: about 1 in 3 lines came back unparsed (no brand, so a Lucky task landed in Mobius · Build); one retry
       with more room fixes it. */
    const o = await haiku(env, d, system, text, QUICK_SCHEMA, 400).catch(() => haiku(env, d, system, text, QUICK_SCHEMA, 1000));
    const ids = new Set(brands.map(b => b.act_id));
    const owner = ROSTER.find(r => r.name.toLowerCase() === String(o.owner || '').toLowerCase())?.name || '';
    const cut = splitTitle(clean(o.text, 300) || text, o.detail);
    return { act: ids.has(o.act) ? o.act : String(act || ''), text: cut.text, detail: cut.detail, owner, due: ymdOk(o.due) ? o.due : '', area: areaOf(o.area) ?? '', parsed: true };
  } catch { return fallback; }
}

const AREA_SCHEMA = { type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'area'], properties: { id: { type: 'string' }, area: { type: 'string', enum: [...AREAS, ''] } } } } } };
/** Open rows with no area yet (older rows, Today's "Something else", the Strategist) get one, 60 at a time. */
export async function judgeAreas(env, d, { limit = 60 } = {}) {
  await ensureActions(env);
  const { results } = await env.DB.prepare(`SELECT id, text FROM p_action WHERE status = 'open' AND area IS NULL AND kind != 'brief' ORDER BY created_at LIMIT ?1`).bind(limit).all();
  const rows = results || [];
  if (!rows.length) return { judged: 0 };
  if (d.canAfford && !d.canAfford(3)) return { deferred: 'budget' };
  const o = await haiku(env, d, `You sort a digital marketing agency's tasks. For each task give its area. ${AREA_RULE}`, rows.map(r => `${r.id}: ${r.text}`).join('\n'), AREA_SCHEMA, 3000);
  const ids = new Set(rows.map(r => r.id));
  let n = 0;
  for (const it of o.items || []) if (ids.has(it.id)) { await env.DB.prepare(`UPDATE p_action SET area = ?2 WHERE id = ?1 AND area IS NULL`).bind(it.id, areaOf(it.area) ?? '').run(); n++; }
  return { judged: n };
}

/* ---------- the reminders ---------- */
const DONE_BTN = (r, n) => ({ type: 'button', action_id: `act_done_${n}`, text: { type: 'plain_text', text: `Done: ${clean(r.text, 28)}${r.text.length > 28 ? '…' : ''}` }, value: JSON.stringify({ id: r.id }) });
/** One owner's line for one brand: the items due today and the ones overdue, a Done button each (5 at most, Slack's limit).
 *  tag (optional) = the owner's Slack tag (<@U...>), so a line in the morning card's thread notifies them. */
export function reminderMessage(brandName, owner, items, today, tag) {
  const late = items.filter(i => i.due < today), due = items.filter(i => i.due === today);
  /* 2026-11-09 (the lane format, lane.js): "*EMAIL · Dartee*", the owner tagged with the ask, Done buttons under it. One
     task = the task itself is the ask ("Why: was due Nov 6" when late); several = the count, and each Done button carries
     its title (the morning card above already lists them). The plain text (notifications, the index) keeps every line. */
  const lane = laneOf(items);
  const one = items.length === 1 ? items[0] : null;
  const count = [due.length ? `${due.length} due today` : '', late.length ? `${late.length} overdue` : ''].filter(Boolean).join(', ');
  const ask = one ? `${one.kind === 'brief' ? 'Brief: ' : ''}${sEsc(one.text)}` : `Finish ${items.length} tasks: ${count}`;
  const why = one ? (one.due < today ? `was due ${md(one.due)}` : 'due today') : (items.length > 4 ? `${items.length - 4} more in Locus` : '');
  const btns = items.slice(0, 4).map((r, n) => DONE_BTN(r, n));
  btns.push({ type: 'button', action_id: 'noop_open', text: { type: 'plain_text', text: 'Open in Locus' }, url: `${LOCUS}?open=actions${items[0].act_id ? `&act=${encodeURIComponent(items[0].act_id)}` : ''}` });
  const m = laneBlocks({ lane, brand: brandName || 'Agency', who: tag || owner, ask, why, buttons: btns });
  const text = [m.text, ...items.map(i => `• ${i.kind === 'brief' ? 'Brief: ' : ''}${sEsc(i.text)}${i.due < today ? ` _(was due ${md(i.due)})_` : ''}`)].join('\n');
  return { text, blocks: m.blocks };
}
/** The lane a set of tasks belongs to: the most common one from their areas; none known = OPS. */
function laneOf(items) {
  const n = {};
  for (const i of items) { const l = laneOfArea(i.area, i.kind); if (l) n[l] = (n[l] || 0) + 1; }
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'OPS';
}
/** The "*LANE · Brand*" line of a posted reminder, so a redraw keeps it. */
const laneHeadOf = msg => {
  const b = msg?.blocks?.[0];
  /* A house style reminder starts with a plain header "OPS · Brand: the ask"; the redraw keeps "*OPS · Brand*". */
  if (b?.type === 'header') {
    const h = String(b.text?.text || '');
    const i = h.indexOf(': ');
    const lb = i > 0 ? h.slice(0, i) : '';
    return /^[A-Z ]+ · .+/.test(lb) ? `*${lb}*` : '';
  }
  const t = String(b?.text?.text || '').split('\n')[0];
  return /^\*[A-Z ]+ · .+\*$/.test(t) ? t : '';
};

export async function actionTick(env, d) {
  const areas = await judgeAreas(env, d).catch(e => ({ error: e.message }));
  /* 2026-11-26: the Slack reminders are a quiet job (jobflags.js jobOn:taskReminders); judgeAreas above still runs.
     The bell tasks row and My day say it now. */
  if (!(await jobOn(env, 'taskReminders'))) return { skipped: 'quiet', areas };
  if ((await getSetting(env, 'actionRemind')) === 'off') return { skipped: 'off', areas };
  const hour = d.centralHour();
  const from = +(await getSetting(env, 'actionHour')) || 7;
  if (hour < from || hour > 12) return { skipped: 'not the morning' };
  if (!d.canAfford(30)) return { deferred: 'budget' };
  await ensureActions(env);
  const today = d.centralDate ? d.centralDate() : centralToday();
  const { results } = await env.DB.prepare(`SELECT * FROM p_action WHERE status = 'open' AND due != '' AND due <= ?1 AND (reminded_on IS NULL OR reminded_on != ?1) ORDER BY act_id, owner, due`).bind(today).all();
  /* 2026-11-20 (Cole: "so much noise"): an overdue task is reminded on its due day, the day after, at 3 and at 7 days
     late, then never again (it stays open in Locus). "Plan Mobius content system" had come every morning since it slipped. */
  const lateBy = due => Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(due + 'T12:00:00Z')) / 864e5);
  const rows = (results || []).filter(r => [0, 1, 3, 7].includes(lateBy(r.due)));
  if (!rows.length) return { posted: 0 };
  const brands = await d.listBrands(env);
  const strat = await getSetting(env, 'strategistChannel');
  const groups = new Map();
  for (const r of rows) { const k = `${r.act_id}|${r.owner}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const out = { posted: 0, skipped: [], errors: [] };
  for (const [k, items] of groups) {
    if (!d.canAfford(10)) { out.deferred = 'budget'; break; }
    const [act, owner] = k.split('|');
    const brand = act ? brands.find(b => b.act_id === act) : null;
    /* Where: the brand's internal channel; agency-wide items go to the Strategist channel; neither = the owner's DM. */
    /* A one-channel brand (its internal channel is the client's) has no internal channel here: the owner's DM instead (2026-10-19). */
    let channel = act ? (brand?.slack_channel && brand.slack_channel !== brand.brief_channel ? brand.slack_channel : null) : (strat || null);
    if (!channel) {
      const email = items[0].owner_email || emailOf(owner);
      /* 2026-12-06 (notifyareas.js): the owner's DM only when they did not save Tasks with "Due today or late" or Slack off */
      if (email && !(await personAllows(env, email, 'tasks', 'due', 'slack'))) { out.skipped.push({ act, owner, why: 'their notification settings' }); continue; }
      if (email && d.slackApi) { const u = await d.slackApi(env, 'users.lookupByEmail', { email }).catch(() => null); if (u?.ok && u.user?.id && !u.user.is_bot) channel = u.user.id; }
    }
    if (!channel) { out.skipped.push({ act, owner, why: 'no channel' }); continue; }
    /* A brand's line goes under today's morning card when there is one (teamPost: a reply, the owner tagged). */
    const tag = d.teamPost && act && d.tagOf ? await d.tagOf(env, owner).catch(() => null) : null;
    const msg = reminderMessage(brand ? brand.name : (act ? act : ''), owner, items, today, tag);
    try {
      const r = d.teamPost && act ? await d.teamPost(env, channel, msg.text, msg.blocks, { username: 'Locus' }) : await d.slackPost(env, channel, msg.text, msg.blocks, { username: 'Locus' });
      const ts = r && (r.ts || r.message?.ts) || null;
      for (const it of items) await env.DB.prepare(`UPDATE p_action SET reminded_on = ?2, slack_channel = ?3, slack_ts = ?4 WHERE id = ?1`).bind(it.id, today, channel, ts).run();
      out.posted++;
    } catch (e) { out.errors.push({ act, owner, error: e.message }); }
  }
  return out;
}

/* ---------- Slack: the Done button and the ✅ reaction ---------- */
/** The reminder line, redrawn after a tap: done items struck through, buttons only for what is still open. */
function redraw(items, today, by, lane = '') {
  const open = items.filter(i => i.status === 'open');
  const lines = items.map(i => i.status === 'open' ? `• ${sEsc(i.text)}${i.due && i.due < today ? ` _(was due ${md(i.due)})_` : ''}` : `• ~${sEsc(i.text)}~ ✓${i.done_by ? ` ${sEsc(i.done_by)}` : ''}`);
  const head = open.length ? `*${sEsc(items[0].owner || 'Nobody owns these')}*, ${open.length} still open.` : `*${sEsc(items[0].owner || '')}* ✓ All done${by ? ` (${sEsc(by)})` : ''}.`;
  const text = [lane, head, ...lines].filter(Boolean).join('\n');
  const blocks = [{ type: 'section', text: { type: 'mrkdwn', text: text.slice(0, 2900) } }];
  if (open.length) blocks.push({ type: 'actions', elements: open.slice(0, 4).map((r, n) => DONE_BTN(r, n)).concat([{ type: 'button', action_id: 'noop_open', text: { type: 'plain_text', text: 'Open in Locus' }, url: `${LOCUS}?open=actions${items[0].act_id ? `&act=${encodeURIComponent(items[0].act_id)}` : ''}` }]) });
  return { text, blocks };
}
export async function slackName(env, d, userId) {
  if (!userId || !d.slackApi) return userId || null;
  const u = await d.slackApi(env, 'users.info', { user: userId }).catch(() => null);
  return u?.user?.profile?.display_name || u?.user?.real_name || u?.user?.name || userId;
}
export async function handleActionButton(env, ctx, payload, d, { ACK, xfetch }) {
  const tap = (payload.actions || []).find(a => /^act_done/.test(a.action_id || ''));
  const id = tap ? String((safe(tap.value) || {}).id || '') : '';
  if (!id) return ACK();
  ctx.waitUntil((async () => {
    await ensureActions(env);
    const who = await slackName(env, d, payload.user?.id);
    const r = await markDone(env, id, true, { by: who, how: 'slack' }).catch(() => null);
    if (!r || !payload.response_url) return;
    const ts = payload.container?.message_ts || payload.message?.ts || null, ch = payload.container?.channel_id || payload.channel?.id || null;
    const { results } = ts && ch ? await env.DB.prepare(`SELECT * FROM p_action WHERE slack_channel = ?1 AND slack_ts = ?2 ORDER BY due, created_at`).bind(ch, ts).all() : { results: [r] };
    const items = results && results.length ? results : [r];
    const msg = redraw(items, centralToday(), who, laneHeadOf(payload.message));
    await xfetch(payload.response_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ replace_original: true, text: msg.text, blocks: msg.blocks }) }).catch(() => {});
  })());
  return ACK();
}
const safe = s => { try { return JSON.parse(s); } catch { return null; } };
const CHECKS = new Set(['white_check_mark', 'heavy_check_mark', 'ballot_box_with_check', 'heavy_check_mark', 'check']);
/** reaction_added on a reminder line: every open item behind that message is done. Anything else is ignored. */
export async function handleReaction(env, d, ev) {
  if (!ev || ev.type !== 'reaction_added' || !CHECKS.has(String(ev.reaction || ''))) return { ignored: ev?.reaction || 'no reaction' };
  const ch = ev.item?.channel, ts = ev.item?.ts;
  if (!ch || !ts) return { ignored: 'no item' };
  await ensureActions(env);
  const { results } = await env.DB.prepare(`SELECT * FROM p_action WHERE slack_channel = ?1 AND slack_ts = ?2 AND status = 'open'`).bind(ch, ts).all();
  if (!results || !results.length) return d.cardReaction ? d.cardReaction(env, ev) : { ignored: 'not a reminder' };
  const who = await slackName(env, d, ev.user);
  for (const r of results) await markDone(env, r.id, true, { by: who, how: 'slack' });
  /* Redraw the line so it reads done (chat.update needs the bot's own message, which a reminder is). */
  if (d.slackApi) {
    const all = (await env.DB.prepare(`SELECT * FROM p_action WHERE slack_channel = ?1 AND slack_ts = ?2 ORDER BY due, created_at`).bind(ch, ts).all()).results || results;
    const msg = redraw(all, centralToday(), who);
    await d.slackApi(env, 'chat.update', { channel: ch, ts, text: msg.text, blocks: msg.blocks }).catch(() => {});
  }
  return { done: results.length, by: who };
}

/* ---------- routes ---------- */
/* A task given to someone else (2026-12-15, tasks v2): one Slack DM to its new owner, so a hand-off is never silent.
   Never for a task you give yourself, never for a person with no Slack id. Switch: settings jobOn:assignDm = 'off'.
   Answers 'sent', 'skipped' or the Slack error; a failure never fails the write. */
export async function assignDm(env, d, item, whoEmail) {
  try {
    if (!item || !item.owner || item.status !== 'open') return 'skipped';
    const me = ROSTER.find(r => r.email && r.email.toLowerCase() === String(whoEmail || '').toLowerCase());
    if (me && me.name.toLowerCase() === item.owner.toLowerCase()) return 'skipped';
    if ((await getSetting(env, 'jobOn:assignDm')) === 'off' || !d.slackApi) return 'skipped';
    const { slackIdOf } = await import('./morningcard.js');
    const uid = await slackIdOf(env, d, item.owner);
    if (!uid) return 'skipped';
    const brand = item.act_id ? ((await d.listBrands(env).catch(() => [])).find(b => b.act_id === item.act_id) || {}).name : '';
    const from = me ? me.name : 'Someone on the team';
    const due = item.due ? `, due ${md(item.due)}` : '';
    const link = `${LOCUS}v6/#/agency/all/tasks/index?item=${encodeURIComponent(item.id)}`;
    const text = `${from} gave you a task${brand ? ` for ${brand}` : ''}: ${item.text}${due}`;
    const r = await d.slackApi(env, 'chat.postMessage', { channel: uid, text, unfurl_links: false, blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*${sEsc(from)} gave you a task*${brand ? ` for ${sEsc(brand)}` : ''}\n${sEsc(item.text)}${due}` } },
      { type: 'actions', elements: [{ type: 'button', action_id: 'noop_open_task', text: { type: 'plain_text', text: 'Open in Locus' }, url: link }] }] });
    return r && r.ok ? 'sent' : (r && r.error) || 'failed';
  } catch (e) { return e.message || 'failed'; }
}

export async function handleActions(request, env, url, path, json, d) {
  if (path !== '/api/actions' && !path.startsWith('/api/actions/')) return null;
  if (!(await d.isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  if (d.clientScope && d.clientScope(request)) return json({ error: 'The team\'s page.' }, 403);
  await ensureActions(env);
  try {
    if (path === '/api/actions' && request.method === 'GET') {
      const act = url.searchParams.get('act') ?? 'all';
      const status = url.searchParams.get('status') || 'open';
      const items = await listActions(env, { act: act === '' ? '' : act || 'all', status: ['open', 'done', 'all'].includes(status) ? status : 'open' });
      const brands = await d.listBrands(env);
      /* What the clients owe us (Requests asks): open ones, and ones done in the last 7 days, for "Waiting on the client". */
      const since = new Date(Date.now() - 7 * 864e5).toISOString();
      const waiting = status === 'open' ? (((await env.DB.prepare(`SELECT id, act_id, title, body, status, created_at, decided_at, updated_at FROM p_request WHERE kind = 'ask' AND (status = 'open' OR updated_at >= ?1) ORDER BY created_at`).bind(since).all().catch(() => ({ results: [] }))).results) || [])
        .map(r => ({ id: r.id, act_id: r.act_id, title: r.title, status: r.status, created_at: r.created_at, done_at: r.status !== 'open' ? (r.decided_at || r.updated_at) : null, due: (String(r.body || '').match(/Needed by (\d{4}-\d{2}-\d{2})/) || [])[1] || '' })) : [];
      return json({ items, waiting, brands: brands.map(b => ({ act_id: b.act_id, name: b.name })), team: ROSTER.map(r => r.name), remind: (await getSetting(env, 'actionRemind')) !== 'off' });
    }
    if (request.method !== 'POST') return json({ error: 'not found' }, 404);
    const body = await request.json().catch(() => ({}));
    const who = (await d.sessionEmail(env, request).catch(() => null)) || 'the team';
    if (path === '/api/actions') {
      const act = String(body.act || body.act_id || '');
      if (act && !(await d.listBrands(env)).some(b => b.act_id === act)) return json({ error: 'No such brand.' }, 400);
      const item = await addAction(env, { ...body, act, created_by: who });
      return json({ ok: true, item, dm: await assignDm(env, d, item, who) });
    }
    if (path === '/api/actions/done') return json({ ok: true, item: await markDone(env, body.id, body.done !== false, { by: who, how: 'tick' }) });
    if (path === '/api/actions/edit') {
      const was = await env.DB.prepare(`SELECT owner FROM p_action WHERE id = ?1`).bind(String(body.id || '')).first().catch(() => null);
      const item = await editAction(env, body.id, body);
      const moved = was && item.status === 'open' && (item.owner || '').toLowerCase() !== (was.owner || '').toLowerCase();
      return json({ ok: true, item, dm: moved ? await assignDm(env, d, item, who) : 'skipped' });
    }
    if (path === '/api/actions/quick') {
      const brands = await d.listBrands(env);
      const p = await parseQuick(env, d, body.text, { act: brands.some(b => b.act_id === body.act) ? body.act : '' });
      if (!p.text) return json({ error: 'Write the task first.' }, 400);
      return json({ ok: true, parsed: p.parsed, item: await addAction(env, { ...p, kind: 'team', source: 'manual', created_by: who }) });
    }
    if (path === '/api/actions/areas') return json({ ok: true, ...(await judgeAreas(env, d)) });
    return json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: e.message }, e.status || 500); }
}
