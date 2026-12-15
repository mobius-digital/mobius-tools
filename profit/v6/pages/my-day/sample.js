/* My day, the bell and Notifications in the sample world. Every name is invented; nothing is real.
   Three people, picked by session().me.email (or &me=<email> in the address in sample mode):
     sam@example.com     Sam Rivera, owner: three tasks (two late), a Slack ask, an alert and notices
     avery@example.com   Avery Chen, buyer on two brands: one task, a card to review, a suggestion to answer
     riley@example.com   Riley Park, editor: tasks and cards, no notices
   Each person has an answer for GET /api/mywork, GET /api/notices and GET /api/mywork/plans. Shared: what waits on
   the team (briefs, reports, production, requests; the buyer list and the War Room from pages/_sample). A client
   login reads requests for its own brand only and its own notices.
   GET /api/actions?act=all&status=open (sampleActions) is the whole team's open task list: the same tasks as each
   person's /api/mywork task rows (one store, W.actions), plus Jordan's, undated ones and one with no owner.
   GET /api/mywork/plans?date= (samplePlans(email, date)) answers today's board or the next workday's.
   sampleApply(name, body) is the sample world's side of a write: it ticks rows in this tab, so the count moves.
   Times are made from now, so "late", "today" and "done in the last day" stay true whenever the page opens. */

const NL = 'brand_northlake_golf', SS = 'brand_summit_sticks', HP = 'brand_harbor_and_pine', TA = 'brand_tallgrass_apparel', CK = 'brand_copper_kettle_pets';
const NAME = { [NL]: 'Northlake Golf', [SS]: 'Summit Sticks', [HP]: 'Harbor & Pine', [TA]: 'Tallgrass Apparel', [CK]: 'Copper Kettle Pets' };
const H = 36e5;
const iso = ms => new Date(ms).toISOString();
const ymd = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const copy = v => JSON.parse(JSON.stringify(v));

export const PEOPLE = Object.freeze([
  { email: 'sam@example.com', name: 'Sam Rivera', role: 'owner', job: 'Owner' },
  { email: 'avery@example.com', name: 'Avery Chen', role: 'team', job: 'Media buyer' },
  { email: 'riley@example.com', name: 'Riley Park', role: 'team', job: 'Editor' },
]);

/* ---------- the tab's state, built once from now ---------- */
let W = null;
function world(now = Date.now()) {
  if (W) return W;
  const today = ymd(now), day = n => ymd(now + n * 24 * H);
  const task = (ref, text, act, due, extra = {}) => ({ id: 'task:' + ref, ref, source: 'task', bucket: due < today ? 'late' : due <= today ? 'today' : 'week',
    text, detail: '', brand: NAME[act] || '', act_id: act || '', due, from: extra.from || '', when: '', link: 'https://example.com/tasks/' + ref, done: false, ...extra });
  const card = (id, num, text, act, due, col) => ({ id: 'card:' + id + ':' + due, ref: id, source: 'card', bucket: due < today ? 'late' : due <= day(1) ? 'today' : 'week',
    text, num: ' ' + num, column: col, brand: NAME[act], act_id: act, due, detail: 'Statics, ' + col[0].toUpperCase() + col.slice(1) + ' column.', link: 'https://example.com/cards/' + id, done: false });
  W = {
    today,
    mywork: {
      'sam@example.com': [
        task('tk_s1', 'Send the November recap to Harbor & Pine', HP, day(-2)),
        task('tk_s2', 'Check the gift guide copy', NL, day(-1)),
        task('tk_s3', 'Approve the Summit Sticks budget plan', SS, today),
        { id: 'slack:C01:1700000001', source: 'slack', bucket: 'today', text: 'Can you look at the Black Friday recap before it goes out?', detail: 'Avery asked in the Northlake Golf channel.',
          from: 'Avery', where: 'Northlake Golf internal', when: 'today', brand: 'Northlake Golf', act_id: NL, due: '', link: 'https://example.com/slack/thread-1', done: false },
        card('cd_s1', 412, 'Holiday stills for the gift guide', NL, day(3), 'review'),
        task('tk_s4', 'Plan the January test budget', NL, day(4)),
        { id: 'checkin:' + today, source: 'checkin', bucket: 'today', nudge: true, top: true, text: 'Your plan for today is not in', detail: 'The team check-in is up.', done: false },
        { id: 'slack:C01:1700000000', source: 'slack', bucket: 'today', text: 'Send the Copper Kettle Pets login', from: 'Jordan', brand: 'Copper Kettle Pets', act_id: CK, link: 'https://example.com/slack/thread-0', done: true },
      ],
      'avery@example.com': [
        task('tk_a1', 'Recut the putter video for Summit Sticks', SS, today),
        card('cd_a1', 418, 'Three new statics for the sale', NL, day(1), 'review'),
        { id: 'plan:call1:' + NL + ':batches:0', source: 'call', bucket: 'week', text: 'Test two new hooks on the gift guide video', brand: 'Northlake Golf', act_id: NL, due: '', from: 'Meta plan',
          detail: 'Approved on the Monday call.', link: 'https://example.com/calls/monday', done: false },
      ],
      'riley@example.com': [
        task('tk_r1', 'Export the 4:5 cuts for Tallgrass Apparel', TA, day(-1)),
        task('tk_r2', 'Caption the creator clips', NL, today),
        card('cd_r1', 405, 'Gift guide video, round 2', NL, day(-2), 'editing'),
        card('cd_r2', 421, 'Holiday carousel', SS, day(5), 'editing'),
      ],
    },
    notices: {
      'sam@example.com': [
        { id: 'nt_s_alert', kind: 'alert', type: 'spend_high', title: 'Northlake Golf is spending far above normal', body: 'Spent $900 against a normal $400. Check for a budget typo or a doubled ad set.',
          brand_id: NL, state: 'open', home: true, held_until: null, button: { kind: 'open', page: 'meta/live-now', brand_id: NL, label: 'Open' }, created_at: iso(now - 2 * H) },
        { id: 'nt_s_prop', kind: 'proposal', title: 'Suggested: pause the card "Putter still, round 2"', body: 'It has sat in Live for 3 days with no sales. Nothing was changed.', brand_id: NL,
          state: 'open', home: true, held_until: null, created_at: iso(now - 3 * H) },
        { id: 'nt_s_rel', kind: 'release', title: 'A message for the client waits for your yes', body: 'To the client at Harbor & Pine:\nYour weekly report is ready to read.', brand_id: HP,
          state: 'open', home: true, held_until: iso(now + 5 * H), created_at: iso(now - 4 * H) },
        { id: 'nt_s_tell', kind: 'tell', title: 'The daily plan was missing at 10am', body: 'Two people had not posted a plan.', brand_id: null, state: 'open', home: false, held_until: null, created_at: iso(now - 5 * H) },
        { id: 'nt_s_done', kind: 'tell', title: 'The Tallgrass Apparel weekly report was sent', brand_id: TA, state: 'done', done_at: iso(now - 2 * H), created_at: iso(now - 6 * H) },
      ],
      'avery@example.com': [
        { id: 'nt_a_prop', kind: 'proposal', title: 'Suggested: lower the Summit Sticks Black Friday budget to $250', body: 'The last 3 days ran under goal. Nothing was changed.', brand_id: SS,
          state: 'open', home: true, held_until: null, created_at: iso(now - 1 * H) },
        { id: 'nt_a_done', kind: 'tell', title: 'The Northlake Golf daily went out', brand_id: NL, state: 'done', done_at: iso(now - 3 * H), created_at: iso(now - 5 * H) },
      ],
      'riley@example.com': [],
      client: [
        { id: 'nt_c_tell', kind: 'tell', title: 'Your weekly report is ready to read', body: 'Open Reports to read it.', brand_id: NL, state: 'open', home: true, created_at: iso(now - 2 * H), client: true },
        /* the server never sends a client an alert; this one proves the bell would drop it anyway */
        { id: 'nt_c_alert', kind: 'alert', title: 'Northlake Golf is spending far above normal', brand_id: NL, state: 'open', home: true, created_at: iso(now - 2 * H) },
      ],
    },
    plans: {
      'sam@example.com': { on_list: true, me: 'U_SAM', weekend: false, people: [{ uid: 'U_SAM', name: 'Sam Rivera', state: 'none', items: [] }, { uid: 'U_AVERY', name: 'Avery Chen', state: 'plan', items: ['Northlake Golf: new hooks'], plan: { at: iso(now - 2 * H) } }] },
      'avery@example.com': { on_list: true, me: 'U_AVERY', weekend: false, people: [{ uid: 'U_AVERY', name: 'Avery Chen', state: 'plan', items: ['Northlake Golf: new hooks', 'Summit Sticks: recut the putter video'], plan: { at: iso(now - 2 * H) } }] },
      'riley@example.com': { on_list: false, me: 'U_RILEY', people: [] },
    },
    briefs: { rows: [
      { act_id: NL, account_name: 'Northlake Golf', date: today, status: 'draft' },
      { act_id: HP, account_name: 'Harbor & Pine', date: today, status: 'error' },
      { act_id: CK, account_name: 'Copper Kettle Pets', date: today, status: 'sent' },
    ] },
    reports: { rows: [
      { act_id: TA, account_name: 'Tallgrass Apparel', period: 'weekly', period_start: day(-8), status: 'draft' },
      { act_id: NL, account_name: 'Northlake Golf', period: 'weekly', period_start: day(-8), status: 'sent' },
    ] },
    production: { cards: [
      { id: 'cd_a1', act_id: NL, brand: 'Northlake Golf', board: 'review', needs_client: false },
      { id: 'cd_x2', act_id: TA, brand: 'Tallgrass Apparel', board: 'review', needs_client: true },
      { id: 'cd_x3', act_id: SS, brand: 'Summit Sticks', board: 'ready' },
      { id: 'cd_x4', act_id: SS, brand: 'Summit Sticks', board: 'ready' },
    ] },
    requests: { items: [
      { id: 'rq1', act_id: NL, brand: 'Northlake Golf', kind: 'approval', status: 'open', title: 'Approve the holiday stills', body: 'Three stills for the gift guide.', created_at: iso(now - 50 * H) },
      { id: 'rq2', act_id: NL, brand: 'Northlake Golf', kind: 'request', status: 'open', title: 'Can we add the gift guide link to the ads?', created_at: iso(now - 26 * H) },
      { id: 'rq3', act_id: CK, brand: 'Copper Kettle Pets', kind: 'ask', status: 'open', title: 'Which code goes in the email?', created_at: iso(now - 5 * H) },
      { id: 'rq4', act_id: NL, brand: 'Northlake Golf', kind: 'request', status: 'done', title: 'Swap the hero photo', created_at: iso(now - 30 * H), updated_at: iso(now - 3 * H) },
    ] },
    nextTask: 1,
  };
  /* one task store: every task row above, owned by its person's first name, plus the rest of the team's */
  const first = e => (PEOPLE.find(p => p.email === e) || { name: '' }).name.split(' ')[0];
  W.actions = [];
  for (const [email, rows] of Object.entries(W.mywork)) for (const r of rows) if (r.source === 'task') W.actions.push(actionOf(r, first(email), now - 30 * H));
  const more = (ref, text, act, due, owner) => W.actions.push({ id: ref, act_id: act || '', text, detail: '', owner, owner_email: '', due: due || '', kind: 'team', status: 'open', source: 'manual', created_at: iso(now - 50 * H), url: 'https://example.com/tasks/' + ref, area: '' });
  more('tk_s5', 'Write the January test plan', NL, '', 'Sam');
  more('tk_s6', 'Set the Q1 goals with Harbor & Pine', HP, day(12), 'Sam');
  more('tk_j1', 'Book the Copper Kettle Pets photo shoot', CK, day(-3), 'Jordan');
  more('tk_j2', 'Send the Tallgrass Apparel creator brief', TA, today, 'Jordan');
  more('tk_j3', 'Clean up the shared ad library', '', '', 'Jordan');
  more('tk_a2', 'Draft the Summit Sticks January budget', SS, day(2), 'Avery');
  more('tk_x1', 'Pick a new photo for the Northlake Golf home page', NL, day(1), '');
  W.team = ['Sam', 'Avery', 'Riley', 'Jordan'];
  W.next = nextWork(today);
  const stamp = b => Object.assign(b, { date: today, today, tomorrow: W.next, can_plan_tomorrow: true });
  Object.values(W.plans).forEach(stamp);
  const av = (W.plans['avery@example.com'].people || [])[0];
  if (av) Object.assign(av, { items: ['Recut the putter video for Summit Sticks', 'Northlake Golf: new hooks'], task_ids: ['tk_a1'] });
  /* the next workday's boards: nobody has planned it yet */
  W.plansNext = {};
  for (const [email, b] of Object.entries(W.plans)) {
    W.plansNext[email] = { ...copy(b), date: W.next, people: (b.people || []).map(p => ({ uid: p.uid, name: p.name, state: 'none', items: [], task_ids: [] })) };
  }
  return W;
}
const actionOf = (r, owner, at) => ({ id: r.ref, act_id: r.act_id || '', text: r.text, detail: r.detail || '', owner, owner_email: '', due: r.due || '', kind: 'team', status: 'open', source: 'manual', created_at: new Date(at).toISOString(), url: r.link || '', area: '' });
const nextWork = s => { const t = new Date(s + 'T12:00:00Z'); do t.setUTCDate(t.getUTCDate() + 1); while ([0, 6].includes(t.getUTCDay())); return t.toISOString().slice(0, 10); };
/* a task as a row on its owner's /api/mywork list (none for a task with no date) */
const rowOf = (a, today) => ({ id: 'task:' + a.id, ref: a.id, source: 'task', bucket: a.due < today ? 'late' : a.due <= today ? 'today' : 'week',
  text: a.text, detail: a.detail || '', brand: NAME[a.act_id] || '', act_id: a.act_id || '', due: a.due, from: '', when: '', link: a.url || '', done: false });
const emailOf = owner => { const f = String(owner || '').trim().split(/\s+/)[0].toLowerCase(); const p = PEOPLE.find(x => x.name.split(' ')[0].toLowerCase() === f); return p ? p.email : ''; };
/* put a task where its owner's list has it: off every list, then back on its owner's when it is open and dated */
function place(w, a) {
  for (const rows of Object.values(w.mywork)) { const i = rows.findIndex(x => x.source === 'task' && x.ref === a.id); if (i >= 0) rows.splice(i, 1); }
  const e = emailOf(a.owner);
  if (e && a.status === 'open' && a.due) (w.mywork[e] || (w.mywork[e] = [])).unshift(rowOf(a, w.today));
}
/** Tests: build the world again from a fixed now. */
export function resetSample(now) { W = null; BROKEN.clear(); return world(now); }

/* a source that fails, to show "Could not read" (tests, and ?fail=<name> in sample mode) */
const BROKEN = new Set();
export function breakSample(name, on = true) { if (on) BROKEN.add(name); else BROKEN.delete(name); }
const fail = name => { if (BROKEN.has(name)) throw Object.assign(new Error('Sample: ' + name + ' is down'), { status: 503 }); };

/** The person the sample world draws: &me=<email> in the address, else the signed in email, else Sam. */
export function samplePerson(email) {
  let want = '';
  try { want = new URLSearchParams(String(location.hash).split('?')[1] || '').get('me') || new URLSearchParams(location.search).get('me') || ''; } catch {}
  const pick = String(want || email || '').toLowerCase();
  return PEOPLE.find(p => p.email === pick) || PEOPLE[0];
}

/* ---------- the answers ---------- */
export function sampleMyWork(email) {
  fail('mywork');
  const w = world(), p = samplePerson(email);
  return { today: w.today, person: { name: p.name, role: p.job }, items: copy(w.mywork[p.email] || []) };
}
export function sampleNotices(email, { client = false } = {}) {
  fail('notices');
  const w = world();
  const bell = copy(client ? w.notices.client : w.notices[samplePerson(email).email] || []);
  return { bell, alerts: bell.filter(r => r.kind === 'alert' && r.state === 'open'), home: bell.filter(r => r.home), features: null };
}
export function samplePlans(email, date) {
  fail('plans');
  const w = world(), e = samplePerson(email).email;
  const b = date && date === w.next ? w.plansNext[e] : w.plans[e];
  return copy(b || { on_list: false, people: [], today: w.today, tomorrow: w.next, can_plan_tomorrow: true });
}
export function sampleActions() {
  fail('actions');
  const w = world();
  return { items: copy(w.actions.filter(a => a.status === 'open')), waiting: [], brands: Object.entries(NAME).map(([act_id, name]) => ({ act_id, name })), team: [...w.team], remind: null };
}
export function sampleRequests(act) {
  fail('requests');
  const items = world().requests.items;
  return { items: copy(act && act !== 'all' ? items.filter(r => r.act_id === act) : items) };
}
export function sampleBriefs() { fail('briefs'); return copy(world().briefs); }
export function sampleReports() { fail('reports'); return copy(world().reports); }
export function sampleProduction() { fail('production'); return copy(world().production); }
export const sampleFailing = name => BROKEN.has(name);

/* ---------- the sample side of a write ---------- */
/** Applies a write to this tab's answers. Returns the answer the worker would give. */
export function sampleApply(name, body = {}, email) {
  const w = world(), me = samplePerson(email).email;
  const mine = w.mywork[me] || (w.mywork[me] = []);
  if (name === 'actions.done') {
    /* a task ticked on the task: it leaves the list (status done), as the worker's list does */
    const i = mine.findIndex(x => x.source === 'task' && x.ref === body.id);
    if (i >= 0 && body.done !== false) mine.splice(i, 1);
    const a = w.actions.find(x => x.id === body.id);
    if (a && body.done !== false) { a.status = 'done'; place(w, a); }
    return { ok: true };
  }
  if (name === 'mywork.done') {
    const it = mine.find(x => x.id === body.key);
    if (it) it.done = body.done !== false;
    return { ok: true };
  }
  if (name === 'notices.done') {
    const list = [...Object.values(w.notices)].find(l => l.some(r => r.id === body.id));
    const r = list && list.find(x => x.id === body.id);
    if (r) Object.assign(r, { state: 'done', done_at: new Date().toISOString(), answer: body.answer || (r.kind === 'alert' ? 'hidden' : 'done') });
    return { ok: true };
  }
  if (name === 'mywork.plan') {
    const date = body.date || w.today, later = date !== w.today;
    const b = later ? w.plansNext[me] : w.plans[me], row = b && (b.people || []).find(p => p.uid === b.me);
    if (row) {
      if (body.out) Object.assign(row, { state: 'out', items: [], task_ids: [] });
      else {
        const owner = samplePerson(email).name.split(' ')[0];
        /* picked tasks move to that day unless they are late; each typed line becomes a task due that day */
        const picked = (body.tasks || []).map(id => w.actions.find(a => a.id === id && a.status === 'open')).filter(Boolean);
        for (const a of picked) { if (!a.due || a.due > date) a.due = date; place(w, a); }
        const typed = String(body.text || '').split('\n').map(x => x.trim()).filter(Boolean).map(text => {
          /* "Harbor & Pine: draft the email": a line that starts with a brand's name belongs to that brand */
          const act = (Object.entries(NAME).find(([, n]) => text.toLowerCase().startsWith(n.toLowerCase() + ':')) || [''])[0];
          const a = { id: 'tk_new' + (w.nextTask++), act_id: act, text, detail: '', owner, owner_email: email || '', due: date, kind: 'team', status: 'open', source: 'checkin', created_at: new Date().toISOString(), url: '', area: '' };
          w.actions.push(a); place(w, a); return a;
        });
        const all = [...picked, ...typed];
        Object.assign(row, { state: 'plan', items: all.map(a => a.text), task_ids: all.map(a => a.id), plan: { at: new Date().toISOString(), via: 'app' }, wrap: null });
      }
      /* the nudge goes away once the plan is in, as the worker's list drops it */
      const at = later ? -1 : mine.findIndex(x => x.source === 'checkin');
      if (at >= 0) mine.splice(at, 1);
    }
    return { ok: true, row: row ? copy(row) : null };
  }
  if (name === 'mywork.wrap') {
    const b = w.plans[me], row = b && (b.people || []).find(p => p.uid === b.me);
    if (!row || row.state !== 'plan') throw Object.assign(new Error('Post a plan first.'), { status: 400 });
    const done = new Set((body.done || []).map(String));
    let rolled = 0;
    for (const id of row.task_ids || []) {
      const a = w.actions.find(x => x.id === id);
      if (!a || a.status !== 'open') continue;
      if (done.has(id)) a.status = 'done'; else { a.due = w.next; rolled++; }
      place(w, a);
    }
    row.wrap = { at: new Date().toISOString(), done: done.size, done_ids: [...done], of: (row.task_ids || []).length || (row.items || []).length, via: 'app' };
    return { ok: true, row: copy(row), rolled };
  }
  if (name === 'actions.edit') {
    const a = w.actions.find(x => x.id === body.id);
    if (!a) throw Object.assign(new Error('That task is gone.'), { status: 404 });
    if (body.status === 'dropped') a.status = 'dropped';
    for (const k of ['text', 'owner', 'due', 'detail']) if (body[k] !== undefined) a[k] = body[k];
    if (body.act !== undefined) a.act_id = body.act;
    place(w, a);
    return { ok: true, item: copy(a), dm: 'skipped' };
  }
  if (name === 'actions.add') {
    const ref = 'tk_new' + (w.nextTask++);
    const a = { id: ref, act_id: body.act || '', text: String(body.text || ''), detail: '', owner: String(body.owner || ''), owner_email: '', due: body.due || '', kind: 'team', status: 'open', source: body.source || 'manual', created_at: new Date().toISOString(), url: 'https://example.com/tasks/' + ref, area: '' };
    w.actions.push(a);
    if (emailOf(a.owner)) place(w, a);
    else mine.unshift(rowOf({ ...a, due: a.due || w.today }, w.today));
    return { ok: true, id: ref, item: copy(a), dm: 'skipped' };
  }
  return { ok: true, sample: true };
}
