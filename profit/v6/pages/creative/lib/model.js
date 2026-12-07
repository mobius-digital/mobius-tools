/* Creative > Library: the pure parts (no DOM, no network), so node tests can run them.
     STUDIO                      the source word the server stores for a look made in Studio (config.js STUDIO_SOURCE)
     PHOTO_CAP, REF_CAP          the server's own caps: 400 photos a read, the newest 200 references
     assetQuery(act, filters)    GET /api/assets with the filters the server takes (q, people, setting, source), in order
                                 + kind (photos by default: finished ads stay out of Photos) and offset (the next page)
     morePhotos(shown, last, total)  true when photos wait past the ones shown (the Show more button)
     peopleFilter(id)            the People chip -> { people, source }
     countRow(answer, now)       the five figures over the grid (Photos, Added in the last 30 days, With people,
                                 Waiting for tags, Made in Studio), each with what it covers
     capLine(n, cap, what)       "Showing the newest 400" once a read reached its cap, else null
     photoSrc(base, act, x)      the picture address, or null (no picture kept yet)
     refFace(item)               a reference tile's picture, or its site and title when it has none
     withSaved(items, answer)    the list after a save: the new item first, never a second tile for the same one
     saveRef({ ... })            inspo.save { act, url, note }, then a fresh read; "already" keeps the list as it was
     saveNote({ ... })           inspo.note { id, note }, then a fresh read
     MADE_CAP, STAGE_WORD        Made by us: the server's cap (the newest 400 files) and each Production column in words
     madeAt(s)                   a file's upload time as ISO (D1 stores "2026-12-05 14:10:00", which is UTC)
     metaWord(meta)              "Live in Meta" / "Paused in Meta" / "In Meta", or null when it never went in
     madeMatches(x, q)           the search over file name, card number and title, ad and who uploaded it
     cardHref(slug, id)          the card in Production (#/brand/<slug>/creative/production?card=<id>) */

import { STUDIO_SOURCE } from '../../../config.js';

export const STUDIO = STUDIO_SOURCE;
export const PHOTO_CAP = 400;
export const REF_CAP = 200;
const DAY = 864e5;

export const PEOPLE = Object.freeze([
  { id: 'all', label: 'Everything' },
  { id: 'yes', label: 'With people' },
  { id: 'no', label: 'No people' },
  { id: 'studio', label: 'Made in Studio' },
]);
/** The People chip as the server's params. */
export function peopleFilter(id) {
  if (id === 'yes' || id === 'no') return { people: id, source: '' };
  if (id === 'studio') return { people: '', source: STUDIO };
  return { people: '', source: '' };
}

/** True when this library has looks made in Studio (the Made in Studio chip is drawn only then). */
export const hasLooks = answer => !!answer && (+answer.looks > 0 || (Array.isArray(answer.items) && answer.items.some(x => x && x.source === STUDIO)));
/** The People chip to start with: the one saved last time when it is a real chip, and Made in Studio only for a brand
    that has looks (a saved Made in Studio never carries over to a brand with none). */
export function peopleStart(saved, answer) {
  if (!PEOPLE.some(p => p.id === saved)) return 'all';
  if (saved === 'studio' && !hasLooks(answer)) return 'all';
  return saved;
}
/** A filtered read older than the page's base read is read again fresh (a kept copy from before "Read again"). */
export const olderThan = (asOf, base) => asOf != null && base != null && +new Date(asOf) < +new Date(base);
/** A link the page may draw as href: http or https only, checked with the URL parser. -> the link or null */
export function safeHref(u) {
  const s = String(u || '').trim();
  if (!s) return null;
  try { const x = new URL(s); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
}

/** The read for the photos with the filters the server takes. Empty filters are left out; the order is fixed. */
export function assetQuery(act, { q = '', people = 'all', setting = '', kind = 'photos', offset = 0 } = {}) {
  const p = new URLSearchParams();
  p.set('act', String(act || ''));
  const words = String(q || '').trim().replace(/\s+/g, ' ');
  if (words) p.set('q', words);
  const f = peopleFilter(people);
  if (f.people) p.set('people', f.people);
  if (setting) p.set('setting', String(setting));
  if (f.source) p.set('source', f.source);
  p.set('limit', String(PHOTO_CAP));
  /* kind: photos (finished ads in the folder left out, audit 2026-12-06), ads (only those), all; offset: the next page */
  if (kind === 'photos' || kind === 'ads') p.set('kind', kind);
  if (+offset > 0) p.set('offset', String(Math.floor(+offset)));
  return '/api/assets?' + p.toString();
}

const when = s => { const t = Date.parse(String(s || '')); return isFinite(t) ? t : null; };
/** The five figures over the grid. Photos and Waiting for tags count the whole library (the server's counts); the
    other three can only count what this read brought back, so each says "Of the newest N" when the read was capped. */
export function countRow(answer, now = Date.now()) {
  const a = answer || {};
  const c = a.counts || {};
  const items = Array.isArray(a.items) ? a.items : [];
  const has = Object.keys(c).length > 0 || items.length > 0;
  /* finished ads in the folder (the server's ads count) are not photos */
  const total = Math.max(0, (+c.tagged || 0) + (+c.new || 0) - (+a.ads || 0));
  const capped = items.length >= PHOTO_CAP;
  const of = capped ? 'Of the newest ' + items.length : 'In the library';
  const added = items.filter(x => { const t = when(x.modified); return t != null && now - t <= 30 * DAY && t <= now + DAY; }).length;
  return [
    { id: 'photos', label: 'Photos', value: has ? total : null, note: 'In the library' },
    { id: 'added', label: 'Added in last 30 days', value: has ? added : null, note: capped ? of : 'By the date in the folder' },
    { id: 'people', label: 'With people', value: has ? items.filter(x => +x.people > 0).length : null, note: of },
    { id: 'waiting', label: 'Waiting for tags', value: has ? (+c.new || 0) : null, note: 'Tagged a few each hour' },
    { id: 'studio', label: 'Made in Studio', value: has ? (a.looks != null ? +a.looks || 0 : items.filter(x => x.source === STUDIO).length) : null, note: 'Looks made in Studio' },
  ];
}

/** True when more photos wait past the ones shown: with a library total (no filter), fewer shown than it holds; with a
    filter (no total), the last page came back full. The server's answer wins over a cached total: a short page, or a
    page that added nothing new, means the end (the button never sticks on a total that is minutes old). */
export function morePhotos(shown, lastPage, total = null, added = null) {
  if (added === 0 || lastPage < PHOTO_CAP) return false;
  if (total != null && isFinite(total)) return shown < total;
  return true;
}

/** The line under a grid that reached the server's cap. */
export function capLine(n, cap) {
  return n >= cap ? 'Showing the newest ' + cap : null;
}

/** The setting chips: the server's list, most photos first, at most six, empty settings left out. */
export function settingChips(settings = []) {
  return (Array.isArray(settings) ? settings : []).filter(s => s && s.setting).slice(0, 6).map(s => ({ id: s.setting, label: s.setting[0].toUpperCase() + s.setting.slice(1), n: +s.n || 0 }));
}

/** The picture address for a photo, or null when the server has not kept a picture for it yet. */
export function photoSrc(base, act, x) {
  if (!x || !x.thumb_key || !x.file_id || !base) return null;
  return String(base).replace(/\/+$/, '') + '/assets-img/' + encodeURIComponent(act) + '/' + encodeURIComponent(x.file_id);
}

const isUrl = u => { try { const x = new URL(String(u)); return x.protocol === 'https:' || x.protocol === 'http:'; } catch { return false; } };
const hostOf = u => { try { return new URL(String(u)).hostname.replace(/^www\./, ''); } catch { return ''; } };
/** A reference tile's face: its picture, else its site and title in words. */
export function refFace(item) {
  const it = item || {};
  const site = it.site || hostOf(it.url) || '';
  const title = it.title || site || 'A saved ad';
  return { src: isUrl(it.image) ? it.image : null, site, title };
}
/** The person who saved it, in words. */
export const savedBy = by => { const s = String(by || '').trim(); if (!s) return 'Someone'; const n = s.split('@')[0]; return n ? n[0].toUpperCase() + n.slice(1) : s; };

/** The list after a save answer: a new item goes first; an item already on the list is not added twice. */
export function withSaved(items = [], answer = {}) {
  const it = answer && answer.item;
  if (!it || !it.id) return items.slice();
  if (items.some(x => x.id === it.id)) return items.slice();
  return [it, ...items];
}

/** Checks a link before anything is sent. -> the words to show, or null when it can go. */
export function linkProblem(url) {
  const u = String(url || '').trim();
  if (!u) return 'Paste a link first.';
  if (!isUrl(u)) return 'That is not a link. It starts with https://';
  return null;
}

/** Save a reference: one inspo.save, then a fresh read. send(name, body) and reread({ fresh }) are passed in.
    -> { item, already, items } */
export async function saveRef({ act, url, note = '', send, reread }) {
  const u = String(url || '').trim();
  const bad = linkProblem(u);
  if (bad) throw new Error(bad);
  const r = await send('inspo.save', { act, url: u, note: String(note || '').trim() });
  const fresh = await reread({ fresh: true });
  const items = (fresh && Array.isArray(fresh.items)) ? fresh.items : [];
  return { item: (r && r.item) || null, already: !!(r && r.already), items: r && r.already ? items : withSaved(items, r) };
}
/** Change a reference's note: one inspo.note, then a fresh read. -> the new list */
export async function saveNote({ id, note = '', send, reread }) {
  await send('inspo.note', { id, note: String(note || '').trim() });
  const fresh = await reread({ fresh: true });
  return (fresh && Array.isArray(fresh.items)) ? fresh.items : [];
}

/** A day as "Nov 21" (or "Nov 21, 2025" in another year). */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dayLabel(s, now = Date.now()) {
  const t = when(s);
  if (t == null) return '';
  const d = new Date(t), y = new Date(now).getUTCFullYear();
  return MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + (d.getUTCFullYear() !== y ? ', ' + d.getUTCFullYear() : '');
}

/** The page's data and the order rules between Read again and the two writes, with no DOM so the tests drive it.
    first: { photos, refs, link }; readAll({ fresh }) -> the same shape; readRefs({ fresh }) -> { items };
    send(name, body) the page's write door.
      reread()        always applies photos and the folder link; applies the reference list only when no write landed
                      while it ran (that write's own list is newer). -> { refsApplied }
      save(o)         inspo.save then a fresh list; always applies its own list, marks the new tile, opens Reference ads
      note(o)         inspo.note then a fresh list; always applies its own list
    The write counter moves only when a write lands, so a save that fails never makes a Read again drop its list. */
export function createFlow({ act, first = {}, view = 'photos', readAll, readRefs, send }) {
  const S = { photos: first.photos, refs: first.refs, link: first.link, view, newId: null };
  let writes = 0;
  const setRefs = items => { S.refs = { ...(S.refs || {}), data: { ...((S.refs && S.refs.data) || {}), items }, error: null, asOf: Date.now() }; writes++; };
  return {
    state: S,
    get writes() { return writes; },
    async reread() {
      const mark = writes;
      const d = await readAll({ fresh: true });
      S.photos = d.photos; S.link = d.link;
      const refsApplied = mark === writes;
      if (refsApplied) S.refs = d.refs;
      return { refsApplied };
    },
    async save({ url, note = '' }) {
      const r = await saveRef({ act, url, note, send, reread: readRefs });
      setRefs(r.items);
      S.newId = (r.item && r.item.id) || null;
      S.view = 'refs';
      return r;
    },
    async note({ id, note = '' }) {
      const list = await saveNote({ id, note, send, reread: readRefs });
      setRefs(list);
      return list;
    },
  };
}

/* ---------- Made by us: every finished file on the brand's Production cards ---------- */
export const MADE_CAP = 400;
export const STAGE_WORD = Object.freeze({ brief: 'Brief', making: 'Making', review: 'Review', ready: 'Ready', scheduled: 'Scheduled', live: 'Live', off: 'Off' });
/** A file's upload time as ISO. D1 writes datetime('now') as "YYYY-MM-DD HH:MM:SS" in UTC with no zone. */
export function madeAt(s) {
  const v = String(s || '').trim();
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(v) ? v.replace(' ', 'T') + 'Z' : v;
}
/** Whether the file went into Meta, in words (the status the launch check read last). */
export function metaWord(meta) {
  const s = meta && meta.state;
  return s === 'on' ? 'Live in Meta' : s === 'paused' ? 'Paused in Meta' : s === 'in' ? 'In Meta' : null;
}
/** The search box over Made by us: every word must be found in the file name, the card number or title, the ad or who uploaded it. */
export function madeMatches(x, q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [x && x.name, x && x.num, x && x.num ? '#' + x.num : '', x && x.title, x && x.ad, x && x.by, x && x.meta && x.meta.ad_name].join(' ').toLowerCase();
  return words.every(w => hay.includes(w));
}
/** The card in Production, in this app. */
export const cardHref = (slug, id) => '#/brand/' + encodeURIComponent(slug || '') + '/creative/production?card=' + encodeURIComponent(id || '');
