/* Empty, loading, error, stale and the AI note (spec 5.9, 5.10).
   One pattern everywhere: skeletons the real size, no "Reading..." sentences, errors say what failed and
   offer a retry. The AI note is a side note with an ember top edge, never a button that changes anything. */

import { swap, h, ic, button, iconButton, svgNode, tooltip } from '../kit.js';
import { relativeTime } from '../fmt.js';
import { AI_NAME, APP_NAME } from '../config.js';

/** empty({ title, text, action, icon }): what is missing in plain words, one line on what to do, one action at most. */
export function empty({ title = 'Nothing here yet', text, action, icon = 'empty' } = {}) {
  text = text && screenText(text);
  return h('div', { class: 'empty', role: 'status' }, h('span', { class: 'empty-i' }, ic(icon)), h('h3', null, title), text && h('p', null, text), action || null);
}

/** skeleton('line' | 'card' | 'row' | 'chart' | 'tile', n): shapes of the real size so nothing jumps. */
export function skeleton(kind = 'line', n = 1) {
  const one = () => {
    switch (kind) {
      case 'tile': return h('div', { class: 'sk-tile' }, h('i', { class: 'sk w40' }), h('i', { class: 'sk h20 w60' }), h('i', { class: 'sk h28' }), h('i', { class: 'sk w50' }));
      case 'card': return h('div', { class: 'sk-card' }, h('i', { class: 'sk w30' }), h('i', { class: 'sk h20 w70' }), h('i', { class: 'sk' }), h('i', { class: 'sk w80' }));
      case 'row': return h('div', { class: 'sk-row' }, h('i', { class: 'sk w30' }), h('i', { class: 'sk w10' }), h('i', { class: 'sk w10' }), h('i', { class: 'sk w10' }));
      case 'chart': return h('div', { class: 'sk-chart' }, ...Array.from({ length: 14 }, (_, i) => h('i', { class: 'sk', style: { height: (30 + ((i * 37) % 60)) + '%' } })));
      default: return h('i', { class: 'sk' });
    }
  };
  const box = h('div', { class: 'skel ' + kind, 'aria-busy': 'true', 'aria-label': 'Loading' }, Array.from({ length: n }, one));
  return box;
}

/* ---------- one error text for the screen ----------
   Every error that reaches the screen goes through cleanError(): errorState, empty, notConnected and a failure toast
   (tone 'bad') call it on their text, and a page that prints a caught error prints cleanError(e.message).
   It REDACTS, it does not replace: an id (act_123, a long Meta id, a uuid, a brand_ slug, a write id), an API path, an
   email address and a model key come out, and the sentence stays. Only the part after the last ": " is ever swapped
   for plain words, and only when that part is the machine's own words (a browser network error, a busy backend, an
   HTTP code, a JavaScript, JSON or SQL error), so "The minimum came off, but the ad set was not paused: <why>" keeps
   its first half. Money, counts, "Upload failed" and Meta's own refusals are never touched. */
const NO_ANSWER = APP_NAME + ' did not answer. Try again.';
const BUSY = 'Busy right now. Try again in a moment.';
const NOT_LOADED = 'That did not load. Try again in a minute.';
const OUR_SIDE = 'Something went wrong on our side. Try again in a minute.';
/** What a machine-made tail means in plain words, or null when it is a person's or Meta's own sentence. */
function plainTail(t) {
  if (/^(failed to fetch|load failed|networkerror\b.*|network request failed|net::err_[a-z_]+|the network connection was lost\.?)$/i.test(t)) return NO_ANSWER;
  if (/\bd1_error\b|\boverloaded\b|too many resources|rate limit (exceeded|reached)|too many requests|^(HTTP |status )?(429|502|503|504)\b|bad gateway|gateway time-?out|service unavailable/i.test(t)) return BUSY;
  if (/v6 is read only|not in v6 yet/i.test(t)) return 'This cannot be changed here yet.';
  if (/^No sample fixture\b/i.test(t)) return NOT_LOADED;
  if (/^(HTTP|status) \d{3}\b/i.test(t) || /^\d{3} (unauthorized|forbidden|not found|internal server error)$/i.test(t)) return NOT_LOADED;
  if (/^(TypeError|ReferenceError|SyntaxError|RangeError|EvalError|URIError|InternalError)\b|is not valid JSON|^Unexpected (token|end of JSON)|Cannot read propert(y|ies) of (undefined|null)|is not a function\b|\bSQLITE_[A-Z]+|no such (table|column)\b|SQL logic error|\bKV (GET|PUT) failed\b|^\s*at \S+ \(/.test(t)) return OUR_SIDE;
  if (/^[{[]/.test(t)) return 'The answer was too big to read here.';
  return null;
}
/* an id or an email that opens a sentence is said in words, so the sentence never starts mid-air */
const ID_AT_START = [[/^[\w.+-]+@[\w-]+(\.[\w-]+)+\b/, 'This login'], [/^act_\d+\b/i, 'This ad account'], [/^brand_[a-z0-9_]+\b/i, 'This brand'],
  [/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i, 'This brand'], [/^mw_[0-9a-z]+\b/i, 'This change'], [/^\d{12,}\b/, 'This item']];
/** Take out what a person should never read: API paths, ids, uuids, emails, model keys, a stray HTTP code. The words
    around them stay, and a sentence that opened with one of them opens with plain words instead. */
function redact(s) {
  let t = s;
  /* a missing field named by its key ("brand_id is required") reads as a missing field */
  if (/^[a-z]+(_[a-z0-9]+)+ (is|are) (required|missing)\b/i.test(t)) return 'A field is missing.';
  for (const [re, word] of ID_AT_START) if (re.test(t)) { t = t.replace(re, word); break; }
  return t
    .replace(/(https?:\/\/[^\s]*)?\/api\/[^\s,;)]*/g, '')
    .replace(/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, '')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
    .replace(/\b(act_\d+|brand_[a-z0-9_]+|mw_[0-9a-z]+)\b/gi, '')
    .replace(/(?<![$\d,.])\b\d{12,}\b/g, '')
    .replace(/\b(lastPlatformClick|fullFirstClick|fullLastClick|firstClick|lastClick|linearAll|linear_all|tripleAttribution)\b/g, '')
    .replace(/[(,]?\s*\b(HTTP|status) \d{3}\b(\s+(Bad Request|Unauthorized|Forbidden|Not Found|Conflict|Too Many Requests|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Time-?out)\b)?\s*\)?/g, ' ')
    .replace(/\(\s*\)/g, '').replace(/\s+([,.;:!?])(?=\s|$)/g, '$1').replace(/\s{2,}/g, ' ').replace(/[:,]\s*$/, '').trim();
}
/* a plain sentence after a lead clause starts lower case; a name (the product, Meta) keeps its capital */
const lowerFirst = t => (/^(That|Busy|Something|This|The|A) /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** cleanError(msg) -> the same sentence with the machine parts taken out. */
export function cleanError(msg) {
  const s = String(msg == null ? '' : msg).trim();
  if (!s) return NOT_LOADED;
  /* the browser's network words opening a longer message: said plainly, the rest kept ("Saved before it stopped: ...") */
  const net = /^(failed to fetch|load failed|network request failed|networkerror[^.]*?)\.?\s+(?=\S)/i.exec(s);
  if (net) return NO_ANSWER + ' ' + cleanError(s.slice(net[0].length));
  /* "<what happened>: <why>": the first clause is a person's sentence unless it is itself machine words
     ("d1_error: ...", "TypeError: ...", "KV GET failed: ..."); only the why can be swapped for plain words */
  const i = s.indexOf(': ');
  if (i > 0) {
    const head = s.slice(0, i);
    if (!plainTail(head)) {
      const lead = redact(head), rest = cleanError(s.slice(i + 2).trim());
      return lead ? lead + ': ' + lowerFirst(rest) : rest;
    }
  }
  return plainTail(s) || redact(s) || NOT_LOADED;
}
/** The kit's own states: a string is cleaned, an element is left as it is. */
export const screenText = t => (typeof t === 'string' ? cleanError(t) : t);

/** errorState({ title, text, onRetry, savedAt }): what failed, the retry, and the saved copy note when there is one. */
export function errorState({ title = 'Could not load this', text, onRetry, savedAt } = {}) {
  text = text && screenText(text);
  return h('div', { class: 'errst', role: 'alert' },
    h('span', { class: 'empty-i bad' }, ic('alert')),
    h('div', null, h('h3', null, title), text && h('p', null, text), savedAt && h('p', { class: 'muted' }, 'Showing numbers from ' + new Date(savedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))),
    onRetry && button('Try again', { icon: 'refresh', size: 'sm', onClick: onRetry }));
}

/** staleStamp({ asOf, onRefresh, busy, shelf }): "Updated 4 min ago" with a refresh button; past the shelf life it turns warn. */
export function staleStamp({ asOf, onRefresh, busy = false, shelf = 15 * 60e3, now = Date.now() } = {}) {
  const old = asOf && now - new Date(asOf).getTime() > shelf;
  const el = h('span', { class: 'stamp' + (old ? ' old' : '') + (busy ? ' busy' : ''), role: 'status' },
    old && ic('clock'),
    h('span', null, asOf ? 'Updated ' + relativeTime(asOf, now) : 'Not read yet'),
    busy ? h('span', { class: 'spin', 'aria-label': 'Refreshing' }) : onRefresh && iconButton('refresh', { label: 'Refresh now', size: 'sm', onClick: onRefresh }));
  if (old) tooltip(el, 'Past its shelf life. Actions in this block wait for a fresh read.');
  return el;
}

/** aiNote({ text, asOf, onAsk, collapsed }): the AI side note. text may hold **bold** numbers. Collapses to a chip. */
export function aiNote({ text = '', asOf, onAsk, collapsed = false } = {}) {
  const body = h('p', { class: 'ai-t' });
  String(text).split(/(\*\*[^*]+\*\*)/).forEach(part => body.append(/^\*\*/.test(part) ? h('b', null, part.slice(2, -2)) : part));
  const box = h('aside', { class: 'ai-note', 'aria-label': AI_NAME + ' note' });
  const chip = h('button', { type: 'button', class: 'ai-chip', 'aria-expanded': 'false' }, ic('ai'), h('span', null, AI_NAME + ' note'));
  const open = h('div', { class: 'ai-open' },
    h('header', { class: 'ai-h' }, h('span', { class: 'ai-mark' }, ic('ai')), h('b', null, AI_NAME), h('span', { class: 'pill ai' }, 'AI'), asOf && h('span', { class: 'muted' }, relativeTime(asOf)), h('span', { class: 'sp' }),
      iconButton('minus', { label: 'Collapse note', size: 'sm', onClick: () => set(true) })),
    body,
    onAsk && h('button', { type: 'button', class: 'linkish', onClick: onAsk }, 'Ask a follow-up'));
  const set = c => { box.classList.toggle('collapsed', c); chip.setAttribute('aria-expanded', String(!c)); swap(box, c ? chip : open); if (!c) open.querySelector('button')?.focus?.(); };
  chip.addEventListener('click', () => set(false));
  swap(box, collapsed ? chip : open);
  box.classList.toggle('collapsed', collapsed);
  return box;
}

/* ---------- an empty chart shows the last day that loaded (Cole fix 7), never a sentence ---------- */
const emptyDefault = d => d == null || (Array.isArray(d) ? !d.some(v => v != null && +v !== 0) : typeof d === 'object' && Array.isArray(d.hours) ? !d.hours.some(v => v != null && +v !== 0) : false);
const dayBack = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
/** findLastLoaded({ date, back, load, isEmpty }): tries date, then each day before it (up to back days, default 7),
    and answers the first that is not empty. load(date) -> data (async). -> { date, data, tried } or null. */
export async function findLastLoaded({ date, back = 7, load, isEmpty = emptyDefault } = {}) {
  for (let i = 0; i <= back; i++) {
    const d = dayBack(date, i);
    let data = null; try { data = await load(d); } catch { data = null; }
    if (!isEmpty(data)) return { date: d, data, tried: i + 1 };
  }
  return null;
}
/** lastLoadedChart({ date, back, load, isEmpty, render(data, date), dayName(date) }): a skeleton, then the chart of
    the newest day that has data. When that is not the asked day it carries one chip with the day's name (a fact:
    "Nov 27"), not a sentence. Nothing loaded in the whole span: the skeleton stays as a flat, quiet empty plot. */
export function lastLoadedChart(o = {}) {
  const box = h('div', { class: 'llc' }, skeleton('chart'));
  findLastLoaded(o).then(found => {
    if (!found) { box.replaceChildren(h('div', { class: 'llc-flat', 'aria-label': 'No data in the last ' + ((o.back || 7) + 1) + ' days' })); return; }
    const chart = o.render(found.data, found.date);
    const name = o.dayName ? o.dayName(found.date) : found.date;
    box.replaceChildren(...[found.date !== o.date ? h('span', { class: 'pill quiet llc-chip' }, name) : null, chart].filter(Boolean));
    box.dataset.date = found.date;
  });
  return box;
}
