/* Ask, the pure parts (no DOM, no network): what a question sends, how an answer becomes a card, which proposals may
   be applied, where "Open the page" goes, and the thread controller the panel draws from.
     askBody(question, { thread, screen, runId, full })   the ask.send body (history = the last 4 turns)
     screenOf({ route, brand, win, title })                what the person is looking at, sent with every question
     answerOf(question, reply, { full })                   the server's answer as one card's data
     createThread({ send, apply, load, save })             ask(), decide(), busy; the panel and the tests drive it
   Every answer is a card and every proposal its own card inside it. Nothing changes until Apply is pressed: a
   proposal is only words until decide(..., true) sends ask.apply { id }. */

import { AI_NAME } from '../../config.js';

/* the only two writes this folder sends (tests/ask.mjs scans for any other) */
export const SENDS = Object.freeze(['ask.send', 'ask.apply']);
export const MAX_THREAD = 12;
export const HISTORY_TURNS = 4;
export const FOOT = 'Sales and ROAS are Triple Whale, last platform click.';

/** The key a brand's thread is kept under for this person (data.js saveSetting is per person and browser). */
export const threadKey = brandId => 'ask.thread:' + (brandId || 'all');

/** A run id the server takes for the live steps (/api/ask/progress?id=). */
export function newRunId(rand = Math.random) {
  let s = '';
  while (s.length < 10) s += rand().toString(36).slice(2);
  return s.replace(/[^a-z0-9]/g, '').slice(0, 10).padEnd(10, '0');
}

/** The last turns that went well, as the engine reads them. */
export function historyOf(thread = []) {
  return (thread || []).filter(t => t && t.q && !t.error).slice(-HISTORY_TURNS)
    .flatMap(t => [{ role: 'user', text: String(t.q) }, { role: 'assistant', text: String(t.text || '') }]);
}

const routeText = r => (r ? '#/' + [r.view || 'brand', r.brand || 'all', r.line, r.tab || 'index'].join('/') : null);
/** What the person is looking at: page, brand and dates. No page summary yet (cut in this build). */
export function screenOf({ route, brand, win, title } = {}) {
  return {
    screen: String(title || '').trim() || 'This page',
    screen_id: route ? route.line + '/' + (route.tab || 'index') : 'ask',
    route: routeText(route),
    brand_selected: brand ? brand.name : 'Agency view (every client)',
    act_id: brand ? brand.id : null,
    range: win ? win.preset || null : null,
    from: win ? win.from || null : null,
    to: win ? win.to || null : null,
    window: win ? win.label || null : null,
    page_summary: null,
  };
}

/** The ask.send body. */
export function askBody(question, { thread = [], screen = null, runId, full = false } = {}) {
  return { question: String(question || '').trim(), history: historyOf(thread), runId: runId || newRunId(), screen, ...(full ? { full: true } : {}) };
}

/** "Asking with this page: Home, Northlake Golf, Last 7 days (Nov 21 to 27)" */
export function contextLine({ title, brand, win } = {}) {
  const when = win && win.label ? win.label + (win.dates && win.dates !== win.label ? ' (' + win.dates + ')' : '') : null;
  return ['Asking with this page: ' + (String(title || '').trim() || 'this page'), brand ? brand.name : 'every brand', when].filter(Boolean).join(', ');
}

/* three questions worth asking, by menu line; a line with none gets the general three */
const SUGGEST = {
  home: ['How is this month going against the goal?', 'What should I look at first today?', 'Why did MER move this week?'],
  ads: ['Which ads should we scale?', 'Which ads are wasting spend?', 'Why did ROAS drop?'],
  creative: ['Which ads are tired?', 'What should the next ads be about?', 'Which format sells best?'],
  store: ['Why did sales move this week?', 'Which products sell best right now?', 'Where does the site lose people?'],
  customers: ['Which products bring customers who come back?', 'How long until a second order?', 'Why is the cost per new customer where it is?'],
  plan: ['Are we on pace for the month?', 'What is left to spend this month?', 'What is coming up on the calendar?'],
  reports: ['Sum up this report in three lines', 'What should we tell the client?', 'What changed from the week before?'],
  changes: ['What did the last changes do?', 'Which change should we undo?', 'What changed this week?'],
  'all-brands': ['Which brand needs me first?', 'Who is under goal?', 'What changed across brands this week?'],
};
/** Three questions for the page on screen. */
export function suggestionsFor(route, brand) {
  const s = route && SUGGEST[route.line];
  if (s) return s.slice(0, 3);
  return brand ? ['What changed on this page this week?', 'What should I do first here?', 'Explain these numbers in plain words']
    : ['Which brand needs me first?', 'What changed on this page this week?', 'Explain these numbers in plain words'];
}

/* The engine's "Open the page" names a page of the current app (line, tab). The v6 page for each; a line not here
   gets no link. */
const OPEN = {
  home: 'home/index', 'brand-settings': 'settings/index', settings: 'settings/index',
  calendar: 'plan/calendar', offers: 'plan/calendar', month: 'plan/pace', 'month/profit': 'plan/profit', profit: 'plan/profit',
  customers: 'customers/value', meta: 'ads/meta', 'meta/changes': 'changes/index', google: 'ads/google', tiktok: 'ads/tiktok', amazon: 'ads/amazon',
  platforms: 'home/index', production: 'creative/production', tests: 'creative/what-works', library: 'creative/library',
  sales: 'store/sales', store: 'store/sales', stock: 'store/products', website: 'store/website',
  reports: 'reports/weekly', changes: 'changes/index', 'black-friday': 'sale-day/index', warlive: 'sale-day/index',
};
/** The v6 address for an answer's open { line, tab }, on the brand on screen. null when the line is not known. */
export function openHref(open, route) {
  if (!open || !open.line) return null;
  const to = OPEN[open.line + '/' + (open.tab || '')] || OPEN[open.line];
  if (!to) return null;
  const view = !route || route.view === 'agency' ? 'brand' : route.view || 'brand';
  const brand = route && route.brand ? route.brand : 'all';
  return '#/' + [view, brand, ...to.split('/')].map(encodeURIComponent).join('/');
}

/* ---------- the answer ---------- */
/** "words ```chart {...}``` words" -> the words and the chart spec (from the full Ask page). */
export function splitChart(text) {
  const s = String(text || '');
  const m = /```chart\s*([\s\S]*?)```/.exec(s);
  if (!m) return { text: s.trim(), chart: null };
  let chart = null;
  try { chart = JSON.parse(m[1]); } catch { chart = null; }
  return { text: (s.slice(0, m.index) + s.slice(m.index + m[0].length)).trim(), chart };
}
const unitText = (v, unit) => {
  if (v == null || !isFinite(v)) return 'no data';
  const n = +v, plain = Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n * 100) / 100);
  return unit === '$' ? '$' + plain : unit === 'x' ? plain + 'x' : unit === '%' ? plain + '%' : plain;
};
/** A chart in an answer, as plain lines (no inline charts in this build). */
export function chartLines(c) {
  if (!c || !Array.isArray(c.series) || !c.series.length) return [];
  const labels = c.labels || [];
  return c.series.map(sr => (c.title || sr.name || 'Chart') + (c.series.length > 1 && c.title ? ', ' + sr.name : '') + ': '
    + labels.map((l, i) => l + ' ' + unitText((sr.values || [])[i], c.unit)).join(', ') + (c.goal != null ? ' (goal ' + unitText(c.goal, c.unit) + ')' : ''));
}
/** The answer's words as plain lines: paragraphs, then the chart as text. */
export function textLines(text, chart) {
  const parts = splitChart(text);
  const words = parts.text.split(/\n+/).map(l => l.trim()).filter(Boolean);
  return [...words, ...chartLines(chart || parts.chart)];
}

const proposalOf = p => ({
  id: String(p.id || ''), summary: String(p.summary || 'A change'), group: !!p.group,
  detail: p.group ? [] : String(p.detail || '').split('\n').map(l => l.trim()).filter(Boolean),
  items: p.group && Array.isArray(p.items) ? p.items.map(i => ({ summary: String(i.summary || ''), detail: String(i.detail || '') })) : [],
  state: 'open', note: null,
});

/** The server's reply as one card's data. A reply of { error } is an error card that keeps the question. */
export function answerOf(q, r, { full = false, now = Date.now() } = {}) {
  q = String(q || '').trim();
  if (!r || r.error) return errorAnswer(q, (r && r.error) || 'No answer came back.', { now });
  const free = !!(r.lookup || r.free);
  const raw = free ? String(r.answer || '').split('\n').filter(l => !/^Open the page: /.test(l) && !/^Want the reasoning/.test(l) && !/^Source: /.test(l)).join('\n') : String(r.answer || '');
  return {
    q, at: now, lines: textLines(raw, r.chart), free, error: false, sample: !!r.sample,
    why: !!r.ask_why && !full, open: r.open && r.open.line ? { line: String(r.open.line), tab: r.open.tab ? String(r.open.tab) : null, label: r.open.label || 'Open the page' } : null,
    source: free && r.sources ? 'Source: ' + r.sources : (r.reports || []).length ? 'Also made a report: ' + r.reports[0].title : null,
    cost: r.isOwner && r.costLine ? String(r.costLine) : null,
    proposals: (Array.isArray(r.proposals) ? r.proposals : []).filter(p => p && p.id).map(proposalOf),
  };
}
/** A question that did not come back: the card says why and offers Ask again. */
export function errorAnswer(q, message, { now = Date.now() } = {}) {
  return { q: String(q || '').trim(), at: now, lines: [String(message || 'That one did not come back.')], free: false, error: true, why: false, open: null, source: null, cost: null, proposals: [] };
}

/** May this person press Apply? Never a client, "See as client" or a read only viewer. */
export function canApply(session) {
  const s = session || {};
  if (s.role === 'client' || s.asClient) return false;
  const me = s.me || {};
  if (String(me.role || '').toLowerCase() === 'viewer' || String(me.access || '').toLowerCase() === 'viewer' || me.viewer === true || me.read_only === true) return false;
  return true;
}

/** What an lx:ask event asks for: { text } asks at once, anything else only opens. */
export function askIntent(detail) {
  const t = detail && typeof detail.text === 'string' ? detail.text.trim() : '';
  return t ? { open: true, ask: t.slice(0, 600) } : { open: true, ask: null };
}

/** The toast's words after an Apply: the server's own note, first line. */
export function appliedWords(j, p) {
  const note = String((j && (j.note || '')) || '').split('\n')[0].trim();
  return note || ((j && j.summary) || (p && p.summary) || 'The change') + '. Done.';
}

/* ---------- the thread ---------- */
/** createThread({ send(body) -> reply, apply(body) -> reply, load() -> [], save(list) })
    ask(question, { screen, full })  -> the answer card data (never throws; an error is an error card)
    decide(answer, proposalId, yes)  -> { ok, words } | { error }: Apply sends ask.apply { id }; No thanks { id, cancel }
    items()                          the thread, oldest first */
export function createThread({ send, apply, load = () => [], save = () => {}, now = () => Date.now() } = {}) {
  let list = (load() || []).filter(a => a && a.q && Array.isArray(a.lines)).slice(-MAX_THREAD);
  let busy = false;
  const deciding = new Set();
  const keep = () => { try { save(list.slice(-MAX_THREAD)); } catch {} };
  const toHistory = () => list.map(a => ({ q: a.q, text: (a.lines || []).join('\n'), error: a.error }));
  return {
    items: () => list.slice(),
    get busy() { return busy; },
    reload() { list = (load() || []).filter(a => a && a.q && Array.isArray(a.lines)).slice(-MAX_THREAD); },
    async ask(question, { screen = null, full = false, runId } = {}) {
      const q = String(question || '').trim();
      if (!q || busy) return null;
      busy = true;
      const body = askBody(q, { thread: toHistory(), screen, runId, full });
      let a;
      try { a = answerOf(q, await send(body), { full, now: now() }); }
      catch (e) { a = errorAnswer(q, 'That one did not come back: ' + ((e && e.message) || 'no answer') + '.', { now: now() }); }
      list.push(a); list = list.slice(-MAX_THREAD); keep();
      busy = false;
      return a;
    },
    async decide(answer, id, yes) {
      const p = answer && (answer.proposals || []).find(x => x.id === id);
      if (!p || p.state !== 'open' || deciding.has(id)) return { error: 'Already answered.' };
      deciding.add(id);
      try {
        const j = await apply(yes ? { id } : { id, cancel: true });
        p.state = yes ? 'applied' : 'declined';
        p.note = yes ? String((j && (j.note || j.summary)) || 'Done.') : 'Not applied. Nothing changed.';
        keep();
        return { ok: true, words: yes ? appliedWords(j, p) : p.note };
      } catch (e) {
        /* the server said no (a second tap, an expired proposal: HTTP 200 with { error }): the card says so for good.
           A failed connection leaves it open to try again. */
        if (e && e.status === 200) p.state = 'refused';
        p.note = (e && e.message) || 'That did not go through.';
        keep();
        return { error: p.note };
      } finally { deciding.delete(id); }
    },
  };
}

export const ASK_TITLE = 'Ask ' + AI_NAME;
