/* Meetings: the pure parts (no DOM, no network), tested in tests/meetings.mjs.
     steps(kind, brands)        the step pills: Scoreboard, one per brand in the server's order, Agency, Finish (a client
                                call: its one brand, then Finish)
     ops                        textOp, rowOp, removeOp: the exact shapes PUT /api/calls/state { id, ops } accepts
     applyLocal(state, ops)     the same ops on this tab's copy (what the page draws before the server answers)
     mergeRemote(local, remote, dirty)   another person's typing: remote wins on every box this tab has not touched
     finishPreview(state, kind, brands)  what Finish will make, per brand
     clientBand(state)          the only keys a client call draws
     cleanLine(text)            a typed line tidied (spaces, dashes)
     clockState, pager          the meeting clock and the phone foot (B4)
     pastList, typedLines, keepBody   Past meetings: the list, a finished call's typed lines, the Pull tasks body (B4)
   The page never works a number out here: every number on a meeting is the brand's weekly report as it will be sent. */

/* The boxes. Text boxes take { set }; list boxes take { upsert } or { remove }. Same list as the worker (callscreen.js
   applyOps): a box not named here never leaves the page. */
export const BRAND_TEXT = Object.freeze(['client', 'plan', 'read']);
export const BRAND_LIST = Object.freeze(['jobs', 'asks']);
export const TOP_TEXT = Object.freeze(['theme', 'news']);
export const TOP_LIST = Object.freeze(['agency', 'promised', 'asks']);

/** The words for each box: its label and where Finish sends it (the 12px line under the box). */
export const BOXES = Object.freeze({
  client: { label: 'Tell the client this week', goes: 'Goes to their weekly report, This week. Only after a person approves the report.' },
  plan: { label: 'This week\'s plan', goes: 'Stays here. Team only.' },
  read: { label: 'Team notes', goes: 'Stays here. Team only, hidden in Present.' },
  jobs: { label: 'Tasks', goes: 'Goes to Tasks when you finish.' },
  asks: { label: 'What we need from the client', goes: 'Goes to their Requests and the report\'s Need from you.' },
  agency: { label: 'Agency tasks', goes: 'Goes to Tasks when you finish.' },
  news: { label: 'Your news', goes: 'Stays in the meeting notes.' },
  casks: { label: 'What we need from you', goes: 'Goes to your Requests.' },
  promised: { label: 'What we are sending you', goes: 'Goes on our list for this week.' },
});

export const slugOf = name => String(name || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'brand';

/** The steps of a call. brands: the server's list in call order [{ act_id, name, strat }].
    -> [{ id, kind: 'score'|'brand'|'agency'|'finish', label, act, strat }] */
export function steps(kind, brands = [], act = null) {
  const brandStep = b => ({ id: slugOf(b.name), kind: 'brand', label: b.name, act: b.act_id, strat: b.strat || '' });
  if (kind === 'client') {
    const b = (brands || []).find(x => x.act_id === act);
    return [...(b ? [brandStep(b)] : []), { id: 'finish', kind: 'finish', label: 'Finish' }];
  }
  return [{ id: 'scoreboard', kind: 'score', label: 'Scoreboard' }, ...(brands || []).map(brandStep), { id: 'agency', kind: 'agency', label: 'Agency' }, { id: 'finish', kind: 'finish', label: 'Finish' }];
}
/** The step the address asks for, or the first. */
export function stepAt(list, id) { return list.find(s => s.id === id) || list[0] || null; }

/* ---------- ops ---------- */
export const brandPath = (act, key) => ['brands', String(act), key];
export const topPath = key => [key];
/** A row id: plain, unique enough for one call, accepted by the worker (letters, digits, _ and -). */
export function newRid(now = Date.now(), rnd = Math.random) { return 'r' + now.toString(36) + Math.floor(rnd() * 1e6).toString(36); }
export const textOp = (path, text) => ({ path: path.slice(), set: String(text == null ? '' : text) });
/** One list row. Only the fields given are sent (an owner change does not resend the words). */
export function rowOp(path, row) {
  const up = { rid: String(row.rid) };
  for (const k of ['text', 'owner', 'due', 'on']) if (row[k] !== undefined) up[k] = k === 'on' ? row[k] !== false : k === 'text' ? cleanLine(row[k]) : String(row[k] == null ? '' : row[k]);
  return { path: path.slice(), upsert: up };
}
export const removeOp = (path, rid) => ({ path: path.slice(), remove: String(rid) });
/** The key of a box ('brands.brand_x.client'), or of one row in a list box ('brands.brand_x.jobs#r1'). */
export const boxKey = (path, rid) => path.join('.') + (rid ? '#' + rid : '');

const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
const getAt = (s, path) => path.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), s);
function holderOf(s, path, make) {
  let o = s;
  for (const k of path.slice(0, -1)) {
    if (!o[k] || typeof o[k] !== 'object') { if (!make) return null; o[k] = {}; }
    o = o[k];
  }
  return o;
}

/** The ops on this tab's copy, as the worker applies them (no brand check: the worker does that). Pure. */
export function applyLocal(state, ops) {
  const s = clone(state || {}) || {};
  for (const op of ops || []) {
    if (!op || !Array.isArray(op.path)) continue;
    const holder = holderOf(s, op.path, true), key = op.path[op.path.length - 1];
    if ('run' in op) { holder[key] = { ...(holder[key] && typeof holder[key] === 'object' ? holder[key] : {}), ...clone(op.run) }; continue; }
    if ('set' in op) { holder[key] = String(op.set == null ? '' : op.set); continue; }
    const list = Array.isArray(holder[key]) ? holder[key] : [];
    if (op.upsert) {
      const i = list.findIndex(x => x && x.rid === op.upsert.rid);
      if (i >= 0) list[i] = { ...list[i], ...op.upsert };
      else list.push({ text: '', ...op.upsert });
    } else if ('remove' in op) {
      const i = list.findIndex(x => x && x.rid === op.remove);
      if (i >= 0) list.splice(i, 1);
    }
    holder[key] = list;
  }
  return s;
}

/** Another person's typing, painted in: the remote state wins on every box and row this tab has not touched (dirty:
    a Set of boxKey()s with unsaved or focused typing here). A dirty text box keeps this tab's words; a dirty row keeps
    this tab's row (or stays removed). Pure. */
export function mergeRemote(local, remote, dirty = new Set()) {
  const out = clone(remote || {}) || {};
  for (const key of dirty) {
    const [p, rid] = String(key).split('#');
    const path = p.split('.');
    if (!rid) {
      const v = getAt(local, path);
      if (v === undefined) continue;
      holderOf(out, path, true)[path[path.length - 1]] = clone(v);
      continue;
    }
    const mine = (getAt(local, path) || []).find(x => x && x.rid === rid);
    const holder = holderOf(out, path, true), k = path[path.length - 1];
    const list = Array.isArray(holder[k]) ? holder[k] : [];
    const i = list.findIndex(x => x && x.rid === rid);
    if (mine && i >= 0) list[i] = clone(mine);
    else if (mine) list.push(clone(mine));
    else if (i >= 0) list.splice(i, 1);
    holder[k] = list;
  }
  return out;
}

/* ---------- typed lines ---------- */
const DASHES = new RegExp('\\s*[' + String.fromCharCode(0x2013, 0x2014) + ']\\s*', 'g');
/** A typed line as it is saved: one line, spaces tidied, a leading bullet dropped, no long dashes. */
export function cleanLine(s) {
  return String(s == null ? '' : s).replace(/\r?\n/g, ' ').replace(/^\s*[-*•]\s*/, '').replace(DASHES, ', ').replace(/\s+/g, ' ').trim().slice(0, 300);
}
/** The "Tell the client" box as the lines Finish will put in the report (one per line, five at most, as the worker
    reads it). */
export function clientLines(text) {
  return String(text == null ? '' : text).split(/\r?\n/).map(cleanLine).filter(Boolean).slice(0, 5);
}
const live = arr => (Array.isArray(arr) ? arr : []).filter(x => x && cleanLine(x.text) && x.on !== false);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** What Finish will make, per brand, from the state as typed. Same rules the worker uses for a v6 Finish. act: the
    client call's brand.
    -> { rows: [{ act, name, tasks, asks, client, text }], agency: { tasks, text } | null, total, nothing } */
export function finishPreview(state, kind, brands = [], act = null) {
  const s = state || {};
  const rows = [];
  let total = 0;
  const words = (tasks, asks, client) => [tasks ? plural(tasks, 'task') : '', asks ? plural(asks, 'client ask') : '', client ? 'This week line' + (client > 1 ? 's' : '') : ''].filter(Boolean).join(', ');
  if (kind === 'client') {
    const tasks = live(s.promised).length, asks = live(s.asks).length;
    if (tasks || asks) {
      const b = (brands || []).find(x => x.act_id === act);
      rows.push({ act, name: b ? b.name : 'This brand', tasks, asks, client: 0, text: words(tasks, asks, 0) });
      total += tasks + asks;
    }
    return { rows, agency: null, total, nothing: total === 0 };
  }
  const order = (brands || []).map(b => b.act_id);
  const acts = [...order, ...Object.keys(s.brands || {}).filter(a => !order.includes(a))];
  for (const act of acts) {
    const one = (s.brands || {})[act];
    if (!one) continue;
    const tasks = live(one.jobs).length, asks = live(one.asks).length, client = clientLines(one.client).length;
    if (!tasks && !asks && !client) continue;
    const b = (brands || []).find(x => x.act_id === act);
    rows.push({ act, name: b ? b.name : act, tasks, asks, client, text: words(tasks, asks, client) });
    total += tasks + asks + client;
  }
  const at = live(s.agency).length;
  const agency = at ? { tasks: at, text: plural(at, 'task') } : null;
  total += at;
  return { rows, agency, total, nothing: total === 0 };
}

/** What a client call draws from the state: news and the two lists, nothing else (no tasks, owners, plan or notes). */
export function clientBand(state) {
  const s = state || {};
  const row = x => ({ rid: x.rid, text: cleanLine(x.text), on: x.on !== false });
  return { news: String(s.news || ''), asks: live(s.asks).map(row), promised: live(s.promised).map(row) };
}

/** Open tasks due by a date (last week's tasks on a brand step). Rows from GET /api/actions. */
export function dueBy(items, today) {
  return (items || []).filter(t => t && t.status !== 'done' && t.due && t.due <= today).sort((a, b) => String(a.due).localeCompare(String(b.due)));
}
/** Open tasks per brand, and how many are late (the Scoreboard). */
export function taskCounts(items, today) {
  const out = {};
  for (const t of items || []) {
    if (!t || t.status === 'done') continue;
    const k = t.act_id || '';
    out[k] = out[k] || { open: 0, late: 0 };
    out[k].open++;
    if (t.due && t.due < today) out[k].late++;
  }
  return out;
}
/** Production cards not live yet, by column (Being made). */
export const BOARD_COLS = Object.freeze([['brief', 'Brief'], ['making', 'Making'], ['review', 'Review'], ['ready', 'Ready']]);
export function boardColumns(cards) {
  const by = Object.fromEntries(BOARD_COLS.map(([k]) => [k, []]));
  for (const c of cards || []) if (c && by[c.board]) by[c.board].push(c);
  return BOARD_COLS.map(([k, label]) => ({ id: k, label, cards: by[k] }));
}

/** Pending ops for one call, kept in this tab until they land (sessionStorage). Pure helpers over a plain object. */
export function queueAdd(queue, ops) {
  const q = (queue || []).slice();
  for (const one of ops) {
    let op = one;
    /* a newer set on the same text box replaces the older one; list ops keep their order */
    if ('set' in op) { const i = q.findIndex(x => 'set' in x && x.path.join('.') === op.path.join('.')); if (i >= 0) q.splice(i, 1); }
    /* the meeting's place: one waiting patch, the newer keys on top (sending one already in the air again is harmless) */
    if ('run' in op) { const i = q.findIndex(x => 'run' in x); if (i >= 0) { const [old] = q.splice(i, 1); op = { path: op.path.slice(), run: { ...old.run, ...op.run } }; } }
    q.push(op);
  }
  return q;
}
/** The queue after a save lands: the ops that were sent come off by identity, so typing queued while the save was in
    the air (including a newer set on the same box) stays queued. Pure. */
export function afterSend(queue, sent) {
  const out = new Set(sent || []);
  return (queue || []).filter(op => !out.has(op));
}

/* ---------- where the meeting is (2026-12-18) ----------
   Cole: leaving the meeting and coming back restarted the clock and put him on step 1. The clock, the step on screen,
   when it opened and the steps moved past now live on the call (state.run, saved like a box: PUT /api/calls/state
   { path: ['run'], run: patch }), so another page, a reload or another computer opens where the meeting is. */
export const runOp = patch => ({ path: ['run'], run: { ...(patch || {}) } });
export const runOf = state => (state && state.run && typeof state.run === 'object' && !Array.isArray(state.run) ? state.run : {});
/** The step to open: the one the address names, else the one the meeting was on, else the first. Pure. */
export function openStep(list = [], urlId = null, run = {}) {
  return (urlId && list.find(s => s.id === urlId)) || (run && run.step && list.find(s => s.id === run.step)) || list[0] || null;
}
/** The steps moved past after going from one step to another: leaving a step for a LATER one marks it done; going back
    or staying changes nothing, so a jump never clears a mark. Pure. -> [step ids] */
export function movedPast(done = [], list = [], fromId = null, toId = null) {
  const out = (Array.isArray(done) ? done : []).filter(id => list.some(s => s.id === id));
  const i = list.findIndex(s => s.id === fromId), j = list.findIndex(s => s.id === toId);
  if (i >= 0 && j > i && !out.includes(fromId)) out.push(fromId);
  return out;
}
/** Minutes per step: leaving a step adds the time since it opened to what it already had, so coming back to it never
    reads 0. spent = {step id: ms}; stepAt = when the step being left opened (ISO). Pure. -> new spent */
export function spentAfter(spent = {}, fromId = null, stepAt = null, now = Date.now()) {
  const out = { ...(spent && typeof spent === 'object' ? spent : {}) }, t = Date.parse(stepAt || '');
  if (fromId && isFinite(t) && now > t) out[fromId] = Math.min(12 * 3600e3 - 1, (out[fromId] || 0) + (now - t));
  return out;
}
/** The clock to draw: the call's, else one this browser kept before the clock moved to the call, else not started. */
export function clockFrom(server, local, kind = 'team') {
  const ok = v => v && typeof v === 'object' && !Array.isArray(v);
  if (ok(server)) return { at: server.at || null, min: server.min || clockDefault(kind), held: server.held || null };
  if (ok(local)) return { at: local.at || null, min: local.min || clockDefault(kind), held: local.held || null };
  return { at: null, min: clockDefault(kind), held: null };
}

/* ---------- the clock (B4): planned minutes, kept on the call since 2026-12-18 (state.run.clock) ---------- */
export const CLOCK_MINUTES = Object.freeze([30, 45, 60, 90]);
/** The planned minutes a call starts with: 60 for the team meeting, 30 for a client call. */
export const clockDefault = kind => (kind === 'client' ? 30 : 60);
export const CLOCK_STALE_MS = 3 * 3600e3;
/** The clock at a moment. at: ISO start (null = not started), min: planned minutes, steps: how many steps the call
    has (a tick at each step's even share), now: ms. Pure.
    -> { running, min, elapsed (whole minutes), fill 0..1, over, ticks [0..1], label } */
export function clockState({ at = null, min, steps = 0, now = Date.now() } = {}) {
  const plan = CLOCK_MINUTES.includes(+min) ? +min : 60;
  const n = Math.max(0, Math.floor(+steps || 0));
  const ticks = n > 1 ? Array.from({ length: n - 1 }, (_, i) => (i + 1) / n) : [];
  const t0 = at ? Date.parse(at) : NaN;
  /* a clock started more than 3 hours ago is left over from an earlier call: not started */
  if (!isFinite(t0) || now - t0 > CLOCK_STALE_MS) return { running: false, min: plan, elapsed: 0, fill: 0, over: false, ticks, label: `${plan} min planned` };
  const ms = Math.max(0, now - t0);
  const elapsed = Math.floor(ms / 60e3);
  const over = ms > plan * 60e3;
  return { running: true, min: plan, elapsed, fill: Math.min(1, ms / (plan * 60e3)), over, ticks,
    label: over ? `${elapsed} of ${plan} min, ${elapsed - plan} over` : `${elapsed} of ${plan} min` };
}

/* ---------- the phone foot (B4) ---------- */
/** Where a step sits in the walk, for the sticky foot on a phone. Pure.
    -> { index, prev, next, label } label: "3 of 9 brands" on a brand step of a team meeting, else the step's name */
export function pager(list = [], id) {
  const i = Math.max(0, list.findIndex(s => s && s.id === id));
  const s = list[i] || null;
  const brands = list.filter(x => x && x.kind === 'brand');
  const label = !s ? '' : s.kind === 'brand' && brands.length > 1 ? `${brands.indexOf(s) + 1} of ${brands.length} brands` : s.label;
  return { index: i, prev: i > 0 ? list[i - 1] : null, next: i < list.length - 1 ? list[i + 1] : null, label };
}

/* ---------- Past meetings (B4) ---------- */
/** One list, newest first: finished calls (GET /api/calls/history) and recordings (GET /api/meetings). The history
    route answers the last 30 finished team and client calls; the page still keeps only finished ones (older workers). A
    recording any call made (its meeting_id, whatever the call's state now) or a live_ row a call screen wrote is the
    call, not a second row. Pure.
    -> [{ type: 'call'|'recording', id, title, date, kind, who, at, open, made, with, duration, status }] */
export function pastList(calls = [], meetings = []) {
  const all = (calls || []).filter(Boolean);
  const done = all.filter(c => c.status === 'finished' && ['monday', 'client'].includes(c.kind));
  const fromCalls = new Set(all.map(c => c.meeting_id).filter(Boolean).map(String));
  const rows = [
    ...done.map(c => ({ type: 'call', id: String(c.id), title: c.title || 'Call', date: c.date || '', kind: c.kind, act: c.act_id || '', who: c.finished_by || '', at: c.finished_at || '', open: true })),
    ...(meetings || []).filter(m => m && m.id && !fromCalls.has(String(m.id)) && !String(m.id).startsWith('live_')).map(m => ({ type: 'recording', id: String(m.id), title: m.title || 'Recording', date: m.date || '', kind: m.kind || '', at: m.at || '',
      status: m.status || '', duration: m.duration || null, with: Array.isArray(m.with) ? m.with : [], made: m.made || null, open: false })),
  ];
  return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.at).localeCompare(String(a.at)));
}
/** A finished call's typed lines, read only, for the team: per brand the This week lines, the plan, tasks and asks;
    the agency tasks. A client call: their news, what we need from the client and what we are sending them (team
    words). Team notes are left out. A brand with no name in names is "Another brand", never its id. Pure.
    -> [{ name, rows: [{ label, lines: [string] }] }] */
export function typedLines(state, kind, names = {}, day = d => d) {
  const s = state || {};
  const items = arr => live(arr).map(x => cleanLine(x.text) + (x.owner ? ` (${x.owner}${x.due ? ', ' + day(x.due) : ''})` : x.due ? ` (${day(x.due)})` : ''));
  const textLines = t => String(t == null ? '' : t).split(/\r?\n/).map(cleanLine).filter(Boolean);
  const rowsOf = list => list.map(([label, lines]) => ({ label, lines })).filter(r => r.lines.length);
  if (kind === 'client') {
    const rows = rowsOf([['Their news', textLines(s.news)], ['What we need from the client', items(s.asks)], ['What we are sending them', items(s.promised)]]);
    return rows.length ? [{ name: 'Typed on this call', rows }] : [];
  }
  const out = [];
  for (const [act, one] of Object.entries(s.brands || {})) {
    const rows = rowsOf([[BOXES.client.label, clientLines(one && one.client)], [BOXES.plan.label, textLines(one && one.plan)], [BOXES.jobs.label, items(one && one.jobs)], [BOXES.asks.label, items(one && one.asks)]]);
    if (rows.length) out.push({ name: names[act] || 'Another brand', rows });
  }
  const ag = rowsOf([[BOXES.agency.label, items(s.agency)]]);
  if (ag.length) out.push({ name: 'Agency', rows: ag });
  return out;
}
/** Pull tasks: the body POST /api/meetings/keep takes, from the suggestions and the ticks (indexes; five at most, as
    the worker keeps). The text goes back exactly as the worker suggested it (it matches kept tasks by text), with the
    detail and area. -> { id, items: [{ text, detail, owner, due, act, area }] } */
export function keepBody(id, items = [], ticked = new Set()) {
  return { id: String(id), items: (items || []).filter((x, i) => x && String(x.text || '').trim() && ticked.has(i)).slice(0, 5)
    .map(x => ({ text: String(x.text), detail: String(x.detail || ''), owner: String(x.owner || ''), due: /^\d{4}-\d{2}-\d{2}$/.test(x.due || '') ? x.due : '', act: String(x.act || ''), area: String(x.area || '') })) };
}
/** A recording's length. Fireflies keeps it in minutes (meetings.js reads m.duration as minutes). */
export const minutes = m => (+m > 0 ? Math.round(+m) + ' min' : '');
