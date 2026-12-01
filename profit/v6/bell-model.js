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
     hrefFor(target, brands, built)   a v5 target as a v6 address, or a ../v5/ address where v6 has no page yet

   Rows carry v5's shape ({ text, brand, by, when, who, btn }) plus `item` / `items` (the My work item behind a row,
   so My day can tick it) and `notice` (the notice itself, so a page can draw its answer buttons). btn.href is
   always resolved here (v6 address, ../v5/ address or an outside link). */

const DAY = 864e5;
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const ago = (iso, now = Date.now()) => { const t = Date.parse(iso); if (!t) return ''; const d = Math.max(0, Math.round((now - t) / DAY)); return d === 0 ? 'today' : d === 1 ? '1 day' : d + ' days'; };
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const enc = encodeURIComponent;
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-01' -> 'Dec 1' (the app's one date form); anything else as it came. */
export const dueDay = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? MON3[+m[2] - 1] + ' ' + +m[3] : String(d || ''); };

export const V5 = '../v5/';
/* The move lines (account-health movelines.js): one grouped row each; `nudge` items never count. */
export const LINE_SOURCES = ['checkin', 'weekplan', 'dates', 'comments', 'newmeta', 'connect', 'creators'];

/* ---------- addresses ----------
   A target says where a row goes: { to: 'calls', act_id } and the like, { v5: '#/...' } (a page of v5) or
   { href } (an outside link). Cross-track pages are addresses only, never imports. */
const brandById = (brands, id) => (brands || []).find(x => x && x.id === id) || null;
const slugOf = b => (b && (b.slug || String(b.name || b.id || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))) || '';
const agency = (line, q) => '#/agency/all/' + line + '/index' + (q ? '?' + q : '');
/** The v6 page when its module is built (router.js BUILT), else the v5 address. */
export function linkFor(key, built, v6, v5) { return built && built.has(key) ? v6 : V5 + v5; }

/** Where a row's button goes, in v6. brands: session brands ({ id, slug, name }). built: router.js BUILT. */
export function hrefFor(t, brands = [], built = new Set()) {
  if (!t) return null;
  const b = t.act_id ? brandById(brands, t.act_id) : null;
  const slug = b ? slugOf(b) : '';
  switch (t.to) {
    case 'my-day': return agency('my-day');
    case 'notifications': return agency('notifications', t.row ? 'row=' + enc(t.row) : '');
    case 'calls': return slug ? '#/brand/' + enc(slug) + '/ads/meta' + (t.mode === 'data' ? '' : '?sg=side&sgmode=' + (t.mode === 'ai' ? 'ai' : 'rules'))
      : linkFor('approvals/index', built, agency('approvals'), '#/agency/all/a-meta/suggestions');
    case 'send': return linkFor('approvals/index', built, agency('approvals', 'kind=messages'), '#/agency/all/a-to-send/index');
    case 'war': return V5 + '#/agency/all/a-black-friday/war-room';
    case 'review': return V5 + (slug ? '#/brand/' + enc(slug) + '/production/board' : '#/agency/all/a-production/pipeline');
    case 'load': return V5 + (slug ? '#/brand/' + enc(slug) + '/meta/load-ads' : '#/agency/all/a-meta/load-ads');
    case 'requests': return linkFor('clients/index', built, agency('clients', 'tab=requests'), '#/agency/all/a-requests/index');
    case 'client-requests': return V5 + '#/brand/' + enc(slug || 'all') + '/requests/index';
    case 'card': return V5 + '#/agency/all/a-production/pipeline';
    case 'onboard': return V5 + '#/brand/' + enc(t.slug || slug || 'all') + '/get-started/index';
    case 'alert': {
      /* v5 alertHref: button.page is a v5 page, 'meta/live-now' (a brand page) or 'a-status/index' (agency) */
      const page = String(t.page || 'a-status/index').replace(/^\/+|\/+$/g, '');
      const [line, tab] = page.split('/');
      if (/^a-/.test(line)) return V5 + '#/agency/all/' + enc(line) + '/' + enc(tab || 'index');
      return slug ? V5 + '#/brand/' + enc(slug) + '/' + enc(line) + '/' + enc(tab || 'index') : V5 + '#/agency/all/a-status/index';
    }
    default: break;
  }
  if (t.v5) return V5 + String(t.v5).replace(/^\.?\/?(?=#)/, '');
  if (t.href) return t.href;
  return agency('my-day');
}

/* ---------- my own list (GET /api/mywork) ---------- */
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
    when: it.bucket === 'late' ? 'late' : it.when || (it.due ? 'due ' + dueDay(it.due) : ''),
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
    done: items.filter(i => i.done).slice(0, 12).map(i => ({ ...row(i), when: 'done', btn: null })),
  };
}

/** A client login's open approvals and questions on one brand. (v5 bell.js:65-73) */
export function fromRequests(rq, brand, { now = Date.now(), brands = [], built } = {}) {
  const items = (rq && rq.items) || [];
  const row = r => ({ text: r.title, brand: (brand && brand.name) || r.brand || '', by: cap(r.kind || 'request'), when: ago(r.created_at, now), who: null,
    btn: { label: 'Open', href: hrefFor({ to: 'client-requests', act_id: brand && brand.id }, brands, built) }, request: r });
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
      out.needs.push({ text: r.title, brand: name(r.brand_id), by: 'Alert', tone: 'bad', urgent: true, when: 'since ' + ago(r.created_at, now), who: null, detail: r.body || '', notice: r,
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
        btn: toCard ? { label: 'Open card', href: hrefFor({ to: 'card' }, brands, built) } : { label: waits ? 'Answer' : 'Open', href: hrefFor({ to: 'notifications', row: r.id }, brands, built), primary: waits } });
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
        text: 'Sale day check-in: ' + many(need.length, 'brand') + ' waiting on Approve', by: rec.label || 'Check-in',
        btn: { label: 'Open Sale day', href: link({ to: 'war' }), primary: true } });
    }
  } else failed.push('Sale day');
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

export const AS_CLIENT_NOTE = 'This is the client\'s own list. It shows when the client is signed in.';

/** The whole bell from the answers (v5 loadBell without the reads).
    answers: { mywork, myworkError, notices, requests: { [brandId]: answer }, waiting }
    o: { role, asClient, brand, brands, built, now } */
export function bellFrom(a = {}, { role = 'team', asClient = false, brand = null, brands = [], built, now = Date.now() } = {}) {
  const client = role === 'client';
  if (asClient) return { needs: [], watching: [], done: [], failed: [], error: AS_CLIENT_NOTE };
  const x = noticeRows(a.notices, { brands, brand, client, now, built });
  if (client) {
    const list = (brands || []).length ? brands : brand ? [brand] : [];
    const merged = { needs: [], watching: [], done: [] };
    for (const b of list) { const p = fromRequests((a.requests || {})[b.id], b, { now, brands, built }); for (const k of Object.keys(merged)) merged[k].push(...p[k]); }
    return { ...mergeBell(merged, x), failed: [] };
  }
  const mine = a.mywork ? fromMyWork(a.mywork, { brands, built }) : { needs: [], watching: [], done: [] };
  const out = mergeBell({ ...mine, needs: [...mine.needs, ...waitingRows(a.waiting)] }, x);
  const failed = (a.waiting && a.waiting.failed) || [];
  /* who and which day the worker says it is (the roster name and its own date), for My day's "+ Task" (v5 :263) */
  const mw = a.mywork || {};
  return { ...out, failed, person: mw.person || null, today: mw.today || null, ...(a.myworkError ? { error: 'Your own list could not be read just now: ' + a.myworkError } : {}) };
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
