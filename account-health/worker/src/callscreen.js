/* THE CALL SCREENS (2026-10-19). The screen Cole shares on a call and walks top to bottom, the same order every week.
 * Approved mock: https://claude.ai/artifact/YbExG9VRV3untjLtPHjnJb (Monday call, client call, creative kickoff).
 *
 * Cole: "something pulled up that I would share the screen and go down every single week with the team, analyze
 * everything again and come up with a plan top to bottom." Efficiency is the point: nobody prepares a doc, Locus fills
 * what it already knows, the only typing is what the call decides, and Finish sends each line where it lives.
 *
 * Where every box comes from (the screen labels each one):
 *   Monday   last week's items = open p_action rows (actions.js), ticked live; the read = the brand's weekly report
 *            (frozen numbers, top ads with Triple Whale ROAS, the Google and Amazon sections); the read's words and this
 *            week's batches = the strategist's Monday plan in Slack (meetings.js mondayScreen reads the thread), split
 *            into fields by one Haiku call per brand, cached on the call; new jobs and new asks = typed on the call.
 *   Client   their news = typed; the read and this week = the newest SENT report (weekly or monthly); asks = open
 *            Requests asks + typed; coming up = the Calendar (calendar.js, lite).
 *   Kickoff  the briefs = Production cards in the Brief column (p_br_batch, the Monday batches land there); the brief
 *            page, inspiration files and versions = the card (the browser reads /api/production/card); the brand's
 *            current winners = its weekly report; the Drive folder = the brand's connection. Typed: questions + the deal.
 *
 * Finish (Monday, client): the typed call becomes a p_meeting row (kind monday_call / client_call, status extracted)
 * and goes through meetings.js `confirm`, the same path a Fireflies call takes after approval: team items -> p_action,
 * batches -> numbered Asana briefs + Production cards, asks -> Requests, "This week" -> the open weekly draft, one Slack
 * note per brand under the morning card. No approve step: the people on the call typed it.
 * Fireflies still records; meetings.js `extract` reads the finished call of that day and returns only what was said
 * and NOT typed ("Also said on the call").
 * Kickoff: each brief is closed on its own (`kickoffDone`): owner / due / format on the card (Asana follows), one comment
 * that is the record (mirrored to Asana as a story), `kickoff_at`, and the card moves to Making.
 *
 * Table p_call (created on first use). One row per call: id = monday:<date> | client:<act>:<date> | kickoff:<date>, so
 * two laptops on the same call open the same row. state_json = everything typed (autosaved), result_json = what Finish made.
 * Routes (team only; not on brandguard CLIENT_RULES, and refused again for a client scope):
 *   GET  /api/calls/screen?kind=monday|client|kickoff&act=   the screen's data + the call row
 *   GET  /api/calls/google?act=&from=&to=                    Google spend by campaign type for the read (lazy, cached)
 *   PUT  /api/calls/state {id, state}                         autosave (whole state, last write wins)
 *   POST /api/calls/parse {text, act}                         one typed line -> owner, due, brand (actions.js parseQuick)
 *   POST /api/calls/finish {id, recap?}                       Monday / client: everything typed, where it lives
 *   POST /api/calls/reopen {id}                               a finished call back to open (2026-10-26); finishing again
 *                                                             makes only what the first Finish did not (sameItem dedupe)
 *   POST /api/calls/kickoff/done {id, card, note, count, format, due, owner}
 *   GET  /api/calls/history                                   the last 30 finished calls
 *
 * v6 MEETINGS (2026-12-01). The v6 page (profit/v6/pages/meetings) uses three things the old screen does not:
 *   GET  /api/calls/open?kind=monday|client&act=   opens the row and nothing else (no Slack, no model, no report read);
 *                                                  answers the row, the brands in call order with their strategist, the
 *                                                  team. ?id= re-reads one row (the page polls it every 4 seconds).
 *   PUT  /api/calls/state {id, ops}                one box at a time (applyOps), saved by compare and swap on p_call.rev:
 *                                                  two people typing in two boxes both keep their words.
 *   POST /api/calls/finish {id, v6: true}          reads only the v6 boxes, makes no model call and posts nothing to
 *                                                  Slack (meetings.js confirm with quiet: true). An empty call finishes.
 */
import { markDone, parseQuick, ROSTER } from './actions.js';
import { mondayScreen, confirm as confirmMeeting, ensureMeetings } from './meetings.js';
import { listRequests } from './requests.js';
import { SKIP } from './moved.js';
import { calendarData } from './calendar.js';
import { listBoard, setField, moveCard } from './production.js';
import { addComment, ensureWork } from './prodwork.js';
import { launchedRows } from './buyerlist.js';
import { resolveBrandId } from './brands.js';
import { callWinners, callClipUrl, postCallAsk, isSaleLine, isSaleVideo } from './trybe.js';
import { luckyThisWeek } from './lucky.js';

const HAIKU = 'claude-haiku-5-5';
const SONNET = 'claude-sonnet-5-5';
const ATTR = 'lastPlatformClick';
const KINDS = ['monday', 'client', 'kickoff', 'creator'];
const LUCKY = 'brand_lucky_golf';

const safe = (s, d) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
const now = () => new Date().toISOString();
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const keep = (s, n) => String(s ?? '').replace(/\r/g, '').trim().slice(0, n);
const ymdOk = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const noDash = s => String(s ?? '').replace(/\s*[—–]\s*/g, ', ');
const centralToday = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })).toISOString().slice(0, 10);
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = ymd => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const nameOfEmail = e => { const w = String(e || '').split('@')[0].split(/[._-]/)[0]; return w ? w[0].toUpperCase() + w.slice(1) : 'the team'; };
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h >>> 0); };
const err = (status, m) => Object.assign(new Error(m), { status });

let ensured = false;
export async function ensureCalls(env) {
  if (ensured) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_call (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, act_id TEXT NOT NULL DEFAULT '', date TEXT NOT NULL, title TEXT,
    state_json TEXT, status TEXT NOT NULL DEFAULT 'live', started_by TEXT, started_at TEXT, updated_by TEXT, updated_at TEXT,
    finished_by TEXT, finished_at TEXT, meeting_id TEXT, result_json TEXT)`).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_call_date ON p_call (date DESC)`).run();
  await ensureWork(env);
  await env.DB.prepare(`ALTER TABLE p_br_batch ADD COLUMN kickoff_at TEXT`).run().catch(() => {});
  /* v6 Meetings: every save bumps rev, so a box saved by one person never overwrites another person's box. */
  /* only "already there" is swallowed: any other failure throws, so the next request tries again instead of every
     save failing on a missing column for the life of the isolate */
  await env.DB.prepare(`ALTER TABLE p_call ADD COLUMN rev INTEGER DEFAULT 0`).run().catch(e => { if (!/duplicate column/i.test(String((e && e.message) || e))) throw e; });
  ensured = true;
}

async function model(env, d, { model: m = HAIKU, system, user, schema, max = 1500 }) {
  if (!env.ANTHROPIC_API_KEY || !d.xfetch) throw new Error('no model key');
  const r = await d.xfetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: m, max_tokens: max, system, output_config: { format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content: user }] }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || `Claude HTTP ${r.status}`);
  const out = safe((j.content || []).filter(b => b.type === 'text').map(b => b.text).join(''), null);
  if (!out) throw new Error('empty answer');
  return out;
}

/* ---------- the call row ---------- */
function callId(kind, act, date) { return kind === 'client' || kind === 'creator' ? `${kind}:${act}:${date}` : `${kind}:${date}`; }
async function loadCall(env, id) {
  const r = await env.DB.prepare(`SELECT * FROM p_call WHERE id = ?1`).bind(id).first();
  return r ? { ...r, state: safe(r.state_json, {}) || {}, result: safe(r.result_json, null), state_json: undefined, result_json: undefined } : null;
}
async function openCall(env, kind, act, date, who, title) {
  const id = callId(kind, act, date);
  let c = await loadCall(env, id);
  if (!c) {
    await env.DB.prepare(`INSERT OR IGNORE INTO p_call (id, kind, act_id, date, title, state_json, status, started_by, started_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, '{}', 'live', ?6, ?7, ?7)`)
      .bind(id, kind, act || '', date, title, who, now()).run();
    c = await loadCall(env, id);
  }
  return c;
}
async function saveState(env, id, state, who) {
  const s = JSON.stringify(state || {});
  if (s.length > 400000) throw err(400, 'The call notes are too long to save.');
  await env.DB.prepare(`UPDATE p_call SET state_json = ?2, updated_by = ?3, updated_at = ?4, rev = COALESCE(rev, 0) + 1 WHERE id = ?1`).bind(id, s, who, now()).run();
}

/* ---------- v6 Meetings: the call order, one box at a time ---------- */
/* Who runs each brand's Meta and the order the Monday call walks (copied from the old screen, profit/callscreen.js
   STRAT and ORDER2). Brands not listed go last by name. Served by GET /api/calls/open so the public v6 code holds no
   real brand ids. */
export const CALL_STRAT = { brand_dartee_golf: 'Noma', brand_bonk_golf: 'Noma', brand_ice_and_gold: 'Noma', brand_yak_sports: 'Noma', brand_party_patch: 'Noma', brand_grunk_dolfer: 'Ahsan', brand_lucky_golf: 'Ahsan', brand_vetripaws: 'Ahsan', brand_speedin: 'Ahsan' };
export const CALL_ORDER = ['brand_dartee_golf', 'brand_bonk_golf', 'brand_ice_and_gold', 'brand_yak_sports', 'brand_party_patch', 'brand_grunk_dolfer', 'brand_lucky_golf', 'brand_vetripaws', 'brand_speedin'];
/** The brands on a call, in call order, with their strategist. Paused brands and the test account (SKIP) are left out. */
export function callBrands(list) {
  const at = id => { const i = CALL_ORDER.indexOf(id); return i < 0 ? 1e6 : i; };
  return (list || []).filter(b => b && b.act_id && !SKIP.test(b.name || ''))
    .sort((a, b) => at(a.act_id) - at(b.act_id) || String(a.name || '').localeCompare(String(b.name || '')))
    .map(b => ({ act_id: b.act_id, name: b.name || b.act_id, strat: CALL_STRAT[b.act_id] || '' }));
}
const CALL_FIELDS = ['id', 'kind', 'act_id', 'date', 'title', 'status', 'state', 'rev', 'updated_by', 'updated_at', 'finished_by', 'finished_at', 'result'];
/** The row as the v6 page reads it. Old list rows get a stable rid (see withRids). */
function callOut(c) {
  const o = {};
  for (const k of CALL_FIELDS) o[k] = c[k] ?? null;
  o.rev = +c.rev || 0;
  o.state = withRids(c.state || {});
  return o;
}

/* The boxes an op may touch. Text boxes take { set }, list boxes take { upsert } or { remove }. */
const BRAND_TEXT = ['client', 'plan', 'read'], BRAND_LIST = ['jobs', 'asks'];
const TOP_TEXT = ['theme', 'news'], TOP_LIST = ['agency', 'promised', 'asks'];
const RID = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_ROWS = 200;
/** A list row written before rids existed (the old screen) gets one from its place and words: the same on every read,
 *  and kept once any op saves the list. */
const oldRid = (i, x) => 'o' + hash(i + '|' + String((x && x.text) || ''));
function ridList(arr) { return (Array.isArray(arr) ? arr : []).filter(x => x && typeof x === 'object').map((x, i) => (RID.test(String(x.rid || '')) ? x : { ...x, rid: oldRid(i, x) })); }
/** The state with a rid on every row of every list an op can touch. */
export function withRids(state) {
  const s = { ...(state || {}) };
  for (const k of TOP_LIST) if (Array.isArray(s[k])) s[k] = ridList(s[k]);
  if (s.brands && typeof s.brands === 'object') {
    const b = {};
    for (const [act, v] of Object.entries(s.brands)) {
      const one = { ...(v || {}) };
      for (const k of BRAND_LIST) if (Array.isArray(one[k])) one[k] = ridList(one[k]);
      b[act] = one;
    }
    s.brands = b;
  }
  return s;
}
/** One list row as saved: only the fields the page sends, tidied. */
function rowOf(prev, up) {
  const r = { ...(prev || {}), rid: String(up.rid) };
  if ('text' in up) r.text = noDash(clean(up.text, 300));
  if ('owner' in up) r.owner = clean(up.owner, 40);
  if ('due' in up) r.due = ymdOk(up.due) ? up.due : '';
  if ('on' in up) r.on = up.on !== false;
  if (r.text == null) r.text = '';
  return r;
}
/** Where a meeting is, kept on the call so leaving the page (or opening it on another computer) never restarts it:
 *  clock { at: ISO start or null, min: 30|45|60|90, held: ms already run while paused }, step (the step id on screen),
 *  step_at (ISO, when that step opened), done (step ids the meeting moved past), spent ({step id: ms} on each step
 *  before the visit on screen, so coming back to a step keeps its minutes). A patch changes only the keys it
 *  names; anything malformed is dropped, never saved. Pure. */
const STEP_ID = /^[a-z0-9-]{1,60}$/;
const isoOk = v => typeof v === 'string' && v.length <= 40 && isFinite(Date.parse(v));
export function runPatch(prev, patch) {
  const r = prev && typeof prev === 'object' && !Array.isArray(prev) ? { ...prev } : {};
  const p = patch || {};
  if ('clock' in p) {
    const c = p.clock && typeof p.clock === 'object' ? p.clock : {};
    const min = [30, 45, 60, 90].includes(+c.min) ? +c.min : (r.clock && r.clock.min) || null;
    const held = +c.held > 0 && +c.held < 12 * 3600e3 ? Math.round(+c.held) : null;
    r.clock = { at: isoOk(c.at) ? c.at : null, min, held };
  }
  if ('step' in p) r.step = STEP_ID.test(String(p.step || '')) ? String(p.step) : null;
  if ('step_at' in p) r.step_at = isoOk(p.step_at) ? p.step_at : null;
  if ('spent' in p) {
    const o = p.spent && typeof p.spent === 'object' && !Array.isArray(p.spent) ? p.spent : {};
    r.spent = Object.fromEntries(Object.entries(o).filter(([k, v]) => STEP_ID.test(k) && +v > 0 && +v < 12 * 3600e3).slice(0, 80).map(([k, v]) => [k, Math.round(+v)]));
  }
  if ('done' in p) r.done = (Array.isArray(p.done) ? p.done : []).map(String).filter(x => STEP_ID.test(x)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 80);
  return r;
}
/** Apply the page's ops to a call's state. Pure: the state passed in is not changed. Throws 400 on a path that is not
 *  a box, a brand not on the list, or an op of the wrong kind for its box.
 *  ops: [{ path, set }] (text), [{ path, upsert: { rid, text, owner, due, on } }], [{ path, remove: rid }] (lists).
 *  Paths: ['brands', <act>, 'client'|'plan'|'read'], ['brands', <act>, 'jobs'|'asks'], ['theme'], ['news'],
 *  ['agency'], ['promised'], ['asks']. brandIds: the real brands (a Set or an array). */
export function applyOps(state, ops, brandIds) {
  if (!Array.isArray(ops) || !ops.length) throw err(400, 'Nothing to save.');
  if (ops.length > 100) throw err(400, 'Too many changes at once.');
  const ids = brandIds instanceof Set ? brandIds : new Set(brandIds || []);
  const s = withRids(JSON.parse(JSON.stringify(state || {})));
  for (const op of ops) {
    const p = op && Array.isArray(op.path) ? op.path.map(String) : null;
    if (!p) throw err(400, 'Bad change.');
    let holder, key, kind;
    if (p.length === 3 && p[0] === 'brands') {
      if (!ids.has(p[1])) throw err(400, 'No such brand.');
      kind = BRAND_TEXT.includes(p[2]) ? 'text' : BRAND_LIST.includes(p[2]) ? 'list' : null;
      if (!kind) throw err(400, 'That box cannot be saved.');
      s.brands = s.brands && typeof s.brands === 'object' ? s.brands : {};
      holder = s.brands[p[1]] = s.brands[p[1]] && typeof s.brands[p[1]] === 'object' ? s.brands[p[1]] : {};
      key = p[2];
      /* a brand someone typed on is theirs: the old screen stops seeding it from Slack */
      holder.edited = true;
    } else if (p.length === 1 && p[0] === 'run') {
      /* where the meeting is (2026-12-18, Cole: leaving and coming back restarted the clock and the steps) */
      if (!op.run || typeof op.run !== 'object' || Array.isArray(op.run)) throw err(400, 'The meeting place takes run.');
      s.run = runPatch(s.run, op.run);
      continue;
    } else if (p.length === 1) {
      kind = TOP_TEXT.includes(p[0]) ? 'text' : TOP_LIST.includes(p[0]) ? 'list' : null;
      if (!kind) throw err(400, 'That box cannot be saved.');
      holder = s; key = p[0];
    } else throw err(400, 'That box cannot be saved.');
    if (kind === 'text') {
      if (!('set' in op) || (op.set != null && typeof op.set !== 'string')) throw err(400, 'A text box takes set.');
      holder[key] = keep(op.set, 4000);
      continue;
    }
    const list = Array.isArray(holder[key]) ? holder[key] : [];
    if (op.upsert && typeof op.upsert === 'object') {
      if (!RID.test(String(op.upsert.rid || ''))) throw err(400, 'A row needs its id.');
      const i = list.findIndex(x => x.rid === String(op.upsert.rid));
      if (i >= 0) list[i] = rowOf(list[i], op.upsert);
      else { if (list.length >= MAX_ROWS) throw err(400, 'This list is full.'); list.push(rowOf(null, op.upsert)); }
    } else if ('remove' in op) {
      const i = list.findIndex(x => x.rid === String(op.remove));
      if (i >= 0) list.splice(i, 1);
    } else throw err(400, 'A list takes upsert or remove.');
    holder[key] = list;
  }
  /* the call is run from the v6 page now: the old screen's whole-state save and its Finish are refused on it */
  s.v6 = true;
  return s;
}
/** The old screen's statuses a v6 save or Finish must stop on: finished, or being finished right now. */
const closed = st => st === 'finished' || st === 'finishing';
/* A Finish claim older than this was cut off (a closed tab, a dropped network, the worker's limits): a new Finish, a
   save or Reopen takes the row back. A real Finish takes seconds. */
export const CLAIM_MS = 2 * 60e3;
const claimCutoff = () => new Date(Date.now() - CLAIM_MS).toISOString();
/** A stale 'finishing' row back to live (one statement, so a Finish still running is never touched). Mutates c. */
async function freeStale(env, c) {
  if (!c || c.status !== 'finishing' || !(String(c.updated_at || '') < claimCutoff())) return c;
  const r = await env.DB.prepare(`UPDATE p_call SET status = 'live' WHERE id = ?1 AND status = 'finishing' AND COALESCE(updated_at, '') < ?2`).bind(c.id, claimCutoff()).run();
  if (r && r.meta && r.meta.changes > 0) c.status = 'live';
  return c;
}
/** Save ops by compare and swap on rev: load, apply, write only if nobody saved in between; else reload and try
 *  again (5 tries, then 409). -> { ok, rev, state, at } */
export async function saveOps(env, d, id, ops, who) {
  const touchesBrand = (Array.isArray(ops) ? ops : []).some(o => o && Array.isArray(o.path) && o.path[0] === 'brands');
  const ids = touchesBrand ? new Set((await d.listBrands(env)).map(b => b.act_id)) : new Set();
  for (let i = 0; i < 5; i++) {
    const c = await loadCall(env, id);
    if (!c) throw err(404, 'No such call.');
    if (!['monday', 'client'].includes(c.kind)) throw err(400, 'That call is not saved this way.');
    await freeStale(env, c);
    if (closed(c.status)) throw err(400, 'This call is finished.');
    const next = applyOps(c.state || {}, ops, ids);
    const str = JSON.stringify(next);
    if (str.length > 400000) throw err(400, 'The call notes are too long to save.');
    const old = +c.rev || 0, at = now();
    const r = await env.DB.prepare(`UPDATE p_call SET state_json = ?2, updated_by = ?3, updated_at = ?4, rev = ?5 + 1 WHERE id = ?1 AND COALESCE(rev, 0) = ?5 AND status = 'live'`)
      .bind(id, str, who, at, old).run();
    if (r && r.meta && r.meta.changes > 0) return { ok: true, rev: old + 1, state: next, at };
  }
  throw err(409, 'Someone else is saving this call. Try again.');
}
/** GET /api/calls/open: open (or re-read) the row and nothing else. */
async function openForV6(env, d, url, who) {
  const id = url.searchParams.get('id');
  if (id) {
    const c = await loadCall(env, id);
    if (!c || !['monday', 'client'].includes(c.kind)) throw err(404, 'No such call.');
    return { call: callOut(c) };
  }
  const kind = url.searchParams.get('kind') || 'monday';
  if (!['monday', 'client'].includes(kind)) throw err(400, 'Pick a call.');
  const today = d.centralDate ? d.centralDate() : centralToday();
  const brands = callBrands(await d.listBrands(env));
  let c;
  if (kind === 'monday') {
    const monday = mondayOf(today);
    c = await openCall(env, 'monday', '', monday, who, `Monday call ${monday}`);
  } else {
    const act = url.searchParams.get('act') || '';
    const b = brands.find(x => x.act_id === act);
    if (!b) throw err(400, 'Pick the brand.');
    c = await openCall(env, 'client', act, today, who, `${b.name} client call ${today}`);
  }
  return { call: callOut(c), brands, team: ROSTER.map(r => r.name) };
}


/* ---------- the read, from a frozen report ---------- */
const NUM_KEYS = ['sales', 'spend', 'mer', 'orders', 'new_orders', 'ncpa', 'aov', 'amer'];
function pickTotals(t) { const o = {}; for (const k of NUM_KEYS) o[k] = t?.[k] ?? null; return o; }
/** Top 3 and bottom 3 ads by Triple Whale ROAS, from the report's own top ads (already behind its spend floor).
 *  An ad with no Triple Whale row reads 0 (a real zero under that model); a report with no attribution has no ROAS
 *  and the ads are listed by spend, said so. */
export function winnersLosers(data) {
  const top = (data?.ads?.top || []).filter(a => !a.lead);
  const attr = data?.attr?.ads?.[ATTR] || null;
  const rows = top.map(a => {
    const t = attr ? (attr[a.ad_id] || { revenue: 0, orders: 0 }) : null;
    return { ad_id: a.ad_id, name: a.name, thumb: a.thumb || null, video: !!a.video, spend: a.spend, share: a.share ?? null,
      roas: t ? (a.spend ? t.revenue / a.spend : null) : null, orders: t ? t.orders : null, headline: a.headline || null };
  });
  if (!attr) return { winners: rows.slice(0, 3), losers: [], basis: 'spend', floor: data?.ads?.floor ?? null, bar: null, pool: rows.length };
  /* 2026-10-19 (Cole: "how are you choosing winners?"): the pool is the report's own ads, the biggest spenders that
     each spent at least the floor (up to 10). Best 3 by Triple Whale ROAS and worst 3, never the same ad twice. `bar`
     = those ads' ROAS together, shown as the yardstick. */
  const att = rows.filter(r => r.roas != null).sort((a, b) => b.roas - a.roas);
  const sp = att.reduce((n, r) => n + (r.spend || 0), 0), rev = att.reduce((n, r) => n + (r.roas || 0) * (r.spend || 0), 0);
  const winners = att.slice(0, 3);
  const losers = att.slice(3).reverse().slice(0, 3);
  return { winners, losers, basis: 'tw', floor: data?.ads?.floor ?? null, bar: sp ? rev / sp : null, pool: att.length };
}
function channelOf(data, id) {
  const c = (data?.channels || []).find(x => x.id === id);
  if (!c || !c.cur) return null;
  const pick = o => o ? { spend: o.spend ?? null, revenue: o.revenue ?? o.sales ?? null, roas: o.roas ?? null, purchases: o.purchases ?? o.orders ?? null } : null;
  return { label: c.label, cur: pick(c.cur), prev: pick(c.prev), source: c.cur.source || null };
}
function readOf(rep) {
  if (!rep) return null;
  const data = safe(rep.data_json, {}) || {};
  return {
    period: rep.period, period_start: rep.period_start, period_end: rep.period_end, status: rep.status, sent_at: rep.sent_at || null,
    currency: data.account?.currency || 'USD', totals: pickTotals(data.totals), prior: pickTotals(data.previous), plan: pickTotals(data.forecast),
    ...winnersLosers(data), google: channelOf(data, 'google'), amazon: channelOf(data, 'amazon'),
    channels: (data.channels || []).map(c => channelOf(data, c.id) && { id: c.id, ...channelOf(data, c.id) }).filter(Boolean),
    this_week: data.this_week || [], need_from_you: data.need_from_you || [], summary: String(rep.summary || '').slice(0, 1500),
  };
}
/* Lead ads in the report's window (2026-11-03, Cole on the Nov 2 call: "this spend minus 1400 is actually what our
   campaigns are spending", then worked out MER with Siri). Meta spend and leads of every ad in an OUTCOME_LEADS campaign
   on the brand's Meta accounts, from ad_daily, so the screen can show MER with and without the lead ads. null = none. */
async function leadsOf(env, act, from, to) {
  if (!act || !ymdOk(from) || !ymdOk(to)) return null;
  const bid = await resolveBrandId(env, act).catch(() => act);
  const r = await env.DB.prepare(`SELECT SUM(d.spend) AS spend, SUM(d.leads) AS leads FROM ad_daily d
      JOIN ads a ON a.act_id = d.act_id AND a.ad_id = d.ad_id
      JOIN meta_campaigns c ON c.campaign_id = a.campaign_id
     WHERE c.objective = 'OUTCOME_LEADS' AND d.date >= ?2 AND d.date <= ?3
       AND d.act_id IN (SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'meta')`).bind(bid, from, to).first().catch(() => null);
  return r && r.spend > 0 ? { spend: Math.round(r.spend * 100) / 100, leads: Math.round(r.leads || 0) } : null;
}
async function withLeads(env, act, read) {
  if (read) read.leads = await leadsOf(env, act, read.period_start, read.period_end);
  return read;
}
async function latestReport(env, act, period, { sentOnly = false } = {}) {
  const rep = await env.DB.prepare(`SELECT period, period_start, period_end, status, summary, data_json, sent_at FROM reports WHERE act_id = ?1 AND period = ?2 ${sentOnly ? `AND status = 'sent'` : ''} ORDER BY period_start DESC LIMIT 1`)
    .bind(act, period).first().catch(() => null);
  return markLeads(env, rep);
}
/* Reports frozen before 2026-11-03 carry lead ads in their top ads with no flag: mark them from the campaign's objective
   so the best and worst ads are never a giveaway ad judged on ROAS. */
async function markLeads(env, rep) {
  const data = rep && safe(rep.data_json, null), top = data?.ads?.top || [];
  const ids = top.filter(a => a.ad_id && a.lead == null).map(a => String(a.ad_id));
  if (!ids.length) return rep;
  const { results } = await env.DB.prepare(`SELECT x.ad_id FROM ads x JOIN meta_campaigns c ON c.campaign_id = x.campaign_id WHERE c.objective IN ('OUTCOME_LEADS', 'LEAD_GENERATION') AND x.ad_id IN (${ids.map((_, i) => `?${i + 1}`).join(', ')})`)
    .bind(...ids).all().catch(() => ({ results: [] }));
  const lead = new Set((results || []).map(r => String(r.ad_id)));
  if (!lead.size) return rep;
  for (const a of top) if (lead.has(String(a.ad_id))) a.lead = 1;
  return { ...rep, data_json: JSON.stringify(data) };
}

/* ---------- the strategist's Slack plan, split into the screen's fields ---------- */
const PLAN_SCHEMA = { type: 'object', additionalProperties: false, required: ['read', 'batches', 'google', 'amazon', 'asks'], properties: {
  read: { type: 'string' },
  batches: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'owner', 'due'], properties: { text: { type: 'string' }, owner: { type: 'string' }, due: { type: 'string' } } } },
  google: { type: 'string' }, amazon: { type: 'string' },
  asks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'due'], properties: { text: { type: 'string' }, due: { type: 'string' } } } },
} };
async function splitPlan(env, d, brand, thread, monday) {
  const text = thread.map(m => `${m.by}: ${m.text}`).join('\n\n').slice(0, 12000);
  const system = `You split a brand's Monday plan thread (posted in Slack before the Monday call) into the fields of the Monday call screen. Plain English, no em dashes. Keep their own words; never invent.
WHO POSTS: Ahsan and Noma are the strategists (Meta ads and creative). Radhesh runs Google Ads. Hamza runs Amazon. Cole owns the agency. Each message starts with the poster's name.
read = the STRATEGIST's takeaways on last week's Meta ads and creative in 1 to 4 sentences (numbers, winners, losers), as they wrote them. Never put a Google or Amazon update here; if only Radhesh or Hamza posted, read = ''.
batches = from Ahsan's, Noma's or Cole's posts only (never Radhesh's or Hamza's): each batch of ads planned for this week (never Google or Amazon work), one line each saying what to make ("3 new hooks on the Burgundy couch video, static 4:5"), owner = the designer or editor named (first name from: ${ROSTER.map(r => r.name).join(', ')}) else '', due = YYYY-MM-DD when a day is given (the Monday is ${monday}) else ''.
google = what Radhesh's Google update says (budgets, bids, feeds, what he is watching), in one or two sentences, else ''. amazon = the same for Hamza's Amazon update, else ''.
asks = what they need from the client, one line each, with a due date when given.
A post headed "<name>'s week plan" comes from the Post my week form: "Main focus: ..." then "Batch N (Channel): ..." lines. Meta, TikTok, Email and Other batches go in batches (one each, the batch as written); Google batches and Google focus go in google; Amazon ones in amazon. "Need from the client: ..." lines go in asks; other "Need from ..." lines are not asks.`;
  return model(env, d, { system, user: `BRAND: ${brand}\n\nTHE PLAN THREAD:\n${text}`, schema: PLAN_SCHEMA, max: 2000 });
}

/* ---------- Monday ---------- */
async function mondayData(env, d, who) {
  const today = d.centralDate ? d.centralDate() : centralToday();
  const ms = await mondayScreen(env, d);
  /* Paused brands and the test account are never on the call (moved.js SKIP, the list every Slack post uses). */
  ms.brands = ms.brands.filter(b => !SKIP.test(b.name || ''));
  const call = await openCall(env, 'monday', '', ms.monday, who, `Monday call ${ms.monday}`);
  const state = call.state || {};
  state.brands = state.brands || {};
  state.parsed = state.parsed || {};
  let changed = false;
  const asks = await listRequests(env, 'all').catch(() => ({ items: [] }));
  /* What is already being made per brand (Production: Brief, Making, Review), so a batch is never asked for twice. */
  const prod = {};
  const board = await listBoard(env, d, { act: 'all' }).catch(() => ({ cards: [] }));
  /* 2026-11-09 (calls v2): Ready too (made, waiting to launch), and the card id so a tap opens it on the call. */
  for (const c of board.cards || []) if (['brief', 'making', 'review', 'ready'].includes(c.board) && !parked(c, today)) (prod[c.act_id] = prod[c.act_id] || []).push({ id: c.id || null, num: c.num, title: c.title, board: c.board, owner: c.assignee || '', due: c.due || '', asana_url: c.asana_url || null });
  /* Brands with a creator program (calls v2: the Monday screen's Trybe part), and their winning creator videos this week. */
  const creatorSet = new Set((await creatorBrands(env).catch(() => [])).map(x => x.act_id));
  const brands = await Promise.all(ms.brands.map(async b => {
    const rep = await latestReport(env, b.act_id, 'weekly');
    const read = await withLeads(env, b.act_id, readOf(rep));
    /* The plan thread, split once per version of the thread (a new reply re-splits it). */
    let plan = null;
    if (b.thread.length) {
      const h = 'v5:' + hash(b.thread.map(m => m.text).join('|'));
      const cached = state.parsed[b.act_id];
      if (cached && cached.h === h) plan = cached.plan;
      else {
        try { plan = await splitPlan(env, d, b.name, b.thread, ms.monday); state.parsed[b.act_id] = { h, plan, at: now() }; changed = true; }
        catch (e) { plan = null; state.parsed[b.act_id] = { h: null, error: e.message }; }
      }
    }
    /* The typed state starts from the plan the first time a brand is opened, never over what was typed. */
    const st = state.brands[b.act_id];
    /* A brand nobody has typed on yet takes the newest split (a later reply in the thread, or a better split). */
    if (plan && (!st || (st.seeded && !st.edited && st.h !== state.parsed[b.act_id]?.h))) {
      state.brands[b.act_id] = { read: '', batches: (plan.batches || []).map(x => ({ text: noDash(clean(x.text, 300)), owner: clean(x.owner, 40), due: ymdOk(x.due) ? x.due : '', from: 'slack' })), jobs: [], asks: (plan.asks || []).map(x => ({ text: noDash(clean(x.text, 300)), due: ymdOk(x.due) ? x.due : '', from: 'slack' })), seeded: true, h: state.parsed[b.act_id]?.h || null };
      changed = true;
    }
    return {
      act_id: b.act_id, name: b.name, read, open: b.open,
      /* The Slack posts themselves, as written, one per person (Cole: "he posts something every Monday, is that pulled?"). */
      posts: b.thread.map(m => ({ by: m.by, at: m.at, text: m.text })),
      making: (prod[b.act_id] || []).slice(0, 24),
      creators: creatorSet.has(b.act_id) && b.act_id !== LUCKY,
      winners: creatorSet.has(b.act_id) && b.act_id !== LUCKY ? await callWinners(env, b.act_id, today).catch(() => []) : [],
      trybe: creatorSet.has(b.act_id) && b.act_id !== LUCKY ? await trybeCounts(env, b.act_id, today).catch(() => null) : null,
      asks: (asks.items || []).filter(x => x.act_id === b.act_id && x.kind === 'ask' && x.status === 'open').map(x => ({ id: x.id, title: x.title, body: x.body, created_at: x.created_at })),
    };
  }));
  /* a call run from the v6 page is never saved whole from here: the seeding would write back a copy read seconds ago */
  if (changed && !state.v6) await saveState(env, call.id, state, who);
  return { kind: 'monday', today, monday: ms.monday, theme: ms.theme, agency_open: ms.agency_open, brands, call: { ...call, state }, team: ROSTER.map(r => r.name) };
}

/* ---------- client ---------- */
async function clientData(env, d, act, who) {
  const today = d.centralDate ? d.centralDate() : centralToday();
  const brands = await d.listBrands(env);
  const b = brands.find(x => x.act_id === act);
  if (!b) throw err(400, 'Pick the brand.');
  const call = await openCall(env, 'client', act, today, who, `${b.name} client call ${today}`);
  const [wk, mo, wkAny] = await Promise.all([latestReport(env, act, 'weekly', { sentOnly: true }), latestReport(env, act, 'monthly', { sentOnly: true }), latestReport(env, act, 'weekly')]);
  const req = await listRequests(env, act).catch(() => ({ items: [] }));
  const cal = await calendarData(env, { act, from: today, to: addDays(today, 35), lite: true }).catch(() => ({ items: [] }));
  /* The Ads step (2026-10-27): what the client is asked to look at (Production cards in Review), what they approved and
     is going live (Ready), and what went live in the last 14 days (p_launch). The client is watching, so cards only. */
  const board = await listBoard(env, d, { act }).catch(() => ({ cards: [] }));
  const cardOut = c => ({ id: c.id, num: c.num, title: c.title, board: c.board, format: c.format || '', owner: c.assignee || '', due: c.due || '', since: c.since || '', thumb: c.thumb || null, versions: c.versions || 0, launch_on: c.launch_on || '', needs_client: c.needs_client || '', approved_by: c.approved_by || null });
  const cards = (board.cards || []).filter(c => !parked(c, today));
  const live = (await launchedRows(env, [b], { days: 14 }).catch(() => [])).filter(r => !['ARCHIVED', 'DELETED'].includes(r.eff_status || ''));
  return {
    kind: 'client', today, act_id: act, name: b.name,
    ads: { review: cards.filter(c => c.board === 'review').map(cardOut), approved: cards.filter(c => c.board === 'ready').map(cardOut),
      live: live.slice(0, 30).map(r => ({ id: r.id, name: r.ad_name || r.adset || 'Ad', day: r.day, card: r.card || '', status: r.eff_status || r.status || '', ads_manager: r.ads_manager })) },
    /* Calls v2 round 7: the same Production board the Monday meeting showed (Brief, Making, Review, Ready), so the client
       sees what the team already saw; each card opens in place. Internal owners stay off the client's screen. */
    making: cards.filter(c => ['brief', 'making', 'review', 'ready'].includes(c.board)).slice(0, 30).map(c => ({ id: c.id || null, num: c.num, title: c.title, board: c.board, due: c.due || '', thumb: c.thumb || null, format: c.format || '' })),
    week: await withLeads(env, act, readOf(wk || wkAny)), month: await withLeads(env, act, readOf(mo)),
    asks: (req.items || []).filter(x => x.kind === 'ask' && x.status === 'open').map(x => ({ id: x.id, title: x.title, body: x.body, created_at: x.created_at })),
    approvals: (req.items || []).filter(x => x.kind === 'approval' && x.status === 'open').map(x => ({ id: x.id, title: x.title, created_at: x.created_at })),
    coming: (cal.items || []).filter(e => e.act === act && (e.start || '') >= today).slice(0, 12).map(e => ({ id: e.id, name: e.name, start: e.start, end: e.end || null, kind: e.kind_label || e.kind, confirmed: !!e.confirmed, offer: e.offer || '' })),
    has_client_channel: !!(await env.DB.prepare(`SELECT brief_channel FROM brand_accounts WHERE act_id = ?1`).bind(act).first().catch(() => null))?.brief_channel,
    /* Calls v2: what this week's Monday call approved for this brand (plan lines voted Yes or Changes, and what we send
       them), so the client call shows the plan without retyping it. Internal names and notes are left out. */
    monday: await (async () => {
      const mc = await loadCall(env, callId('monday', '', mondayOf(today))).catch(() => null);
      const s = mc && mc.state && mc.state.brands && mc.state.brands[act];
      if (!s) return null;
      const ok = arr => (arr || []).filter(x => x && clean(x.text, 300) && x.on !== false && (x.vote === 'y' || x.vote === 'c')).map(x => noDash(clean(x.text, 300)));
      return { meta: ok(s.batches), google: ok(s.gplan), amazon: ok(s.aplan), email: ok(s.eplan), send: (s.sends || []).filter(x => x && clean(x.text, 300)).map(x => noDash(clean(x.text, 300))) };
    })(),
    call, team: ROSTER.map(r => r.name),
  };
}

/* ---------- creator (2026-11-09) ----------
   The Monday creator call, one brand at a time (since 2026-12-07 on Google Meet, Central: VetriPaws 4:30, Dartee 5:00,
   Ice & Gold 5:30, Party Patch 6:00, Lucky 6:30). Cole: "Here's what you go over. Here's what you do." Everything shown
   comes from what Locus already has: the brand's Week Card on its creator hub (p_amb_brand.week_json: the ask and its
   date, the call time, the 5 videos to film, the 3 winners with why, the script, past recordings), this week's winning
   creator videos (trybe.js callWinners, Triple Whale, last 7 days, the same list the hub and the Friday post use), and
   for Lucky the app's own "this week" feed. Typed on the call: the news, what to skip, questions, and the one ask. */
async function creatorBrands(env) {
  const rows = ((await env.DB.prepare(`SELECT b.act_id, b.display_name, b.week_json FROM p_amb_brand b WHERE b.act_id IN (SELECT act_id FROM p_br_doc WHERE line_id = '' AND key = 'discord' AND act_id != 'agency')`).all().catch(() => ({ results: [] }))).results) || [];
  const out = rows.map(r => ({ act_id: r.act_id, name: r.display_name || r.act_id, when: (safe(r.week_json, {}) || {}).call?.when || '' }));
  if (!out.some(r => r.act_id === LUCKY)) out.push({ act_id: LUCKY, name: 'Lucky Golf', when: 'Mondays on the Lucky Clubhouse Stage' });
  /* Call order on Monday: the hub's call time when it has one ("Mondays at 4:30 pm"), Lucky last. */
  const mins = w => { const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(w || ''); if (!m) return 9999; let h = +m[1] % 12; if (!m[3] || /pm/i.test(m[3])) h += 12; return h * 60 + (+m[2] || 0); };
  return out.sort((a, b) => (a.act_id === LUCKY) - (b.act_id === LUCKY) || mins(a.when) - mins(b.when) || a.name.localeCompare(b.name));
}
async function creatorData(env, d, act, who) {
  const today = d.centralDate ? d.centralDate() : centralToday();
  const brands = await creatorBrands(env);
  if (!act) return { kind: 'creator', today, pick: brands };
  const b = brands.find(x => x.act_id === act);
  if (!b) throw err(400, 'This brand has no creator program in Locus.');
  const call = await openCall(env, 'creator', act, today, who, `${b.name} creator call ${today}`);
  const row = await env.DB.prepare(`SELECT slug, display_name, week_json FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null);
  const week = safe(row?.week_json, null) || {};
  // This screen is shared with creators: no offer (none goes to creators after BFCM; Lucky's own screen keeps its line),
  // and card text that reads like a promo is left out, the same as on the hub (profit amb.js publicWeek).
  const lucky = act === LUCKY, ok = s => (lucky || !isSaleLine(s) ? s : '');
  const out = {
    kind: 'creator', today, act_id: act, name: b.name, when: b.when, lucky,
    hub: row?.slug ? `https://mobiuslocus.com/angles/${row.slug}/` : null,
    week: { title: ok(week.title || ''), offer: lucky ? week.offer || null : null, call: week.call || null,
      daily: (week.daily || []).filter(x => x && ok(x.title)), selling: week.selling || [], same: week.same || null,
      // Creator Hub v3 Week Card (2026-12-07): the one ask with its date, and the approval line.
      ask: week.ask && ok(week.ask.text) ? { text: week.ask.text, due: week.ask.due || '' } : null, approved_at: week.approved_at || '', approved_by: week.approved_by || '' },
    recordings: ((week.call || {}).recordings || []).slice(0, 6),
    card_winners: [], script: null,
    winners: [], ideas: [], campaigns: [], warn: [], call, team: ROSTER.map(r => r.name),
  };
  if (act !== LUCKY && ANGLE_ID.test(week.script_id || '')) {
    const a = await env.DB.prepare(`SELECT id, title, argument, kind, status FROM p_amb_angle WHERE id = ?1 AND act_id = ?2`).bind(week.script_id, act).first().catch(() => null);
    if (a && a.status === 'live') out.script = { id: a.id, title: a.title || '', argument: a.argument || '', link: out.hub ? `${out.hub}?idea=${a.id}` : null };
  }
  if (act === LUCKY) {
    try {
      const t = await luckyThisWeek(env);
      out.ideas = (t.ideas || []).filter(x => x.hot).slice(0, 8).map(x => ({ title: x.title, opener: x.opener || '', format: x.format || '', club: x.club || '', thumb: x.thumbnail || null, link: x.link || null, campaign: x.campaign || '' }));
      out.campaigns = (t.campaigns || []).map(c => ({ name: c.name, film_by: c.film_by || '' }));
      out.hub = t.page || 'https://creators.luckygolf.com/shoot';
    } catch (e) { out.warn.push(`The Lucky app did not answer: ${e.message}`); }
  } else {
    out.winners = await callWinners(env, act, today).catch(e => { out.warn.push(`Winners did not load: ${e.message}`); return []; });
    out.card_winners = await cardWinnersFor(env, act, week, out.winners).catch(() => []);
  }
  return out;
}
/* The Week Card's 3 picked winners, in the card's order, each with its why line. Names are first name and last initial
   (the call screen is shared with creators); no sales counts. */
const ANGLE_ID = /^[a-f0-9]{16}$/;
const shortName = n => { const p = String(n || 'A creator').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : p[0]; };
async function cardWinnersFor(env, act, week, wins7) {
  const picks = (Array.isArray(week.winners) ? week.winners : []).filter(x => x && /^[\w-]{4,64}$/.test(x.sub_id || '')).slice(0, 3);
  if (!picks.length) return [];
  const rows = ((await env.DB.prepare(`SELECT sub_id, trybe_id, creator, product, thumb, angle, transcript FROM p_trybe_sub WHERE act_id = ?1 AND sub_id IN (${picks.map((_, i) => `?${i + 2}`).join(',')})`)
    .bind(act, ...picks.map(x => x.sub_id)).all().catch(() => ({ results: [] }))).results) || [];
  const by = new Map(rows.map(r => [r.sub_id, r])), w7 = new Map((wins7 || []).filter(w => w.sub_id).map(w => [w.sub_id, w]));
  // A sale video never goes on the shared screen, even when picked; a why that pitches a sale is not read out.
  return picks.filter(p => !isSaleVideo(by.get(p.sub_id))).map((p, i) => {
    const s = by.get(p.sub_id) || {}, w = w7.get(p.sub_id) || {}, angle = s.angle || w.angle || '';
    return { rank: i + 1, sub_id: p.sub_id, name: shortName(s.creator || w.creator), product: String(s.product || w.product || '').split(', ').slice(0, 2).join(', '),
      thumb: s.thumb || w.thumb || null, angle: isSaleLine(angle) ? '' : angle, why: isSaleLine(p.why) ? '' : String(p.why || '') };
  });
}

/* ---------- kickoff ---------- */
async function brandDrive(env, act) {
  const c = await env.DB.prepare(`SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'drive' LIMIT 1`).bind(act).first().catch(() => null);
  const asUrl = s => { const t = String(s || '').trim(); if (!t) return null; if (/^https?:/.test(t)) return t; return /^[\w-]{10,}$/.test(t) ? `https://drive.google.com/drive/folders/${t}` : null; };
  if (c?.external_id) return asUrl(c.external_id);
  const p = safe((await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'profile'`).bind(act).first().catch(() => null))?.data_json, {});
  if (p?.drive) return asUrl(p.drive);
  const n = await env.DB.prepare(`SELECT drive_url FROM p_newclient WHERE act_id = ?1 AND drive_url IS NOT NULL LIMIT 1`).bind(act).first().catch(() => null);
  return asUrl(n?.drive_url);
}
async function kickoffData(env, d, act, who, origin) {
  const today = d.centralDate ? d.centralDate() : centralToday();
  const call = await openCall(env, 'kickoff', '', today, who, `Creative kickoff ${today}`);
  const board = await listBoard(env, { ...d, origin }, { act: act || 'all' });
  const cards = board.cards.filter(c => c.board === 'brief');
  const ids = cards.map(c => c.id);
  const ko = ids.length ? ((await env.DB.prepare(`SELECT id, kickoff_at FROM p_br_batch WHERE id IN (${ids.map((_, i) => `?${i + 1}`).join(',')})`).bind(...ids).all()).results || []) : [];
  const kickedOn = Object.fromEntries(ko.map(r => [r.id, r.kickoff_at]));
  const acts = [...new Set(cards.map(c => c.act_id))];
  const brandCtx = {};
  await Promise.all(acts.map(async a => {
    const rep = readOf(await latestReport(env, a, 'weekly'));
    brandCtx[a] = { winners: rep ? rep.winners : [], basis: rep?.basis || null, week: rep ? rep.period_start : null, drive: await brandDrive(env, a) };
  }));
  return {
    kind: 'kickoff', today, call,
    /* A card that has sat in Brief for three weeks is parked, not this week's work: listed as `old`, shown on request. */
    briefs: cards.map(c => ({ ...c, kickoff_at: kickedOn[c.id] || null, old: parked(c, today) })).sort((a, b) => (a.old ? 1 : 0) - (b.old ? 1 : 0) || a.brand.localeCompare(b.brand) || (+a.num || 0) - (+b.num || 0)),
    brands: brandCtx, team: ROSTER.map(r => r.name),
  };
}

/** Parked, not this week's work: the team's template and scratch cards in the Brief column (a title that is only
 *  "Test", only the number, or a "Template"), and anything that has sat there three weeks with no due date. */
function parked(c, today) {
  const t = String(c.title || '').trim();
  if (!t || /template/i.test(t) || /^test$/i.test(t) || t === String(c.num)) return true;
  return !!c.since && c.since < addDays(today, -21) && !c.due;
}

/** One brief closed on the kickoff call: the deal on the card, one comment that is the record, the card to Making. */
export async function kickoffDone(env, d, body, who) {
  await ensureCalls(env);
  const card = await env.DB.prepare(`SELECT id, act_id, num, title, board_stage, assignee_name, due_on FROM p_br_batch WHERE id = ?1`).bind(String(body.card || '')).first();
  if (!card) throw err(404, 'No such brief.');
  const fields = { id: card.id };
  if (body.owner != null && clean(body.owner, 40) !== (card.assignee_name || '')) fields.owner = clean(body.owner, 40);
  if (body.due != null && body.due !== (card.due_on || '')) { if (body.due && !ymdOk(body.due)) throw err(400, 'Pick a due date.'); fields.due = body.due || ''; }
  if (body.format) fields.format = body.format;
  const out = { card: card.id, asana: null, comment: null, moved: null };
  if (Object.keys(fields).length > 1) { const r = await setField(env, d, fields, who); out.asana = r.asana; }
  const count = Math.max(0, Math.min(99, parseInt(body.count, 10) || 0));
  const due = fields.due ?? card.due_on ?? '';
  const parts = [count ? `${count} ad${count === 1 ? '' : 's'}` : '', body.format || '', due ? `due ${new Date(due + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}` : '', (fields.owner ?? card.assignee_name) ? `${fields.owner ?? card.assignee_name} makes it` : ''].filter(Boolean);
  const note = keep(body.note, 3000);
  const text = noDash(`Kickoff ${centralToday()}: agreed ${parts.join(', ') || 'to go ahead'}.${note ? `\n${note}` : ''}`);
  out.comment = await addComment(env, d, { id: card.id, body: text, kind: 'comment' }, who, null);
  await env.DB.prepare(`UPDATE p_br_batch SET kickoff_at = ?2 WHERE id = ?1`).bind(card.id, now()).run();
  if ((card.board_stage || 'brief') === 'brief') out.moved = await moveCard(env, d, { id: card.id, to: 'making' }, who).catch(e => ({ error: e.message }));
  if (body.id) {
    const c = await loadCall(env, String(body.id));
    if (c) { const st = c.state || {}; st.done = { ...(st.done || {}), [card.id]: { at: now(), by: nameOfEmail(who), text } }; await saveState(env, c.id, st, who); }
  }
  return { ok: true, ...out, text };
}

/* ---------- Finish: the typed call, through the same confirm a Fireflies call takes ---------- */
const WEEK_SCHEMA = { type: 'object', additionalProperties: false, required: ['brands'], properties: { brands: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['brand_id', 'this_week'], properties: { brand_id: { type: 'string' }, this_week: { type: 'array', items: { type: 'string' } } } } } } };
/** The "For the client" box, typed on the call: one line per non-empty line, verbatim (only whitespace and dashes tidied), 5 max. */
const typedLines = s => String(s ?? '').replace(/\r/g, '').split('\n').map(x => noDash(clean(x.replace(/^\s*[-*\u2022]\s*/, ''), 300))).filter(Boolean).slice(0, 5);
/** FALLBACK ONLY, for a brand whose "For the client" box is empty: 2 to 4 "This week" lines written from what the call agreed. */
async function clientLines(env, d, rows) {
  const has = rows.filter(r => !r.client.length && (r.read || r.batches.length));
  if (!has.length) return {};
  const system = `You write the "This week" lines a Mobius Digital client reads in their weekly report, from what the team agreed on its Monday call. 2 to 4 lines per brand. Say what we are doing this week and why, in plain words the client uses. Never a team member's name, never a cost or a ROAS, never another brand, never "the AI", no em dashes. Never invent anything that is not in the notes.`;
  const user = has.map(r => `BRAND ${r.brand_id} (${r.name})\nThe read: ${r.read || '(none)'}\nAgreed batches:\n${r.batches.map(x => `- ${x.text}`).join('\n') || '(none)'}`).join('\n\n');
  try { const o = await model(env, d, { model: SONNET, system, user, schema: WEEK_SCHEMA, max: 3000 }); return Object.fromEntries((o.brands || []).map(b => [b.brand_id, (b.this_week || []).map(x => noDash(clean(x, 300))).filter(Boolean).slice(0, 4)])); }
  catch { return {}; }
}
/** Calls v2: the Trybe tiles (approved videos not in an ad yet, those waiting over a week, pending). Same rule as trybe.js queueAll. */
async function trybeCounts(env, act, today) {
  const NL = `status = 'approved' AND ads_count = 0 AND NOT EXISTS (SELECT 1 FROM p_trybe_ad a WHERE a.act_id = s.act_id AND a.trybe_id = s.trybe_id)`;
  const r = await env.DB.prepare(`SELECT SUM(${NL}) AS queue, SUM(${NL} AND approved_seen <= ?2) AS stale, SUM(status = 'pending') AS pending FROM p_trybe_sub s WHERE act_id = ?1`).bind(act, addDays(today, -7)).first();
  return { queue: +(r && r.queue) || 0, stale: +(r && r.stale) || 0, pending: +(r && r.pending) || 0 };
}
/** Calls v2: one brand's typed state as the plan it kept and the decision lines for its Slack recap. */
function v2Lines(s, who = {}) {
  const live = arr => (arr || []).filter(x => x && clean(x.text, 300) && x.on !== false && x.vote !== 'n');
  const kept = live(s.batches), gkept = live(s.gplan), ekept = live(s.eplan), akept = live(s.aplan);
  const planLine = (x, tag) => `${tag}${x.vote === 'y' ? ' approved' : x.vote === 'c' ? ' needs changes' : ''}: ${clean(x.text, 300)}${x.vote === 'c' && clean(x.note, 300) ? `. Change: ${clean(x.note, 300)}` : ''}${x.owner ? ` (${clean(x.owner, 40)})` : ''}`;
  const extra = [
    ...kept.map(x => planLine(x, `Meta plan${who.meta ? ` (${who.meta})` : ''}`)),
    ...gkept.map(x => planLine(x, 'Google plan (Radhesh)')),
    ...akept.map(x => planLine(x, 'Amazon plan (Hamza)')),
    ...ekept.map(x => planLine(x, 'Email plan')),
    ...(s.calls || []).filter(x => x && clean(x.text, 300)).map(x => `For the media buyer: ${clean(x.text, 300)}`),
    ...(s.changes || []).filter(x => clean(x, 300)).map(x => `Changed on the call: ${clean(x, 300)}`),
    /* 2026-11-10: the Trybe decisions made in the meeting, counted (each one is also its own Change Log line). */
    ...(() => { const v = Object.values(s.rv || {}).filter(x => x && x.done); if (!v.length) return []; const n = re => v.filter(x => re.test(x.done)).length; const parts = [[n(/approved/i), 'approved'], [n(/changes/i), 'sent back for changes'], [n(/rejected/i), 'rejected']].filter(p => p[0]); return [`Trybe: ${parts.map(p => `${p[0]} ${p[1]}`).join(', ')}`]; })(),
    ...(s.ideas || []).filter(x => x && clean(x.text, 300)).map(x => `Idea: ${clean(x.text, 300)}`),
    ...(s.sends || []).filter(x => x && clean(x.text, 300)).map(x => `We send the client: ${clean(x.text, 300)}${ymdOk(x.due) ? ` by ${x.due}` : ''}`),
    ...Object.entries(s.money || {}).filter(([, m]) => m && m.m).map(([camp, m]) => `Money: ${m.m} ${clean(camp, 120)}${m.amt ? ` to ${clean(String(m.amt), 20)} a day` : ''}`),
    ...(s.diag && s.diag.pick ? [`Ads or site: ${s.diag.pick}${s.diag.txt ? `. ${clean(s.diag.txt, 300)}` : ''}`] : []),
    ...(clean(s.offer, 300) ? [`Live offer on the site: ${clean(s.offer, 300)}`] : []),
  ].map(x => noDash(x));
  return { kept, extra };
}
const item = (kind, x) => ({ text: clean(x.text, 300), detail: clean(x.detail, 2000), owner: clean(x.owner, 40), due: ymdOk(x.due) ? x.due : '', kind, area: kind === 'brief' ? 'ads' : '' });

export async function finishCall(env, d, body, who) {
  await ensureCalls(env);
  const c = await loadCall(env, String(body.id || ''));
  if (!c) throw err(404, 'No such call.');
  if (c.status === 'finished') throw err(400, 'This call is already finished.');
  if (c.kind === 'kickoff') {
    await env.DB.prepare(`UPDATE p_call SET status = 'finished', finished_by = ?2, finished_at = ?3, result_json = ?4 WHERE id = ?1`).bind(c.id, who, now(), JSON.stringify({ briefs: Object.keys(c.state?.done || {}).length })).run();
    return { ok: true, kind: 'kickoff', briefs: Object.keys(c.state?.done || {}).length };
  }
  if (c.kind === 'creator') {
    /* The creator call makes no tasks: it closes with the one ask, posted in the brand's #this-week only when ticked
       (nothing creator-facing goes out unless the person on the call says so; Lucky posts from its own app). */
    const st = c.state || {};
    const ask = noDash(keep(st.ask, 600));
    const by = ymdOk(st.ask_due) ? st.ask_due : '';
    const line = ask ? `${ask}${by ? ` By ${new Date(by + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })}.` : ''}` : '';
    let posted = null;
    if (body.post && line && c.act_id !== LUCKY && !(c.result && c.result.posted && c.result.posted.ok)) {
      try { await postCallAsk(env, c.act_id, line); posted = { ok: true }; } catch (e) { posted = { ok: false, why: e.message }; }
    }
    const result = { ask: line, posted: posted || (c.result && c.result.posted) || null };
    await env.DB.prepare(`UPDATE p_call SET status = 'finished', finished_by = ?2, finished_at = ?3, result_json = ?4 WHERE id = ?1`).bind(c.id, who, now(), JSON.stringify(result)).run();
    return { ok: true, kind: 'creator', result };
  }
  /* a call typed in the v6 page is finished there (quiet): the old screen's Finish would post and call the model */
  if (c.state && c.state.v6 && body.v6 !== true) throw err(409, 'This call is running in the new Meetings page. Finish it there.');
  /* claim the row first, so two Finish presses at once never make every task and ask twice */
  /* the claim stamps updated_at; a claim older than CLAIM_MS was cut off and may be taken again */
  const claim = await env.DB.prepare(`UPDATE p_call SET status = 'finishing', updated_at = ?2 WHERE id = ?1 AND (status = 'live' OR (status = 'finishing' AND COALESCE(updated_at, '') < ?3))`).bind(c.id, now(), claimCutoff()).run();
  if (!(claim && claim.meta && claim.meta.changes > 0)) throw err(409, 'Someone else is finishing this call.');
  try { return await finishTyped(env, d, body, who, c); }
  catch (e) {
    await env.DB.prepare(`UPDATE p_call SET status = 'live' WHERE id = ?1 AND status = 'finishing'`).bind(c.id).run().catch(() => {});
    throw e;
  }
}
/* Monday and client calls, once the row is claimed: everything typed, where it lives. */
async function finishTyped(env, d, body, who, c) {
  const brands = await d.listBrands(env);
  const nameOf = id => brands.find(b => b.act_id === id)?.name || id;
  const st = c.state || {};
  const rows = [];
  /* v6 (2026-12-01): only the v6 boxes go anywhere (tasks, asks, Tell the client); the plan, the team notes, the old
     screen's batches and recap lines stay in the row. No model call, no Slack, no Daily Brief note. */
  const v6 = body.v6 === true;
  const notes = { kind: c.kind === 'monday' ? 'monday_call' : 'client_call', summary: '', brands: [], live: true };
  if (c.kind === 'monday') {
    for (const [act, s] of Object.entries(st.brands || {})) {
      if (!brands.some(b => b.act_id === act)) continue;
      /* CALLS V2 (2026-11-09, st.layout 2; Cole: "ads to brief is redundant, the strategists brief themselves"): the plan's
         lines are voted on, not turned into briefs. A thumbs-up line is a decision ("Plan: ..."), a thumbs-down line is
         dropped, an unvoted line stays a decision. The new boxes (ideas, what we send the client, money moves, the
         ads-or-site read, the live offer) go in the brand's Slack recap as decisions. */
      if (v6) {
        const r = { brand_id: act, name: nameOf(act), read: '', client: typedLines(s.client), batches: [], plan: [], extra: [], jobs: (s.jobs || []).filter(x => x && clean(x.text, 300) && x.on !== false), asks: (s.asks || []).filter(x => x && clean(x.text, 300) && x.on !== false) };
        if (r.client.length || r.jobs.length || r.asks.length) rows.push(r);
        /* after a Reopen, a brand whose Tell the client lines were all deleted still goes through, so the draft's
           This week is emptied (the before and after check below drops it when it never had any) */
        else if (c.result && typeof s.client === 'string') rows.push({ ...r, clear: true });
        continue;
      }
      const v2 = st.layout === 2;
      const { kept, extra } = v2 ? v2Lines(s, { meta: clean(s.strat, 40) }) : { kept: [], extra: [] };
      const r = { brand_id: act, name: nameOf(act), read: clean(s.read, 2000), client: typedLines(s.client), batches: v2 ? [] : (s.batches || []).filter(x => x && clean(x.text, 300) && x.on !== false), plan: v2 ? kept : [], extra, jobs: (s.jobs || []).filter(x => x && clean(x.text, 300)), asks: (s.asks || []).filter(x => x && clean(x.text, 300) && x.on !== false) };
      if (r.read || r.client.length || r.batches.length || r.extra.length || r.jobs.length || r.asks.length) rows.push(r);
    }
    const lines = v6 ? {} : await clientLines(env, d, rows.map(r => r.plan.length ? { ...r, batches: r.plan } : r));
    for (const r of rows) notes.brands.push({ brand_id: r.brand_id, decisions: v6 ? [] : [...(r.read ? [r.read] : []), ...r.extra], items: [...r.jobs.map(x => item('team', x)), ...r.batches.map(x => item('brief', x)), ...r.asks.map(x => item('client_owes', x))], this_week: r.client.length ? r.client : (lines[r.brand_id] || []), need_from_client: r.asks.map(x => clean(x.text, 300)), ...(r.clear ? { clear_this_week: true } : {}) });
    const theme = clean(st.theme, 600);
    const agencyJobs = (st.agency || []).filter(x => x && clean(x.text, 300) && (!v6 || x.on !== false));
    if (v6 ? agencyJobs.length : theme || agencyJobs.length) notes.brands.unshift({ brand_id: '', decisions: theme && !v6 ? [theme] : [], items: agencyJobs.map(x => item('team', x)), this_week: [], need_from_client: [] });
    notes.summary = theme ? `This week, every brand: ${theme}` : `Monday call, ${rows.length} brand${rows.length === 1 ? '' : 's'}.`;
  } else {
    const act = c.act_id;
    const promised = (st.promised || []).filter(x => x && clean(x.text, 300) && (!v6 || x.on !== false));
    const asks = (st.asks || []).filter(x => x && clean(x.text, 300) && (!v6 || x.on !== false));
    const news = clean(st.news, 2000);
    const items = [...promised.map(x => item('team', x)), ...asks.map(x => item('client_owes', x))];
    if (!v6 || items.length) notes.brands.push({ brand_id: act, decisions: news && !v6 ? [`Their news: ${news}`] : [], items, this_week: [], need_from_client: [] });
    notes.summary = news ? `Client call with ${nameOf(act)}. Their news: ${news}` : `Client call with ${nameOf(act)}.`;
  }
  /* REOPENED (2026-10-26): a call finished before keeps what its Finish made (result_json). Finishing again makes only
     the lines that are new: a task, brief or request whose words were already made for that brand is dropped, and a
     brand with nothing new and the same notes as last time is left out (no second Slack note). */
  await ensureMeetings(env);
  const mid = `live_${c.id.replace(/[^a-z0-9_]/gi, '_')}`;
  const prev = c.result && Array.isArray(c.result.brands) ? c.result : null;
  if (prev) {
    const made = madeKeys(prev);
    const before = safe((await env.DB.prepare(`SELECT notes_json FROM p_meeting WHERE id = ?1`).bind(mid).first().catch(() => null))?.notes_json, null);
    const sameNotes = b => { const o = (before?.brands || []).find(x => (x.brand_id || '') === (b.brand_id || '')); return !!o && JSON.stringify([o.decisions || [], o.this_week || [], o.need_from_client || []]) === JSON.stringify([b.decisions || [], b.this_week || [], b.need_from_client || []]); };
    /* v6: a brand whose This week lines (and asks) were all deleted since the first Finish empties the draft's This
       week; a clear only runs where the first Finish put lines there */
    /* read from the weekly draft itself (any earlier Finish of this call), not only the last Finish's notes */
    const drafted = new Set();
    if (v6) for (const b of notes.brands) {
      if (!b.brand_id || (b.this_week || []).length) continue;
      const rep = await env.DB.prepare(`SELECT data_json FROM reports WHERE act_id = ?1 AND period = 'weekly' AND status IN ('draft', 'handled') ORDER BY period_start DESC LIMIT 1`).bind(b.brand_id).first().catch(() => null);
      const dj = safe(rep && rep.data_json, null);
      if (dj && (dj.this_week || []).length && dj.this_week_from && dj.this_week_from.meeting === mid) drafted.add(b.brand_id);
    }
    const hadLines = b => drafted.has(b.brand_id);
    notes.brands = notes.brands.map(b => ({ ...b, items: b.items.filter(i => !made.has(itemKey(b.brand_id, i.text))),
      ...(v6 && b.brand_id && !(b.this_week || []).length && hadLines(b) ? { clear_this_week: true } : {}) }))
      .filter(b => (!b.clear_this_week || hadLines(b)) && (b.items.length || !sameNotes(b)));
    if (!notes.brands.length) {
      await env.DB.prepare(`UPDATE p_call SET status = 'finished', finished_by = ?2, finished_at = ?3 WHERE id = ?1`).bind(c.id, who, now()).run();
      return { ok: true, kind: c.kind, meeting: c.meeting_id || mid, result: prev, recap: prev.recap || null, nothing_new: true };
    }
  }
  if (!notes.brands.length) {
    if (!v6) throw err(400, 'Nothing was typed on this call yet.');
    /* v6: an empty call still finishes (the page says "Nothing typed on this call."). */
    const empty = { brands: [], agency: null, warnings: [] };
    await env.DB.prepare(`UPDATE p_call SET status = 'finished', finished_by = ?2, finished_at = ?3, result_json = ?4 WHERE id = ?1`).bind(c.id, who, now(), JSON.stringify(empty)).run();
    return { ok: true, kind: c.kind, result: empty, empty: true };
  }
  /* The p_meeting row the confirm writes from. Its id ties a later Fireflies read of the same call to this one. */
  const title = c.title || (c.kind === 'monday' ? 'Monday call' : 'Client call');
  await env.DB.prepare(`INSERT INTO p_meeting (id, title, date, at, duration, organizer, attendees_json, chars, kind, notes_json, status, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, NULL, ?5, '[]', 0, ?6, ?7, 'extracted', ?4, ?4)
    ON CONFLICT(id) DO UPDATE SET notes_json = excluded.notes_json, status = 'extracted', updated_at = excluded.updated_at`).bind(mid, title, c.date, now(), who, notes.kind, JSON.stringify(notes)).run();
  const result = await confirmMeeting(env, d, { id: mid, summary: notes.summary, brands: notes.brands, ...(v6 ? { quiet: true } : {}) }, nameOfEmail(who));
  /* THE KIT (2026-10-20): what the call decided feeds the brand's Daily Brief. The brief's "What we're doing" is written
     only from the buyer's note (settings briefNote:<brand>, read for 2 days) and the Change Log, so the call's team jobs,
     briefs and promises are appended there, one line each, never a line twice. A failure here never fails the call. */
  if (!v6) try {
    for (const b of notes.brands) {
      if (!b.brand_id) continue;
      const lines = (b.items || []).filter(x => x && x.kind !== 'client_owes' && clean(x.text, 300)).map(x => clean(x.text, 300));
      if (lines.length) await appendBriefNote(env, b.brand_id, lines);
    }
  } catch (e) { console.log('brief note from call', e.message); }
  /* The client call's recap, only when the person ticked it and read it on the screen.
     It goes out as Cole (his Slack user token), never as the Locus bot: a recap to a client
     is from the person who ran the call. No bot fallback; if his token is missing or he is
     not in the channel it fails loudly and the screen says why (Cole, 2026-11-04). */
  let recap = null;
  if (!v6 && c.kind === 'client' && body.recap && clean(body.recap, 4000) && !(prev && prev.recap && prev.recap.posted)) {
    const ch = (await env.DB.prepare(`SELECT brief_channel FROM brand_accounts WHERE act_id = ?1`).bind(c.act_id).first().catch(() => null))?.brief_channel;
    if (!ch) recap = { posted: false, why: 'This brand has no client channel.' };
    else { try { await d.slackPost(env, ch, noDash(keep(body.recap, 4000)), null, { kind: 'client_recap' }); recap = { posted: true }; } catch (e) { recap = { posted: false, why: e.message }; } }
  }
  const all = prev ? mergeResults(prev, result) : result;
  await env.DB.prepare(`UPDATE p_call SET status = 'finished', finished_by = ?2, finished_at = ?3, meeting_id = ?4, result_json = ?5 WHERE id = ?1`)
    .bind(c.id, who, now(), mid, JSON.stringify({ ...all, recap: recap || (prev && prev.recap) || null })).run();
  return { ok: true, kind: c.kind, meeting: mid, result: all, recap };
}
/* What a Finish already made, as brand|words keys (a brief that fell back to a task keeps its words, so it counts too). */
const itemKey = (act, text) => `${act || ''}|${String(text || '').toLowerCase().replace(/^write a brief:\s*/, '').replace(/\s+/g, ' ').trim()}`;
function madeKeys(res) {
  const out = new Set();
  for (const r of [...(res.brands || []), ...(res.agency ? [res.agency] : [])]) for (const k of ['tasks', 'briefs', 'asks']) for (const t of r[k] || []) if (!t.error) out.add(itemKey(r.brand_id, t.text));
  return out;
}
/* The Finished summary after a second Finish: what the first one made plus what this one added, per brand. */
function mergeResults(a, b) {
  const one = (x, y) => (!x ? y : !y ? x : { ...x, ...y, tasks: [...(x.tasks || []), ...(y.tasks || [])], briefs: [...(x.briefs || []), ...(y.briefs || [])], asks: [...(x.asks || []), ...(y.asks || [])], report: y.report || x.report, slack: !!(x.slack || y.slack) });
  const ids = [...new Set([...(a.brands || []), ...(b.brands || [])].map(r => r.brand_id))];
  return { brands: ids.map(id => one((a.brands || []).find(r => r.brand_id === id), (b.brands || []).find(r => r.brand_id === id))), agency: one(a.agency, b.agency), warnings: [...(b.warnings || [])] };
}
/** Reopen (2026-10-26): a finished call goes back to open so it can be edited and finished again. Nothing is undone. */
export async function reopenCall(env, body, who) {
  await ensureCalls(env);
  const c = await loadCall(env, String(body.id || ''));
  if (!c) throw err(404, 'No such call.');
  /* a Finish cut off mid-request: Reopen takes a stale claim back too */
  if (c.status === 'finishing') { await freeStale(env, c); return { ok: true, id: c.id, status: c.status, state: c.state || {} }; }
  if (c.status !== 'finished') return { ok: true, id: c.id, status: c.status };
  await env.DB.prepare(`UPDATE p_call SET status = 'live', updated_by = ?2, updated_at = ?3 WHERE id = ?1`).bind(c.id, who, now()).run();
  return { ok: true, id: c.id, status: 'live', state: c.state || {} };
}

/** The buyer's note the Daily Brief reads (worker.js briefNoteFor): keep what is under 2 days old, add the new lines. */
async function appendBriefNote(env, brandId, lines) {
  const key = `briefNote:${brandId}`;
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(key).first().catch(() => null);
  let cur = null; try { cur = row && row.value ? JSON.parse(row.value) : null; } catch {}
  const fresh = cur && cur.at && Date.now() - Date.parse(cur.at) < 48 * 3600e3 ? String(cur.text || '') : '';
  const have = new Set(fresh.split('\n').map(x => x.trim()).filter(Boolean));
  const next = [...have, ...lines.filter(l => !have.has(l))].join('\n').slice(0, 1500);
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(key, JSON.stringify({ text: next, at: new Date().toISOString() })).run();
}

/** What a finished call of that date already typed, for the Fireflies read of the same call (meetings.js extract). */
export async function typedOnCall(env, date) {
  try {
    await ensureCalls(env);
    const rows = (await env.DB.prepare(`SELECT kind, act_id, meeting_id FROM p_call WHERE date = ?1 AND status = 'finished' AND kind IN ('monday', 'client')`).bind(date).all()).results || [];
    const out = [];
    for (const r of rows) {
      const m = await env.DB.prepare(`SELECT notes_json FROM p_meeting WHERE id = ?1`).bind(r.meeting_id).first().catch(() => null);
      const n = safe(m?.notes_json, null);
      for (const b of n?.brands || []) for (const i of b.items || []) out.push(`${b.brand_id || 'agency'}: [${i.kind}] ${i.text}${i.owner ? ` (${i.owner})` : ''}`);
    }
    return out;
  } catch { return []; }
}

/* ---------- Google by campaign type, for the read (lazy: one brand at a time) ---------- */
async function googleTypes(env, d, act, from, to) {
  if (!d.adsReport) return { rows: [] };
  const r = await d.adsReport(env, act, from, to).catch(e => ({ error: e.message }));
  if (r?.error || !Array.isArray(r?.campaigns)) return { rows: [], error: r?.error || null };
  const LABEL = { SEARCH: 'Search', SHOPPING: 'Shopping', PERFORMANCE_MAX: 'Performance Max', DEMAND_GEN: 'Demand Gen', VIDEO: 'YouTube', DISPLAY: 'Display' };
  const by = {};
  for (const c of r.campaigns) {
    const t = LABEL[c.type || c.channel_type || c.advertising_channel_type] || 'Other';
    const name = String(c.name || '');
    const key = t === 'Search' && /brand/i.test(name) ? 'Brand search' : t;
    by[key] = by[key] || { label: key, spend: 0, campaigns: 0 };
    by[key].spend += +c.cost || +c.spend || 0; by[key].campaigns++;
  }
  return { rows: Object.values(by).filter(x => x.spend > 0).sort((a, b) => b.spend - a.spend) };
}

/* ---------- routes ---------- */
export async function handleCalls(request, env, url, path, json, d) {
  if (path !== '/api/calls' && !path.startsWith('/api/calls/')) return null;
  if (!(await d.isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  if (d.clientScope && d.clientScope(request)) return json({ error: 'The team\'s page.' }, 403);
  await ensureCalls(env);
  try {
    const who = (await d.sessionEmail(env, request).catch(() => null)) || 'the team';
    if (path === '/api/calls/screen' && request.method === 'GET') {
      const kind = url.searchParams.get('kind') || 'monday';
      if (!KINDS.includes(kind)) return json({ error: 'Pick a call.' }, 400);
      const act = url.searchParams.get('act') || '';
      if (kind === 'monday') return json(await mondayData(env, d, who));
      if (kind === 'client') return json(await clientData(env, d, act, who));
      if (kind === 'creator') return json(await creatorData(env, d, act && act !== 'all' ? act : '', who));
      return json(await kickoffData(env, d, act && act !== 'all' ? act : 'all', who, url.origin));
    }
    /* A creator video for the creator call, asked for on click (Trybe's file links are not kept). */
    if (path === '/api/calls/clip' && request.method === 'GET') {
      const act = url.searchParams.get('act') || '', sub = url.searchParams.get('sub') || '';
      if (!act || !sub) return json({ error: 'Need act and sub.' }, 400);
      return json({ url: await callClipUrl(env, d, act, sub) });
    }
    if (path === '/api/calls/google' && request.method === 'GET') {
      const act = url.searchParams.get('act') || '', from = url.searchParams.get('from'), to = url.searchParams.get('to');
      if (!act || !ymdOk(from) || !ymdOk(to)) return json({ error: 'Need act, from and to.' }, 400);
      return json(await googleTypes(env, d, act, from, to));
    }
    if (path === '/api/calls/open' && request.method === 'GET') return json(await openForV6(env, d, url, who));
    if (path === '/api/calls/history' && request.method === 'GET') {
      const rows = (await env.DB.prepare(`SELECT id, kind, act_id, date, title, status, finished_by, finished_at, meeting_id FROM p_call WHERE status = 'finished' AND kind IN ('monday', 'client') ORDER BY date DESC, started_at DESC LIMIT 30`).all()).results || [];
      return json({ calls: rows });
    }
    if (path === '/api/calls/state' && (request.method === 'PUT' || request.method === 'POST')) {
      const body = await request.json().catch(() => ({}));
      const c = await loadCall(env, String(body.id || ''));
      if (!c) return json({ error: 'No such call.' }, 404);
      await freeStale(env, c);
      if (closed(c.status)) return json({ error: 'This call is finished.' }, 400);
      if (Array.isArray(body.ops)) return json(await saveOps(env, d, c.id, body.ops, who));
      if (!body.state || typeof body.state !== 'object' || Array.isArray(body.state)) return json({ error: 'Nothing to save.' }, 400);
      /* the old screen's whole-state copy would wipe every box typed in the v6 page since it loaded */
      if (c.state && c.state.v6) return json({ error: 'This call is running in the new Meetings page. Open it there.' }, 409);
      /* one statement on the rev read above: a v6 op landing in between makes this save miss, never overwrite it */
      const str = JSON.stringify(body.state);
      if (str.length > 400000) return json({ error: 'The call notes are too long to save.' }, 400);
      const at = now();
      const w = await env.DB.prepare(`UPDATE p_call SET state_json = ?2, updated_by = ?3, updated_at = ?4, rev = COALESCE(rev, 0) + 1 WHERE id = ?1 AND COALESCE(rev, 0) = ?5 AND status = 'live'`).bind(c.id, str, who, at, +c.rev || 0).run();
      if (!(w && w.meta && w.meta.changes > 0)) return json({ error: 'Someone else saved this call. Reload it.' }, 409);
      return json({ ok: true, at });
    }
    if (request.method !== 'POST') return json({ error: 'not found' }, 404);
    const body = await request.json().catch(() => ({}));
    if (path === '/api/calls/parse') return json(await parseQuick(env, d, body.text, { act: String(body.act || '') }));
    if (path === '/api/calls/done') return json({ ok: true, item: await markDone(env, String(body.item || ''), body.done !== false, { by: who, how: 'tick' }) });
    if (path === '/api/calls/finish') return json(await finishCall(env, d, body, who));
    if (path === '/api/calls/reopen') return json(await reopenCall(env, body, who));
    if (path === '/api/calls/kickoff/done') return json(await kickoffDone(env, d, body, who));
    return json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: e.message }, e.status >= 400 && e.status < 600 ? e.status : 500); }
}

export const _test = { CLAIM_MS, winnersLosers, readOf, callId, mondayOf, parked, typedLines, itemKey, madeKeys, mergeResults, v2Lines, applyOps, withRids, callBrands, callOut, saveOps };
