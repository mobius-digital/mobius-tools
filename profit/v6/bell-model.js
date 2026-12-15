/* The bell's rows, pure: no DOM, no network, no imports. A port of v5 bell.js (profit/v5/bell.js), row for row, so
   the count here equals v5's `needs.length` on the same answers (tests/bell.mjs imports both and compares).

     fromMyWork(mw)          GET /api/mywork: late and due today -> Needs you, this week -> Watching, ticked -> Done today
     groupTasks(rows)        2+ late or due tasks fold into ONE row ("2 tasks late, 1 due today")
     fromRequests(rq, b)     a client login: GET /api/requests?act=<brand>
     noticeRows(n, o)        GET /api/notices: open alerts first and urgent; proposal and release wait for an answer;
                             held rows go to Watching; a client never sees an alert
     waitingFrom(answers)    what waits on the team across every brand (ad suggestions, client updates, War Room, creative,
                             client requests); a failed source is left out and named in `failed`
     waitingRows(w)          the waiting list as Needs you rows (agency: true)
     mergeBell(base, x)      v5 withNotices order: alerts, other notices, my own list, agency waiting
     bellFrom(answers, o)    the whole bell from the answers
     countOf(bell)           bell.needs.length: rows, not items. The ONE count (bell badge, panel, My day, Notifications)
     hrefFor(target, brands, built)   a v5 target as its v6 address (v6Home); never an address in v5

   Rows carry v5's shape ({ text, brand, by, when, who, btn }) plus `item` / `items` (the My work item behind a row,
   so My day can tick it) and `notice` (the notice itself, so a page can draw its answer buttons). btn.href is
   always resolved here (a v6 address or an outside link). */

const DAY = 864e5;
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const ago = (iso, now = Date.now()) => { const t = Date.parse(iso); if (!t) return ''; const d = Math.max(0, Math.round((now - t) / DAY)); return d === 0 ? 'today' : d === 1 ? '1 day' : d + ' days'; };
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const enc = encodeURIComponent;

export const V5 = '../v5/';
/* The move lines (account-health movelines.js): one grouped row each; `nudge` items never count. */
export const LINE_SOURCES = ['checkin', 'weekplan', 'dates', 'comments', 'newmeta', 'connect', 'creators'];

/* ---------- addresses ----------
   A target says where a row goes: { to: 'calls', act_id } and the like, { v5: '#/...' } (a page of v5) or
   { href } (an outside link). Cross-track pages are addresses only, never imports. */
const brandById = (brands, id) => (brands || []).find(x => x && x.id === id) || null;
const slugOf = b => (b && (b.slug || String(b.name || b.id || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))) || '';
const agency = (line, q) => '#/agency/all/' + line + '/index' + (q ? '?' + q : '');
/** The v6 page for a row. Every page a bell row opens is built in v6 now, so v5 is never a destination (audit 12-06:
    "Open Integrations" dropped the team into the old app, which froze the tab for 20 seconds). `built` is kept for
    callers; the v6 address is always the answer. */
export function linkFor(key, built, v6) { return v6; }
/* the old app's Agency settings pages -> the tabs of v6 Agency settings (pages/settings/agency7.js) */
const SETTINGS_TAB = { integrations: 'connections', team: 'team', clients: 'clients', ask: 'ai', sending: 'sending', messages: 'messages', 'how-we-run-ads': 'ads' };
const brandBySlugIn = (brands, slug) => (brands || []).find(x => x && (slugOf(x) === slug || x.id === slug)) || null;
/** A v5 address ('#/agency/all/a-settings/integrations', '#/brand/<slug>/meta/load-ads') -> its v6 home. Never v5. */
export function v6Home(hash, brands = []) {
  const m = /#\/(brand|agency)\/([^/?]+)\/([a-z-]+)(?:\/([a-z-]+))?/.exec(String(hash || ''));
  if (!m) return agency('my-day');
  const [, view, slug, line, tab = 'index'] = m;
  if (view === 'agency' || slug === 'all') {
    switch (line) {
      case 'a-settings': return agency('settings', 's=' + (SETTINGS_TAB[tab] || 'connections'));
      case 'a-production': return agency('production');
      case 'a-clients': return agency('clients');
      case 'a-requests': return agency('clients', 'tab=requests');
      case 'a-to-send': return agency('approvals', 'kind=messages');
      case 'a-meta': case 'a-creators': return agency('approvals');
      case 'a-status': case 'a-black-friday': case 'a-platforms': return agency('all-brands');
      case 'a-team': return agency('team');
      default: return agency('my-day');
    }
  }
  const b = brandBySlugIn(brands, slug);
  const s = enc(b ? slugOf(b) : slug);
  switch (line) {
    case 'production': return '#/brand/' + s + '/creative/production';
    case 'meta': return '#/brand/' + s + '/ads/meta';
    case 'google': return '#/brand/' + s + '/ads/google';
    case 'requests': return '#/brand/' + s + '/requests/index';
    case 'get-started': case 'brand-settings': return '#/brand/' + s + '/settings/index?s=connections';
    default: return '#/brand/' + s + '/home/index';
  }
}

/** Where a row's button goes, in v6. brands: session brands ({ id, slug, name }). built: router.js BUILT. */
export function hrefFor(t, brands = [], built = new Set()) {
  if (!t) return null;
  const b = t.act_id ? brandById(brands, t.act_id) : null;
  const slug = b ? slugOf(b) : '';
  switch (t.to) {
    case 'my-day': return agency('my-day');
    case 'notifications': return agency('notifications', t.row ? 'row=' + enc(t.row) : '');
    case 'calls': return slug ? '#/brand/' + enc(slug) + '/ads/meta' + (t.mode === 'data' ? '' : '?sg=side&sgmode=' + (t.mode === 'ai' ? 'ai' : 'rules'))
      : agency('approvals');
    case 'send': return agency('approvals', 'kind=messages');
    case 'war': return agency('all-brands');
    case 'review': case 'load': return slug ? '#/brand/' + enc(slug) + '/creative/production' : agency('production');
    case 'requests': return agency('clients', 'tab=requests');
    /* a client's own approvals and questions: the brand's Requests page in this app (pages/requests, 2026-12-07), opened
       on the item when the row names one. Never the old app. The team without a brand opens Clients' asks. */
    case 'client-requests': return slug ? '#/brand/' + enc(slug) + '/requests/index' + (t.item ? '?item=' + enc(t.item) : '') : t.client ? agency('notifications') : agency('clients', 'tab=requests');
    case 'card': return agency('production', t.card ? 'card=' + enc(t.card) : '');
    case 'onboard': { const s = t.slug || slug; return s ? '#/brand/' + enc(s) + '/settings/index?s=connections' : agency('clients'); }
    case 'alert': {
      /* the worker's alert button names a v5 page: 'meta/live-now' (a brand page) or 'a-status/index' (agency) */
      const page = String(t.page || 'a-status/index').replace(/^\/+|\/+$/g, '');
      return /^a-/.test(page) ? v6Home('#/agency/all/' + page, brands) : slug ? v6Home('#/brand/' + slug + '/' + page, brands) : agency('all-brands');
    }
    default: break;
  }
  if (t.v5) return v6Home(t.v5, brands);
  if (t.href) return t.href;
  return agency('my-day');
}

/* ---------- my own list (GET /api/mywork) ---------- */
/** A due date in words: "2026-12-04" -> "Fri, Dec 4"; a date already in words stays as it is. */
export function dueWord(d) {
  const s = String(d || '');
  if (!/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  return new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
/** Late and due tasks as ONE row with a count, opening My day. One task stays its own row. (v5 bell.js:32-42) */
export function groupTasks(rows) {
  const tasks = rows.filter(i => i.source === 'task' && (i.bucket === 'late' || i.bucket === 'today'));
  if (tasks.length < 2) return rows;
  const late = tasks.filter(i => i.bucket === 'late').length, due = tasks.length - late;
  const text = [late ? late + (late === 1 ? ' task late' : ' tasks late') : '', due ? (late ? due + ' due today' : due + (due === 1 ? ' task due today' : ' tasks due today')) : ''].filter(Boolean).join(', ');
  const one = { id: 'tasks', source: 'tasks', bucket: late ? 'late' : 'today', text, from: 'Tasks', brand: '', n: tasks.length, items: tasks };
  const at = rows.indexOf(tasks[0]);
  const rest = rows.filter(i => !tasks.includes(i));
  rest.splice(Math.min(at, rest.length), 0, one);
  return rest;
}
const targetOf = it => (it.source === 'onboard' && it.slug ? { to: 'onboard', slug: it.slug }
  : it.source === 'tasks' ? { to: 'my-day' }
  : it.v5 ? { v5: it.v5 }
  : it.link ? { href: it.link } : { to: 'my-day' });
const labelOf = it => (it.source === 'onboard' && it.slug ? 'Open' : it.source === 'tasks' ? 'Open My day' : it.v5 ? it.btn_label || 'Open'
  : it.link ? it.btn_label || (it.source === 'slack' ? 'Reply' : it.source === 'card' ? 'Open card' : 'Open') : 'Open My day');

/** (v5 bell.js:43-64) */
export function fromMyWork(mw, { brands = [], built } = {}) {
  const items = (mw && mw.items) || [];
  const row = it => ({
    text: it.text, brand: it.brand || '',
    by: it.source === 'onboard' ? 'New client setup' : it.source === 'slack' ? (it.from || 'Slack') : it.source === 'card' ? 'Card ' + String(it.num || '').trim() : it.source === 'call' ? 'Monday call' : (it.from || 'Task'),
    /* one wording for a date (audit 12-06: "late" on some rows, "due Thu, Nov 19" on others): late rows say since when */
    when: it.bucket === 'late' ? (it.due ? 'late, was due ' + dueWord(it.due) : 'late') : it.when || (it.due ? 'due ' + dueWord(it.due) : ''),
    who: it.source === 'slack' && it.from ? { name: it.from, photo: it.from_photo || null } : null,
    ...(it.n ? { n: it.n, kind: it.source } : {}),
    ...(LINE_SOURCES.includes(it.source) ? { kind: it.source, detail: it.detail || '' } : {}),
    btn: { label: labelOf(it), href: hrefFor(targetOf(it), brands, built), out: !it.v5 && !!it.link && /^https?:/.test(it.link) },
    ...(it.items ? { items: it.items } : { item: it }),
  });
  const open = items.filter(i => !i.done && !i.nudge);
  return {
    needs: groupTasks(open.filter(i => i.bucket === 'late' || i.bucket === 'today').sort((a, b) => (a.bucket === 'late' ? 0 : 1) - (b.bucket === 'late' ? 0 : 1))).map(row),
    watching: open.filter(i => i.bucket === 'week').map(row),
    /* a nudge ("Your plan for today is not in") is a reminder, not work: it never shows as done */
    done: items.filter(i => i.done && !i.nudge).slice(0, 12).map(i => ({ ...row(i), when: 'done', btn: null })),
  };
}

/** A client login's open approvals and questions on one brand. (v5 bell.js:65-73) */
export function fromRequests(rq, brand, { now = Date.now(), brands = [], built } = {}) {
  const items = (rq && rq.items) || [];
  const row = r => ({ text: r.title, brand: (brand && brand.name) || r.brand || '', by: cap(r.kind || 'request'), when: ago(r.created_at, now), who: null,
    btn: { label: 'Open', href: hrefFor({ to: 'client-requests', act_id: brand && brand.id, item: r.id, client: true }, [...(brands || []), ...(brand ? [brand] : [])], built) }, request: r });
  return {
    needs: items.filter(r => (r.kind === 'approval' || r.kind === 'ask') && r.status === 'open').map(row),
    watching: items.filter(r => r.kind === 'request' && r.status === 'open').map(row),
    done: items.filter(r => r.status === 'done' && now - Date.parse(r.updated_at || r.created_at) < DAY).map(r => ({ ...row(r), btn: null })),
  };
}

/* ---------- notices (GET /api/notices) ---------- */
function alertList(n) {
  if (Array.isArray(n.alerts)) return n.alerts.filter(r => r && r.title && r.state !== 'done');
  return (n.bell || []).filter(r => r && r.title && r.kind === 'alert' && r.state === 'open');
}
/** (v5 bell.js:116-146, the real-mode branch) */
export function noticeRows(n, { brands = [], brand = null, client = false, now = Date.now(), built } = {}) {
  const out = { needs: [], watching: [], done: [] };
  if (!n || !Array.isArray(n.bell)) return out;
  const name = id => ((brands || []).find(b => b.id === id) || (brand && brand.id === id ? brand : {})).name || '';
  if (!client) {
    for (const r of alertList(n)) {
      out.needs.push({ text: r.title, brand: name(r.brand_id), by: 'Alert', tone: 'bad', urgent: true, when: ((a0) => (!a0 || a0 === 'today' ? 'today' : 'since ' + a0 + ' ago'))(ago(r.created_at, now)), who: null, detail: r.body || '', notice: r,
        btn: { label: (r.button && r.button.label) || 'Open', href: hrefFor({ to: 'alert', act_id: r.brand_id || (r.button && r.button.brand_id), page: r.button && r.button.page }, brands, built), primary: true } });
    }
  }
  for (const r of n.bell) {
    if (!r || !r.title) continue;
    if (r.kind === 'alert' && (client || r.state === 'open')) continue;
    if (client && brand && r.brand_id && r.brand_id !== brand.id) continue;
    const waits = r.kind === 'proposal' || r.kind === 'release';
    const held = !!r.held_until && Date.parse(r.held_until) > now;
    const row = { text: r.title, brand: name(r.brand_id), by: client ? 'From your team' : r.kind === 'alert' ? 'Alert' : 'Automation', when: r.when || ago(r.created_at, now), who: null, detail: r.body || '', notice: r };
    if (r.state === 'done') { if (now - Date.parse(r.done_at || r.created_at) < DAY) out.done.push({ ...row, when: r.kind === 'alert' ? (r.answer === 'hidden' ? 'hidden for today' : 'fixed') : 'done', btn: null }); }
    else if (r.state === 'open') {
      const top = !held && (waits || r.home || client);
      const toCard = !client && r.button && r.button.kind === 'card';
      (top ? out.needs : out.watching).push({ ...row, when: held ? 'waits for your morning read' : row.when,
        btn: toCard ? { label: 'Open card', href: hrefFor({ to: 'card', card: r.button.card }, brands, built) } : { label: waits ? 'Answer' : 'Open', href: hrefFor({ to: 'notifications', row: r.id }, brands, built), primary: waits } });
    }
  }
  return out;
}
/** v5 withNotices: alerts first, then the other notices, then the base list (my own, then agency waiting). */
export function mergeBell(base, x) {
  const alerts = x.needs.filter(r => r.urgent), rest = x.needs.filter(r => !r.urgent);
  return { ...base, needs: [...alerts, ...rest, ...base.needs], watching: [...base.watching, ...x.watching], done: [...base.done, ...x.done] };
}

/* ---------- what waits on the team across every brand ---------- */
const nameOf = (brands, id, fallback) => { const b = brandById(brands, id); return (b && b.name) || fallback || ''; };
/* The ad suggestion row: the count and grouping are v5's (one row per brand, rows not decided, not launch, not Google or
   TikTok); the words follow the copy rule ("Suggestions", never the engine's word) and the person's Suggestions mode
   for that brand (modes.js): Data only reads "See the numbers", My rules and Rules + AI read "Decide N suggestions". */
export function suggestionWords(n, min, mode) {
  const data = mode !== 'rules' && mode !== 'ai';
  return {
    text: many(n, 'ad suggestion') + (data ? ' waiting on the team' : ' waiting on Yes or No'),
    by: min ? 'Suggestions, ' + many(min, 'test minimum') + ' due off' : 'Suggestions',
    label: data ? 'See the numbers' : 'Decide ' + many(n, 'suggestion'),
  };
}
/** The answers folded into items. (v5 bell.js:237-302) modeOf(brandId) -> 'data' | 'rules' | 'ai' (default Data only). */
export function waitingFrom({ calls, standing, briefs, reports, board, requests } = {}, brands = [], { built, now = Date.now(), modeOf = () => 'data' } = {}) {
  const items = [], failed = [];
  const link = t => hrefFor(t, brands, built);
  if (calls && Array.isArray(calls.rows)) {
    const by = new Map();
    for (const r of calls.rows) {
      if (!r || r.decided || r.kind === 'launch' || /google|tiktok/i.test(r.platform || '') || !r.act_id) continue;
      const o = by.get(r.act_id) || { n: 0, min: 0, brand: r.brand || '' }; o.n++; if (r.kind === 'minoff') o.min++; by.set(r.act_id, o);
    }
    for (const [id, o] of [...by.entries()].sort((a, b) => b[1].n - a[1].n)) {
      const mode = modeOf(id), w = suggestionWords(o.n, o.min, mode);
      items.push({ id: 'calls|' + id, kind: 'calls', n: o.n, min: o.min, act_id: id, mode, brand: nameOf(brands, id, o.brand), text: w.text,
        by: w.by, btn: { label: w.label, href: link({ to: 'calls', act_id: id, mode }), primary: mode !== 'data' } });
    }
  } else failed.push('ad suggestions');
  const bOk = briefs && Array.isArray(briefs.rows), rOk = reports && Array.isArray(reports.rows);
  if (bOk || rOk) {
    const wait = r => r && (r.status === 'draft' || r.status === 'error');
    const b = bOk ? briefs.rows.filter(wait) : [], r = rOk ? reports.rows.filter(wait) : [];
    const n = b.length + r.length;
    if (n) {
      const names = [...new Set([...b, ...r].map(x => nameOf(brands, x.act_id, x.account_name)).filter(Boolean))];
      items.push({ id: 'send', kind: 'send', n, act_id: null, brand: names.length === 1 ? names[0] : names.length ? many(names.length, 'brand') : '',
        text: many(n, 'client update') + ' waiting to send', by: [b.length && many(b.length, 'daily brief'), r.length && many(r.length, 'report')].filter(Boolean).join(', '),
        btn: { label: 'Review and send', href: link({ to: 'send' }), primary: true } });
    }
    if (!bOk) failed.push('daily briefs');
    if (!rOk) failed.push('reports');
  } else failed.push('client updates');
  if (standing) {
    const rec = standing.standing || null;
    if (rec && Array.isArray(rec.brands)) {
      const ap = rec.approved || {};
      const need = rec.brands.filter(x => x && x.suggest && x.suggest.to && x.meta && x.meta.camp && !ap[x.act_id]);
      if (need.length) items.push({ id: 'war', kind: 'war', n: need.length, act_id: null,
        brand: need.length === 1 ? nameOf(brands, need[0].act_id, need[0].name) : many(need.length, 'brand'),
        text: 'War Room check-in: ' + many(need.length, 'brand') + ' waiting on Approve', by: rec.label || 'Check-in',
        btn: { label: 'Open the War Room', href: link({ to: 'war' }), primary: true } });
    }
  } else failed.push('War Room');
  if (board && Array.isArray(board.cards)) {
    const rev = new Map(), ready = new Map();
    for (const c of board.cards) {
      const m = !c || !c.act_id ? null : c.board === 'review' && !c.needs_client ? rev : c.board === 'ready' ? ready : null;
      if (!m) continue;
      const o = m.get(c.act_id) || { n: 0, brand: c.brand || '' }; o.n++; m.set(c.act_id, o);
    }
    for (const [id, o] of rev) items.push({ id: 'review|' + id, kind: 'review', n: o.n, act_id: id, brand: nameOf(brands, id, o.brand),
      text: many(o.n, 'creative card') + ' waiting on review', by: 'Production', btn: { label: 'Review', href: link({ to: 'review', act_id: id }) } });
    for (const [id, o] of ready) items.push({ id: 'load|' + id, kind: 'load', n: o.n, act_id: id, brand: nameOf(brands, id, o.brand),
      text: many(o.n, 'approved card') + ' ready to load into Meta', by: 'Load ads', btn: { label: 'Load ads', href: link({ to: 'load', act_id: id }) } });
  } else failed.push('creative');
  if (requests && Array.isArray(requests.items)) {
    const team = requests.items.filter(r => r && ((r.kind === 'request' && r.status === 'open') || (r.kind === 'approval' && r.status === 'changes')));
    if (team.length) {
      const names = [...new Set(team.map(r => nameOf(brands, r.act_id, r.brand)).filter(Boolean))];
      items.push({ id: 'requests', kind: 'requests', n: team.length, act_id: null, brand: names.length === 1 ? names[0] : names.length ? many(names.length, 'brand') : '',
        text: many(team.length, 'client request') + ' waiting on the team', by: 'Requests', btn: { label: 'Open requests', href: link({ to: 'requests' }) } });
    }
  } else failed.push('client requests');
  return { at: now, items, failed };
}
/** (v5 bell.js:336-338) */
export function waitingRows(w) {
  return ((w && w.items) || []).map(it => ({ text: it.text, brand: it.brand || '', by: it.by || '', when: 'today', who: null, agency: true, kind: it.kind, n: it.n, btn: it.btn }));
}

/* Production team alerts (2026-12-07, prod-api.md): GET /api/production/alerts -> { alerts: [{ id, kind, card_id, num,
   title, act_id, brand, by, text, at, read }] }. Each unread one is a Needs you row that opens the card. kind: assigned,
   changes, due, client, mention. */
const ALERT_URGENT = new Set(['changes', 'due']);
export function prodAlertRows(a, { brands = [], now = Date.now() } = {}) {
  const list = ((a && a.alerts) || []).filter(x => x && !x.read && x.card_id);
  return list.map(x => {
    const b = brandById(brands, x.act_id);
    const href = (b ? '#/brand/' + enc(slugOf(b)) + '/creative/production' : agency('production')) + '?card=' + enc(x.card_id);
    const card = '#' + (x.num || '') + (x.title ? ' ' + x.title : '');
    const text = x.kind === 'due' ? [{ b: card }, ' ' + (x.text || 'is due')] : [x.by ? x.by.split(/\s+/)[0] + ' ' : '', x.text || 'updated', ' on ', { b: card }];
    return { text, brand: x.brand || (b && b.name) || '', by: '', when: ago(x.at, now) || 'today', who: null, urgent: ALERT_URGENT.has(x.kind), prod: x, btn: { label: 'Open card', href, primary: true } };
  });
}

export const AS_CLIENT_NOTE = 'This is the client\'s own list. It shows when the client is signed in.';

/** The whole bell from the answers (v5 loadBell without the reads).
    answers: { mywork, myworkError, notices, requests: { [brandId]: answer }, waiting, prodAlerts, nudge (prefs.nudge: Hide for today) }
    o: { role, asClient, brand, brands, built, now } */
export function bellFrom(a = {}, { role = 'team', asClient = false, brand = null, brands = [], built, now = Date.now() } = {}) {
  const client = role === 'client';
  if (asClient) return { needs: [], watching: [], done: [], failed: [], error: AS_CLIENT_NOTE };
  const x = noticeRows(a.notices, { brands, brand, client, now, built });
  if (client) {
    const list = (brands || []).length ? brands : brand ? [brand] : [];
    const merged = { needs: [], watching: [], done: [] };
    for (const b of list) { const p = fromRequests((a.requests || {})[b.id], b, { now, brands, built }); for (const k of Object.keys(merged)) merged[k].push(...p[k]); }
    return applySnooze({ ...mergeBell(merged, x), failed: [] }, a.nudge, now);
  }
  const mine = a.mywork ? fromMyWork(a.mywork, { brands, built }) : { needs: [], watching: [], done: [] };
  const out = mergeBell({ ...mine, needs: [...prodAlertRows(a.prodAlerts, { brands, now }), ...mine.needs, ...waitingRows(a.waiting)] }, x);
  const failed = (a.waiting && a.waiting.failed) || [];
  /* who and which day the worker says it is (the roster name and its own date), for My day's "+ Task" (v5 :263) */
  const mw = a.mywork || {};
  return applySnooze({ ...out, failed, person: mw.person || null, today: mw.today || null, ...(a.myworkError ? { error: 'Your own list could not be read just now: ' + a.myworkError } : {}) }, a.nudge, now);
}

/** The ONE count: rows in Needs you, not items. */
export const countOf = bell => ((bell && bell.needs) || []).length;

/** The answer buttons on a notice (v5 automations/_auto.js noticeActions): each { label, body, said, primary } is a
    notices.done write ({ id, ...answer }); an alert's Open is a link ({ label, href }). An answered notice has none. */
export function noticeAnswers(n, brands = [], built) {
  if (!n || n.state !== 'open') return [];
  const post = (label, answer, said, primary = false) => ({ label, body: { id: n.id, ...answer }, said, primary });
  if (n.kind === 'alert') return [
    { label: (n.button && n.button.label) || 'Open', href: hrefFor({ to: 'alert', act_id: n.brand_id || (n.button && n.button.brand_id), page: n.button && n.button.page }, brands, built), primary: true },
    post('Hide for today', { done: true }, 'Hidden for today. It comes back tomorrow if it is still true.')];
  if (n.kind === 'proposal') return [post('I did it', { answer: 'did_it' }, 'Noted. Nothing was changed for you.', true), post('No', { answer: 'no' }, 'Noted.')];
  if (n.kind === 'release') return [post('Send to the client', { answer: 'send' }, 'Sent to the client.', true), post('Do not send', { answer: 'no' }, 'Dropped. The client was not told.')];
  return [post('Done', { done: true }, 'Done.')];
}
/** What the answer buttons mean, in one line (v5 notifications/needs-you.js noticeFoot). */
export function noticeFoot(n) {
  if (!n) return '';
  if (n.kind === 'alert') return n.state === 'open' ? 'It clears itself when it is fixed. Hide for today puts it away until tomorrow, and it comes back if it is still true.' : n.answer === 'hidden' ? 'Hidden for today. It comes back tomorrow if it is still true.' : 'This one cleared itself.';
  if (n.state !== 'open') return 'This one is answered.';
  if (n.kind === 'proposal') return 'This is a suggestion. Nothing changes by itself. Make the change in Ads and tap I did it, or tap No.';
  if (n.kind === 'release') return 'Until you tap Send to the client, the client sees nothing.';
  return 'Tap Done when you have seen it.';
}

/** Every bell row has a way off (Cole, Dec 7: "how do you even get rid of a notification or mark it off?").
    quickOf(r, { canTick }) -> { label, icon, tip, name, body, said, local? }, never null for a Needs you row:
      an open alert                      Hide for today (notices.done, the worker hides it until tomorrow)
      a card notice (button kind card)   Mark read (notices.done)
      any other tell or ask              Done (notices.done)
      a production alert (sample world)  Mark read (local 'alertseen': for real these arrive as card notices)
      a task, a setup line, a Slack ask
      or a card on My work               Done, the write My day sends (actions.done, mywork.done), when this login may write
      everything else (a proposal or a release that needs a real answer, "2 tasks late", the agency waiting rows, a
      view only login's task)            Hide for today: a per-person snooze in the worker's prefs (me.prefs nudge,
                                         key bell:<row>, until the next midnight), read back by bellFrom, so the bell,
                                         its count, My day and Notifications agree on every device */
const SNOOZE_TIP = 'Hides it for you until tomorrow. It comes back then if it still needs you.';
const plainText = t => [].concat(t || '').map(p => (p && typeof p === 'object' ? p.b : p)).join('');
/** The per-person snooze key of a row (prefs nudge key, at most 200 characters). */
export function snoozeKey(r) {
  if (!r) return '';
  const k = r.notice && r.notice.id ? 'n:' + r.notice.id
    : r.items ? 'tasks'
    : r.item ? 'i:' + (r.item.id || r.item.ref || '')
    : r.prod ? 'p:' + (r.prod.id || r.prod.card_id || '')
    : r.agency ? 'w:' + (r.kind || '') + ':' + (r.brand || '')
    : 't:' + plainText(r.text).slice(0, 80);
  return ('bell:' + k).slice(0, 200);
}
/** The next midnight (this device's day), when a Hide for today ends. */
export const endOfDay = (now = Date.now()) => { const d = new Date(now); d.setHours(24, 0, 0, 0); return d.getTime(); };
export function snoozeOf(r, now = Date.now()) {
  return { label: 'Hide for today', icon: 'eye-off', tip: SNOOZE_TIP, name: 'me.prefs', body: { nudge: { [snoozeKey(r)]: { state: 'snoozed', until: endOfDay(now) } } }, said: 'Hidden for today.', snooze: true };
}
export function quickOf(r, { canTick = false, now = Date.now() } = {}) {
  if (!r) return null;
  if (r.notice) {
    const n = r.notice;
    if (!n || n.state !== 'open') return null;
    if (n.kind === 'alert') return { label: 'Hide for today', icon: 'eye-off', tip: 'Puts it away until tomorrow. It comes back if it is still true.', name: 'notices.done', body: { id: n.id, done: true }, said: 'Hidden for today.' };
    if (n.kind === 'proposal' || n.kind === 'release') return snoozeOf(r, now);
    if (n.button && n.button.kind === 'card') return { label: 'Mark read', icon: 'check', tip: 'Mark it read. It moves to Done today.', name: 'notices.done', body: { id: n.id, done: true }, said: 'Marked read.' };
    return { label: 'Done', icon: 'check', tip: 'Mark it done. It moves to Done today.', name: 'notices.done', body: { id: n.id, done: true }, said: 'Done.' };
  }
  if (r.prod && r.prod.card_id) return { label: 'Mark read', icon: 'check', tip: 'Mark it read. Opening the card does the same.', name: 'prod.alertseen', local: 'alertseen', body: { card_id: r.prod.card_id }, said: 'Marked read.' };
  const it = r.item;
  if (canTick && it && !r.items) {
    if (it.source === 'task' && it.ref) return { label: 'Done', icon: 'check', tip: 'Mark the task done. It moves to Done today.', name: 'actions.done', body: { id: it.ref, done: true }, said: 'Done.' };
    if (it.source === 'onboard' && it.id) return { label: 'Done', icon: 'check', tip: 'Mark it done. It moves to Done today.', name: 'mywork.done', body: { key: it.id, done: true }, said: 'Done.' };
    if (/^(slack|card):/.test(String(it.id || ''))) return { label: it.source === 'card' ? 'Mark read' : 'Done', icon: 'check', tip: it.source === 'slack' ? 'Tick the ask off here. Answer it in Slack too if it needs a reply.' : 'Mark it read. It moves to Done today.', name: 'mywork.done', body: { key: it.id, done: true }, said: 'Done.' };
  }
  return snoozeOf(r, now);
}
/** Every quick answer in a list of rows (the bell's Clear all): [{ row, q }]. */
export const clearable = (rows, o) => (rows || []).map(row => ({ row, q: quickOf(row, o) })).filter(x => x.q);
/** The rows this person hid for today leave Needs you (into Watching, "hidden for today"). nudge: prefs.nudge. */
export function applySnooze(bell, nudge, now = Date.now()) {
  if (!bell || !nudge || typeof nudge !== 'object') return bell;
  const hid = r => { const v = nudge[snoozeKey(r)]; return !!(v && v.state === 'snoozed' && +v.until > now); };
  const out = (bell.needs || []).filter(hid);
  if (!out.length) return bell;
  return { ...bell, needs: bell.needs.filter(r => !hid(r)), watching: [...out.map(r => ({ ...r, when: 'hidden for today' })), ...(bell.watching || [])] };
}
