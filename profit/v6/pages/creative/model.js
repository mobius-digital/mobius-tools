/* Creative > Production: the pure parts (no DOM, no network), so node tests can run them.
     COLS, columnOf(card)        the five columns people read (Scheduled sits in Ready with a mark; Off is not drawn)
     counts, FILTERS, shown      the chips: In review and Ready count their columns, Late is the server's flag, Old = isStale
     dueThisWeek                 "Due this week N of M ready"
     canWrite(session)           false for a client, See as client and a read only viewer
     clientLists(answer)         the client's Needs you and Coming up, with no owner names
     briefLines(html)            the brief's own html read as plain lines (never drawn as html)
     createLoad({ ... })         the Load sheet's state: picks, the body, Check then Load (a changed body resets) */

import { can } from '../../session.js';

export const COLS = Object.freeze([
  { id: 'brief', label: 'Brief', has: ['brief'] },
  { id: 'making', label: 'Making', has: ['making'] },
  { id: 'review', label: 'In review', has: ['review'] },
  { id: 'ready', label: 'Ready', has: ['ready', 'scheduled'] },
  { id: 'live', label: 'Live', has: ['live'] },
]);
/* the stages a person may move a card to by hand. Scheduled, Live and Off follow Meta by themselves. */
export const MOVES = Object.freeze([['brief', 'Brief'], ['making', 'Making'], ['review', 'In review'], ['ready', 'Ready']]);
const DONE = ['live', 'off'];

/** The column a card sits in, or null (Off is not drawn). */
export const columnOf = c => (COLS.find(col => col.has.includes(c && c.board)) || {}).id || null;
/** Late is the server's own flag; a live or ended card is never late. */
export const isLate = c => !!(c && c.late) && !DONE.includes(c.board);
export const needsClient = c => !!(c && c.needs_client) && !DONE.includes(c.board);
export const readyToLoad = c => !!c && c.board === 'ready';

/** The cards in each column, sorted by date then number. */
export function boardColumns(cards = []) {
  return COLS.map(col => ({
    ...col,
    cards: cards.filter(c => col.has.includes(c.board))
      .sort((a, b) => String(a.due || a.launch_on || '9').localeCompare(String(b.due || b.launch_on || '9')) || (+b.num || 0) - (+a.num || 0)),
  }));
}

/* The chips count the same cards the columns hold (audit 2026-12-06: "Needs review 0" sat beside a Review column
   with a card in it). Old is the one chip that is not a column: cards nobody closed (isStale), drawn only when some. */
export const FILTERS = Object.freeze([
  { id: 'needs', label: 'In review', test: c => columnOf(c) === 'review' },
  { id: 'ready', label: 'Ready', test: c => columnOf(c) === 'ready' },
  { id: 'late', label: 'Late', test: isLate },
  { id: 'stale', label: 'Old, close them', test: (c, today) => isStale(c, today), hideZero: true },
]);

export const LIVE_AHEAD_DAYS = 60;
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** The day a card's title says it went live, e.g. "BF stills, live Wed Nov 4" -> '2026-11-04' (the latest such day
    this year, or last year when this year's would be more than LIVE_AHEAD_DAYS ahead), or ''. A day still ahead is not old. */
export function titleLiveDay(title, today) {
  const m = /\blive\b[^0-9]{0,24}?\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/i.exec(String(title || ''));
  if (!m || !today) return '';
  const mo = MON.indexOf(m[1].toLowerCase()) + 1, d = +m[2];
  if (!mo || d < 1 || d > 31) return '';
  const y = +String(today).slice(0, 4), pad = n => String(n).padStart(2, '0');
  const iso = `${y}-${pad(mo)}-${pad(d)}`;
  /* the nearest year: a date a little ahead stays ahead (later this month, or January seen in late December) and is
     not old; only a date months ahead is last year's */
  const gap = daysBetween(today, iso);
  if (gap > LIVE_AHEAD_DAYS) return `${y - 1}-${pad(mo)}-${pad(d)}`;
  if (gap < -(365 - LIVE_AHEAD_DAYS)) return `${y + 1}-${pad(mo)}-${pad(d)}`;
  return iso;
}
export const STALE_DAYS = 30;
/** A card nobody closed: still on the board (not Scheduled, Live or Off), no due date, and either its title says it
    went live more than 2 days ago or it has not moved in STALE_DAYS days. Marked and given its own chip, never hidden. */
export function isStale(c, today) {
  if (!c || !today || DONE.includes(c.board) || c.board === 'scheduled' || c.due) return false;
  const said = titleLiveDay(c.title, today);
  if (said && daysBetween(said, today) > 2) return true;
  return !!c.since && daysBetween(String(c.since).slice(0, 10), today) > STALE_DAYS;
}
/** Why a card reads as old, in words, or ''. */
export function staleWhy(c, today) {
  if (!isStale(c, today)) return '';
  const said = titleLiveDay(c.title, today);
  if (said && daysBetween(said, today) > 2) return 'The title says live ' + MONTH_NAME[+said.slice(5, 7) - 1] + ' ' + +said.slice(8, 10) + ', but the card never moved to Live. Close it or move it.';
  return 'No due date and no move in ' + daysBetween(String(c.since).slice(0, 10), today) + ' days. Close it or give it a date.';
}
const MONTH_NAME = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The chip counts (today: for Old). */
export function counts(cards = [], today = '') {
  return Object.fromEntries(FILTERS.map(f => [f.id, cards.filter(c => f.test(c, today)).length]));
}
/** The cards on screen: a chip filter (or none) and the Mine chip (the card's owner is this person). */
export function shown(cards = [], { filter = null, mine = false, me = '', today = '' } = {}) {
  const f = FILTERS.find(x => x.id === filter);
  /* first names (2026-12-18): the sign-in gives "Ahsan", the card says "Ahsan Abidi"; Cole's cards say "Cole" or "Cole Wetzler" */
  const first = v => String(v || '').trim().split(/\s+/)[0].toLowerCase();
  const name = first(me);
  return cards.filter(c => (!f || f.test(c, today)) && (!mine || (!!name && first(c.assignee || c.owner) === name)));
}

const at = d => Date.parse(String(d).slice(0, 10) + 'T12:00:00Z');
const ymd = t => new Date(t).toISOString().slice(0, 10);
/** Monday to Sunday around a day. */
export function weekOf(today) {
  const t = at(today), dow = (new Date(t).getUTCDay() + 6) % 7;
  return [ymd(t - dow * 864e5), ymd(t + (6 - dow) * 864e5)];
}
/** Cards due this week, and how many are ready (Ready, Scheduled or Live). */
export function dueThisWeek(cards = [], today) {
  const [a, b] = weekOf(today);
  const due = cards.filter(c => c.board !== 'off' && c.due && c.due >= a && c.due <= b);
  return { done: due.filter(c => ['ready', 'scheduled', 'live'].includes(c.board)).length, total: due.length, from: a, to: b };
}
export const daysBetween = (a, b) => (a && b ? Math.round((at(b) - at(a)) / 864e5) : null);

/** True when this person may change things here. Clients, See as client and read only viewers get no write button. */
export function canWrite(s) {
  return can(s);
}

const STAGE = { brief: 'Idea', making: 'Making', review: 'Making', ready: 'Ready', scheduled: 'Ready', live: 'Live' };
/** The client's two lists from either answer of GET /api/production (a client login gets needs and coming; the
    team's answer is the whole board). Only plain card fields: no owner, no notes count, no team words. */
export function clientLists(b) {
  if (!b) return { needs: [], coming: [] };
  const row = c => ({ id: c.id, num: c.num, title: c.title, format: c.format || '', thumb: c.thumb || null, art: c.art || null, launch: c.launch_on || c.launch || '' });
  if (!Array.isArray(b.cards)) {
    return {
      needs: (b.needs || []).map(c => ({ ...row(c), what: c.what || c.needs_client || '', due: c.due || '' })),
      coming: (b.coming || []).map(c => ({ ...row(c), stage: c.stage || STAGE[c.board] || '' })),
    };
  }
  const open = b.cards.filter(c => STAGE[c.board]);
  return {
    needs: open.filter(c => c.needs_client).map(c => ({ ...row(c), what: c.needs_client, due: c.client_due || c.due || '' })),
    coming: open.filter(c => !c.needs_client).map(c => ({ ...row(c), stage: STAGE[c.board] }))
      .sort((a, z) => (a.stage === 'Live') - (z.stage === 'Live') || String(a.launch || '9').localeCompare(String(z.launch || '9'))),
  };
}

/* ---------- the brief, as plain lines ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };
const plain = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&(#?\w+);/g, (m, k) => (k in ENT ? ENT[k] : /^#\d+$/.test(k) ? String.fromCharCode(+k.slice(1)) : m)).replace(/\s+/g, ' ').trim();
/** briefLines('<p><strong>Offer:</strong> Buy one</p>') -> [{ label: 'Offer', text: 'Buy one' }]. At most 14 lines. */
export function briefLines(html) {
  if (!html) return [];
  const out = [];
  let label = '';
  const re = /<(h[1-6]|p|li|div)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(String(html)))) {
    const tag = m[1].toLowerCase(), inner = m[2], t = plain(inner);
    if (!t) continue;
    const bold = /^\s*<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>\s*([\s\S]*)$/i.exec(inner);
    if (/^h[1-6]$/.test(tag) || (bold && !plain(bold[3]))) { label = t.replace(/:$/, ''); continue; }
    if (bold && plain(bold[3])) { out.push({ label: plain(bold[2]).replace(/:$/, ''), text: plain(bold[3]) }); label = ''; continue; }
    const kv = /^([A-Z][A-Za-z' ]{2,28}):\s+(.+)$/.exec(t);
    if (kv && !label) out.push({ label: kv[1], text: kv[2] });
    else out.push({ label, text: t });
    if (tag !== 'li') label = '';
  }
  return out.slice(0, 14);
}
export const lineOf = (lines, re) => (lines.find(l => re.test(l.label)) || {}).text || '';

/** What the client can answer on a waiting card: 'ads' (one ad at a time), 'idea' (the idea itself, no ads yet) or null. */
export function reviewKind(need, sheet) {
  if (!sheet) return null;
  if ((sheet.ads || []).length) return 'ads';
  const what = (need && need.what) || (sheet.card && sheet.card.needs_client) || '';
  return what === 'idea' ? 'idea' : null;
}
/** The client's answer: one ad (file_id) or the whole idea (no file_id). Changes carry the words. */
export function decideBody({ id, fileId = null, ok, note = '' }) {
  return { id, ...(fileId ? { file_id: fileId } : {}), ok: !!ok, reset: false, body: ok ? '' : String(note || '') };
}

const AD_STATE = { approved: ['good', 'Approved'], changes: ['warn', 'Changes asked'], review: ['quiet', 'To review'] };
export const adState = a => AD_STATE[a && a.status] || AD_STATE.review;
/** The file to show for an ad: its newest version. */
export const fileOf = (sheet, ad) => ((sheet && sheet.files) || []).find(f => f.id === (ad && ad.file_id)) || null;

/* ---------- Load into Meta ---------- */
export const MAX_GO = 12;
export const CTAS = Object.freeze([['SHOP_NOW', 'Shop now'], ['LEARN_MORE', 'Learn more'], ['ORDER_NOW', 'Order now'], ['BUY_NOW', 'Buy now'], ['GET_OFFER', 'Get offer'], ['SIGN_UP', 'Sign up'], ['SUBSCRIBE', 'Subscribe'], ['CONTACT_US', 'Contact us'], ['SEE_MORE', 'See more'], ['NO_BUTTON', 'No button']]);
export const MISSING_SAY = Object.freeze({ headline: 'No headline in the brief', primary_text: 'No primary text in the brief', cards: 'A carousel needs 2 to 10 cards', video: 'A carousel takes pictures, not video' });
export const canTick = a => !!a && !(a.missing || []).length;

/** The Load sheet's state for one prep answer. send(name, body) is the page's write door.
    Check runs launch.preview with the body; Load runs launch.create only when the body is the one checked,
    otherwise it resets to Check. -> { picked, tick, setAdset, setCta, setName, setLink, body, step, check, load, reset } */
export function createLoad({ act, cardId, prep, send }) {
  const P = prep || {};
  const ads = P.ads || [];
  const st = {
    adset: P.suggested || ((P.adsets || [])[0] || {}).id || '',
    cta: P.cta || 'SHOP_NOW',
    picked: new Set(ads.filter(canTick).slice(0, MAX_GO).map(a => a.file_id)),
    names: Object.fromEntries(ads.map(a => [a.file_id, a.name || ''])),
    links: Object.fromEntries(ads.map(a => [a.file_id, (a.link && a.link.value) || ''])),
    checked: null, dry: null, result: null, creating: false,
  };
  const LOCKED = 'Loading into Meta now. Wait for it to finish.';
  const L = {
    get state() { return st; },
    get picked() { return st.picked; },
    /** true while launch.create runs: every change is refused until it answers */
    get creating() { return st.creating; },
    reset() { st.checked = null; st.dry = null; },
    /** -> null, or the reason the tick was refused */
    tick(id, on) {
      if (st.creating) return LOCKED;
      const a = ads.find(x => x.file_id === id);
      if (!a) return 'No such ad';
      if (on && !canTick(a)) return (a.missing || []).map(k => MISSING_SAY[k] || k).join('; ');
      if (on && !st.picked.has(id) && st.picked.size >= MAX_GO) return `Up to ${MAX_GO} ads in one go.`;
      if (on) st.picked.add(id); else st.picked.delete(id);
      L.reset();
      return null;
    },
    setAdset(id) { if (st.creating) return LOCKED; st.adset = id; L.reset(); return null; },
    /** A new prep answer for the ad set picked: a link that came from the ad set (or was empty) and was not typed over
        takes the new ad set's link; the ad set line follows. -> P */
    applyPrep(q) {
      if (st.creating) return P;
      for (const a of (q && q.ads) || []) {
        const old = ads.find(x => x.file_id === a.file_id);
        if (!old) continue;
        const src = (old.link && old.link.source) || 'none';
        if ((src === 'set' || src === 'none') && st.links[a.file_id] === ((old.link && old.link.value) || '')) st.links[a.file_id] = (a.link && a.link.value) || '';
        old.link = a.link;
      }
      if (q && q.set) P.set = q.set;
      L.reset();
      return P;
    },
    setCta(v) { if (st.creating) return LOCKED; st.cta = v; L.reset(); return null; },
    setName(id, v) { if (st.creating) return LOCKED; st.names[id] = v; L.reset(); return null; },
    setLink(id, v) { if (st.creating) return LOCKED; st.links[id] = v; L.reset(); return null; },
    body() {
      return { act, card_id: cardId, adset: st.adset, cta: st.cta,
        ads: ads.filter(a => st.picked.has(a.file_id)).map(a => ({ file_id: a.file_id, name: st.names[a.file_id], link: st.links[a.file_id] })) };
    },
    /** 'check' or 'load' (the button the sheet shows) */
    step() { return st.checked && st.checked === JSON.stringify(L.body()) ? 'load' : 'check'; },
    /** null when the body may be sent, else the reason */
    refusal() {
      const b = L.body();
      if (P.can === false) return 'Our Meta login cannot change this ad account.';
      if (!b.adset) return 'Pick an ad set.';
      if (!b.ads.length) return 'Tick at least one ad.';
      if (b.ads.length > MAX_GO) return `Up to ${MAX_GO} ads in one go.`;
      const held = b.ads.map(x => ads.find(a => a.file_id === x.file_id)).filter(a => !canTick(a));
      if (held.length) return 'An ad with no headline or text cannot be loaded.';
      return null;
    },
    async check() {
      const why = L.refusal();
      if (why) throw new Error(why);
      const b = L.body();
      const r = await send('launch.preview', b);
      st.checked = JSON.stringify(b); st.dry = r;
      return r;
    },
    async load() {
      const why = L.refusal();
      if (why) throw new Error(why);
      if (L.step() !== 'load') { L.reset(); throw new Error('Something changed since the check. Check again first.'); }
      if (st.dry && Array.isArray(st.dry.rows) && !st.dry.rows.some(x => x.ok)) throw new Error('Every ad would fail. Fix the brief first.');
      if (st.creating) throw new Error(LOCKED);
      st.creating = true;
      try { const r = await send('launch.create', L.body()); st.result = r; return r; }
      finally { st.creating = false; }
    },
  };
  return L;
}

/** What the create answer says about the card: 'live', 'held' (with the server's why) or null. */
export function cardOutcome(r) {
  const c = r && r.card;
  if (!c) return { to: null, why: null };
  if (c.to === 'live') return { to: 'live', why: null };
  if (c.held) return { to: 'held', why: c.why || 'Some approved ads are not in Meta yet, so the card stays in Ready.' };
  if (c.error) return { to: 'error', why: 'The ads are in Meta but the card did not move: ' + c.error };
  return { to: c.to || null, why: null };
}
