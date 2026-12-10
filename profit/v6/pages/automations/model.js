/* Agency > Automations: the pure parts (no DOM; tests/automations-v7.mjs). The worker is account-health
   automations.js, and every word list comes from its GET /api/automations answer (options, templates), so a pick list
   here can only offer what the worker accepts.

   sentenceOf() is the worker's sentence() ported line for line, so the editor can show the sentence as a person changes
   a word, before anything is sent. The test runs both on every template and on a spread of automations and expects the
   same words. Saved rows still show the worker's own sentence. */

/* ---------- the worker's words (automations.js), for the live sentence ---------- */
const DAY_NAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const STAGE_WORD = { brief: 'Brief', making: 'Making', review: 'Review', ready: 'Ready', scheduled: 'Scheduled', live: 'Live', off: 'Off' };
const METRIC_WORD = { spend: 'ad spend', mer: 'MER', roas: 'Meta ROAS (Triple Whale)' };
const WINDOW_WORD = { yesterday: 'yesterday', last7: 'over the last 7 days' };
const EVERY_WORD = { day: 'Every day', weekday: 'Every weekday', week: 'Every week', month: 'On the 1st of the month' };
/* the usual range trigger's numbers (account-health usualrange.js RANGE_WORD; alerts.js METRICS labels, revenue = store sales).
   A cost (CPA) sets it off when it rises well above its range. */
const USUAL_WORD = { revenue: 'store sales', orders: 'orders', new_customers: 'new customers', spend: 'ad spend', mer: 'MER', cpa: 'CPA', aov: 'AOV', roas: 'Meta ROAS (Triple Whale)' };
const COST = new Set(['cpa']);
export const ROLES = { owner: 'the brand owner', buyer: 'the buyer', strategist: 'the strategist', maker: 'the card\'s maker', email_owner: 'the email owner', reviewer: 'the reviewer' };
const PROPOSALS = { pause: 'pausing it', min_off: 'taking the minimum off', budget: 'a budget change', off: 'turning it off' };
export const hourWord = h => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'am' : 'pm'}`;

/** The automation as one sentence: { text, parts: [{ t: 'text' | 'slot', text, key }] }. Same words as the worker. */
export function sentenceOf(a, { brandName } = {}) {
  const P = [], T = text => P.push({ t: 'text', text }), S = (key, text) => P.push({ t: 'slot', key, text: String(text) });
  const w = (a && a.when) || {};
  if (w.type === 'schedule') {
    S('when.every', w.every === 'week' ? `Every ${DAY_NAME[w.day] || 'Monday'}` : EVERY_WORD[w.every] || 'Every weekday'); T(' at '); S('when.hour', hourWord(w.hour ?? 8));
  } else {
    T('When ');
    if (w.type === 'card_status') { T('a production card moves to '); S('when.status', STAGE_WORD[w.status] || w.status); }
    else if (w.type === 'card_stale') { T('a card has sat in '); S('when.status', STAGE_WORD[w.status] || w.status); T(' for '); S('when.days', `${w.days} days`); }
    else if (w.type === 'plan_missing') { T('a daily plan is missing by '); S('when.hour', hourWord(w.hour ?? 10)); }
    else if (w.type === 'report_drafted') { T('a '); S('when.period', w.period === 'any' || !w.period ? 'weekly or monthly' : w.period); T(' report is drafted'); }
    else if (w.type === 'report_unsent') { T('a report is still unsent at '); S('when.hour', hourWord(w.hour ?? 12)); }
    else if (w.type === 'sync_failing') { T('a brand\'s numbers have not synced for '); S('when.hours', `${w.hours} hours`); }
    else if (w.type === 'metric') {
      S('when.metric', METRIC_WORD[w.metric] || w.metric); T(' '); S('when.window', WINDOW_WORD[w.window] || w.window); T(' is ');
      S('when.compare', w.compare === 'above' ? 'over' : 'under'); T(' '); S('when.line', w.line === 'goal' ? 'the brand\'s goal' : w.metric === 'spend' ? `$${Number(w.line).toLocaleString('en-US')}` : `${Number(w.line).toFixed(2)}x`);
    } else if (w.type === 'usual_range') {
      S('when.usual', USUAL_WORD[w.metric] || w.metric); T(COST.has(w.metric) ? ' yesterday rose well above its usual range' : ' yesterday fell well below its usual range');
    } else if (w.type === 'flow_stopped') { T('a Klaviyo flow that was sending has sent nothing for '); S('when.days', `${w.days} day${w.days === 1 ? '' : 's'}`); }
    else T('this happens');
  }
  T(', for '); S('brand', a.brand && a.brand !== 'all' ? brandName || 'one brand' : 'any brand');
  for (const c of a.if || []) {
    if (c.type === 'days') { T(', if it is a '); S('if.days', c.value === 'weekend' ? 'weekend' : 'weekday'); }
    else if (c.type === 'title_has') { T(', if the name has '); S('if.title_has', `"${c.value}"`); }
  }
  (a.do || []).forEach((x, i) => {
    T(', ');
    if (x.type === 'task') { T('put '); S(`do.${i}.text`, `"${x.text}"`); T(' on the home list, due in '); S(`do.${i}.due_days`, x.due_days === 0 ? '0 days' : `${x.due_days} day${x.due_days === 1 ? '' : 's'}`); }
    else if (x.type === 'draft_report') { T('draft the '); S(`do.${i}.period`, x.period); T(' report and hold it'); }
    else if (x.type === 'ai_check') T('ask the AI checker to look at it');
    else if (x.type === 'propose') { T('suggest '); S(`do.${i}.change`, PROPOSALS[x.change] || 'a change'); T(' and wait for an answer'); }
    else if (x.type === 'stop_spend') { T('stop the spend by '); S(`do.${i}.change`, PROPOSALS[x.change] || 'pausing it'); }
  });
  const who = (a.tell && a.tell.who) || [];
  if (who.length) {
    T((a.do || []).length ? ', then tell ' : ', tell ');
    who.forEach((p, i) => { if (i) T(i === who.length - 1 ? ' and ' : ', '); S(`tell.who.${i}`, whoWord(p)); });
  }
  T('.');
  return { text: P.map(p => p.text).join(''), parts: P };
}
const whoWord = p => (p.kind === 'me' ? 'me' : p.kind === 'team' ? 'the whole team' : p.kind === 'clients' ? 'the client\'s people' : p.kind === 'role' ? ROLES[p.role] : p.email);

/** Who hears it, in words: "the buyer and me". Nobody = "Nobody is told". */
export function whoLine(a) {
  const w = ((a && a.tell && a.tell.who) || []).map(whoWord).filter(Boolean);
  if (!w.length) return 'Nobody is told';
  return w.length === 1 ? w[0][0].toUpperCase() + w[0].slice(1) : (w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1]).replace(/^./, c => c.toUpperCase());
}

/* ---------- the run log ---------- */
export const RESULT = { done: ['good', 'Done'], skipped: ['', 'Nothing to do'], held: ['warn', 'Held'], waiting_for_tap: ['warn', 'Waits for an answer'], failed: ['bad', 'Failed'],
  over_limit: ['warn', 'Over the AI limit'], retry: ['warn', 'Will try again'], folded: ['', 'Told as one row'] };
export const resultOf = r => { const [tone, word] = RESULT[r] || ['', r || 'Not run yet']; return { tone, word }; };
const clip = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '...' : s; };

/** The newest run of one automation, from the page's runs (newest first), else its own last_run_at. -> { at, result, word, tone, did } | null */
export function lastRunOf(a, runs = []) {
  const r = a && a.id ? runs.find(x => x.automation_id === a.id) : null;
  if (r) { const o = resultOf(r.result); return { at: r.started_at, result: r.result, ...o, did: clip(r.why || r.title, 160) }; }
  if (a && a.last_run_at) { const st = String(a.last_status || ''); const key = st.split(':')[0]; const o = resultOf(key); return { at: a.last_run_at, result: key, ...o, did: clip(st.slice(key.length + 1) || '', 160) }; }
  return null;
}
/** The log: the last 50 runs, each with its automation's name. */
export function logRows(runs = [], automations = []) {
  const names = Object.fromEntries(automations.map(a => [a.id, a.name]));
  return runs.slice(0, 50).map(r => ({ id: r.id, at: r.started_at, name: names[r.automation_id] || 'A removed automation', brand: r.brand || null,
    did: clip(r.why || r.title, 220), ...resultOf(r.result), ai: r.ai_usd > 0 ? r.ai_usd : 0, tapped: r.tapped_by || null }));
}

/* ---------- the library ---------- */
/* The worker's groups, in the order a person thinks about them, with what each watches in plain words. */
export const GROUPS = [
  { id: 'Ads', title: 'Ads', sub: 'Spend, MER and ROAS against a line, or a number out of its usual range' },
  { id: 'Production', title: 'Production cards', sub: 'Cards moving through the board, or stuck' },
  { id: 'Reports', title: 'Reports', sub: 'Drafted, unsent, or due on a schedule' },
  { id: 'Team', title: 'Plans and syncs', sub: 'Daily plans and numbers that stopped' },
  { id: 'Email and SMS', title: 'Email and texts', sub: 'Sends to plan, and Klaviyo flows that stop' },
];
/** The library rows by group: each template with the saved automation made from it (if any), on or off, who hears
    it and its last run. A template that is not ready keeps its sentence and says what it waits for; it has no switch. */
export function libraryGroups(templates = [], automations = [], runs = []) {
  const rows = templates.map(t => {
    const saved = automations.find(a => a.template === t.key && a.state === 'on') || automations.find(a => a.template === t.key) || null;
    const shown = saved || t.automation || null;
    return { key: t.key, group: t.group, ready: !!t.ready, waits: t.waits || null, note: t.note || null, ai: !!t.ai, tap: !!t.tap,
      sentence: saved ? saved.sentence : t.sentence, saved, on: !!(saved && saved.state === 'on'), who: shown ? whoLine(shown) : null,
      last: saved ? lastRunOf(saved, runs) : null, automation: t.automation || null };
  });
  const known = new Set(GROUPS.map(g => g.id));
  const groups = [...GROUPS, ...[...new Set(rows.map(r => r.group))].filter(g => !known.has(g)).map(g => ({ id: g, title: g, sub: '' }))];
  return groups.map(g => {
    const list = rows.filter(r => r.group === g.id).sort((a, b) => (b.ready - a.ready));
    return { ...g, rows: list, ready: list.filter(r => r.ready).length, on: list.filter(r => r.on).length };
  }).filter(g => g.rows.length);
}

/* ---------- the editor ---------- */
export const CARD_TRIGGER = t => t === 'card_status' || t === 'card_stale';
/** The defaults the worker gives each trigger (cleanAutomation), so a switched trigger reads right at once. */
export function whenFor(type, prev = {}) {
  const hour = Number.isInteger(prev.hour) ? prev.hour : null;
  if (type === 'schedule') return { type, every: 'weekday', hour: hour ?? 8 };
  if (type === 'card_status') return { type, status: prev.status || 'review' };
  if (type === 'card_stale') return { type, status: prev.status || 'making', days: 5 };
  if (type === 'plan_missing') return { type, hour: hour ?? 10 };
  if (type === 'report_unsent') return { type, hour: hour ?? 12 };
  if (type === 'report_drafted') return { type, period: 'any' };
  if (type === 'sync_failing') return { type, hours: 30 };
  if (type === 'metric') return { type, metric: 'mer', window: 'last7', compare: 'below', line: 'goal' };
  if (type === 'usual_range') return { type, metric: 'revenue' };
  if (type === 'flow_stopped') return { type, days: 2 };
  return { type };
}
/** A new automation: off, for any brand, tell me. */
export const blank = () => ({ when: whenFor('card_status'), if: [], do: [], tell: { who: [{ kind: 'me' }], text: '' }, brand: 'all', state: 'draft' });
/** The editable copy of a saved row, a template or a builder draft (only the four parts and the few fields a save takes). */
export function editable(a = {}) {
  const c = x => JSON.parse(JSON.stringify(x));
  return { id: a.id || null, template: a.template || null, brand: a.brand || 'all', state: a.state === 'on' ? 'on' : a.state === 'paused' ? 'paused' : 'draft',
    when: c(a.when || whenFor('card_status')), if: c(a.if || []), do: c(a.do || []), tell: { who: c((a.tell && a.tell.who) || []), text: (a.tell && a.tell.text) || '' } };
}
/** What PUT /api/automations takes. The name is left out so the worker writes it from the sentence. */
export const saveBody = (a, state) => ({ ...(a.id ? { id: a.id } : {}), ...(a.template ? { template: a.template } : {}), brand: a.brand || 'all', state: state || a.state || 'draft',
  when: a.when, if: a.if, do: a.do, tell: { who: a.tell.who.map(p => (p.kind === 'person' ? { kind: 'person', email: p.email } : p)), text: a.tell.text || '' } });

/** "Every" as one pick: day, weekday, week:mon .. week:sun, month (the worker's when.every option ids). */
export const everyId = w => (w.every === 'week' ? 'week:' + (w.day || 'mon') : w.every || 'weekday');
export const everyFrom = id => (String(id).startsWith('week:') ? { every: 'week', day: String(id).slice(5) } : { every: id, day: undefined });

/** The actions a person may add: the worker's list, without "Stop spend without asking" (it does not run in this
    version), the AI checker only with a card trigger. -> [{ value, label, note, disabled }] */
export function doChoices(options = {}, a = {}) {
  return (options['do.type'] || []).filter(o => o.id !== 'stop_spend').map(o => {
    const off = o.id === 'ai_check' && !CARD_TRIGGER(a.when && a.when.type);
    return { value: o.id, label: o.label, note: off ? 'Needs a card trigger' : o.ai ? 'Uses AI' : o.id === 'propose' ? 'A person makes the change' : '', disabled: off };
  });
}
/** Who may be told: the worker's list; the client's people only for the owner. */
export const whoChoices = (options = {}, { clients = false } = {}) => (options['tell.who'] || []).filter(o => clients || o.id !== 'clients').map(o => ({ value: o.id, label: o.label }));
export const whoId = p => (p.kind === 'role' ? 'role:' + p.role : p.kind);
export const whoFrom = (id, email = '') => (String(id).startsWith('role:') ? { kind: 'role', role: String(id).slice(5) } : id === 'person' ? { kind: 'person', email } : { kind: id });
export const newAction = type => (type === 'task' ? { type, text: '', due_days: 1 } : type === 'draft_report' ? { type, period: 'weekly' } : type === 'propose' ? { type, change: 'pause', note: '' } : { type });

const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || ''));
/** The worker's own refusals, said before a save so nothing round trips to learn them. -> error words or '' */
export function problemOf(a) {
  const w = a.when || {};
  if (!w.type) return 'Pick what sets it off first.';
  if (w.type === 'metric' && w.line !== 'goal' && !(Number.isFinite(Number(w.line)) && Number(w.line) >= 0 && String(w.line).trim() !== '')) return 'Type the line as a number, or pick the brand\'s goal.';
  for (const x of a.do || []) {
    if (x.type === 'task' && !String(x.text || '').trim()) return 'Write what the task says.';
    if (x.type === 'ai_check' && !CARD_TRIGGER(w.type)) return 'The AI checker looks at a card, so it needs a card trigger.';
  }
  for (const p of (a.tell && a.tell.who) || []) if (p.kind === 'person' && !isEmail(p.email)) return 'Type the person\'s email.';
  if (!((a.tell && a.tell.who) || []).length && !(a.do || []).length) return 'Pick who to tell, or something to do.';
  return '';
}

/** What the app does on its own, with no automation switched on (the account-health worker's own jobs). */
export const ALREADY_RUNS = [
  { what: 'Weekly and monthly reports', when: 'Drafted Monday and on the 1st, then held for a person to send.' },
  { what: 'Client daily updates', when: 'Written each morning and held in Approvals until someone sends them.' },
  { what: 'Team meeting', when: 'Closed at noon when nobody finished it.' },
  { what: 'What moved yesterday', when: 'Posted to each brand\'s team channel in the morning when something moved.' },
];
/** The library with only what can be switched on: rows not ready are left out, and a group with none is dropped. */
export function readyGroups(groups) {
  return (groups || []).map(g => ({ ...g, rows: g.rows.filter(r => r.ready) })).filter(g => g.rows.length);
}

/** The page's one line under the question: how many run, and whether anything runs at all. */
export function answerLine({ power, automations = [] } = {}) {
  const on = automations.filter(a => a.state === 'on').length;
  if (!on) return power ? 'None of your own automations is on yet. The jobs below run anyway.' : 'None of your own automations runs yet. The jobs below run anyway.';
  const n = on === 1 ? '1 automation is on' : on + ' automations are on';
  return power ? n + ' and running every hour.' : n + ', waiting for the workspace switch.';
}
