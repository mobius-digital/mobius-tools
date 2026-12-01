/* Notes, the pure parts (no DOM, no network): what a note carries, the body the write sends, who may see which note,
   and the inbox's groups. The worker (account-health notes.js) holds the same rules for real; the sample world and the
   tests use these. */

import { lineOf } from '../../menu.js';
import { APP_VERSION } from '../../config.js';

export const STATUSES = ['new', 'fixing', 'fixed', 'wont_fix'];
export const STATUS_WORD = { new: 'New', fixing: 'Fixing', fixed: 'Fixed', wont_fix: "Won't fix" };
export const STATUS_TONE = { new: 'brand', fixing: 'warn', fixed: 'good', wont_fix: 'quiet' };
export const MAX_TEXT = 4000;
/* The only keys a note body carries. Who sent it, the role and the time are the server's (from the session), never
   the browser's: a client login sending any other key is refused by the worker. */
export const BODY_KEYS = ['act', 'page', 'page_label', 'text', 'shot', 'version', 'viewport'];

/** "Ads > Meta" from a route. */
export function pageLabel(route) {
  if (!route) return 'Unknown page';
  const line = lineOf(route.line);
  if (!line) return String(route.line || 'Unknown page');
  const tab = line.tabs.find(t => t.id === route.tab);
  return tab && line.tabs.length > 1 ? `${line.label} > ${tab.label}` : line.label;
}
/** The address without the page's own state after "?". */
const pageOf = hash => String(hash || '').split('?')[0] || '#/';

/** What the app knows when the sheet opens: the page, the brand, who and when, the build and the screen. */
export function noteContext({ route, session, hash, now = Date.now(), viewport = '' } = {}) {
  const s = session || {};
  const brand = s.brand || null;
  return {
    page: pageOf(hash), page_label: pageLabel(route), act: brand ? brand.id : null, brand_name: brand ? brand.name : null,
    role: s.role || 'team', user: (s.me && (s.me.name || s.me.email)) || '', email: (s.me && s.me.email) || '',
    at: new Date(now).toISOString(), version: APP_VERSION, viewport,
  };
}

/** The body for write('notes.send'). A client must be on its brand; the team may send from an agency page (no act). */
export function noteBody(ctx, text, shot) {
  const t = String(text || '').trim();
  if (!t) return { error: 'Write what should change first.' };
  if (t.length > MAX_TEXT) return { error: `Keep a note under ${MAX_TEXT} characters.` };
  if (ctx.role === 'client' && !ctx.act) return { error: 'Pick your brand first.' };
  const b = { page: ctx.page, page_label: ctx.page_label, text: t, version: ctx.version, viewport: ctx.viewport };
  if (ctx.act) b.act = ctx.act;
  if (shot) b.shot = shot;
  return { body: b };
}

/** Who may see a note: the team sees every note on its brands (and agency-wide ones); a client only the notes it sent
    on its own brands. `brands` = the session's brands (ids). */
export function canSee(note, { role, email, brands = [] } = {}) {
  if (!note) return false;
  if (role !== 'client') return !note.act_id || !brands.length || brands.includes(note.act_id) || role === 'owner';
  return !!note.act_id && brands.includes(note.act_id) && String(note.email || '').toLowerCase() === String(email || '').toLowerCase();
}
/** A client's view of a note: no team fields, no other sender. */
export const clientView = n => ({ id: n.id, act_id: n.act_id, page_label: n.page_label, text: n.text, status: n.status, status_word: STATUS_WORD[n.status] || n.status, reply: n.reply || null, created_at: n.created_at, status_at: n.status_at || null, has_shot: !!n.has_shot });
export function visibleNotes(notes, who) {
  const list = (notes || []).filter(n => canSee(n, who));
  return who && who.role === 'client' ? list.map(clientView) : list;
}

/** Central date of an ISO time. */
export const centralDay = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

/** The inbox: filter by view ('today' | 'open' | 'all'), then one group per page, pages with a client note first,
    then the most notes. Counts per status for the head. */
export function inbox(notes, { view = 'today', today, act } = {}) {
  const pick = (notes || []).filter(n => (view === 'today' ? centralDay(n.created_at) === today : view === 'open' ? ['new', 'fixing'].includes(n.status) : true) && (!act || n.act_id === act));
  const counts = Object.fromEntries(STATUSES.map(s => [s, pick.filter(n => n.status === s).length]));
  const by = new Map();
  for (const n of [...pick].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))) {
    const k = n.page_label || n.page_key || 'Unknown page';
    if (!by.has(k)) by.set(k, { label: k, notes: [] });
    by.get(k).notes.push(n);
  }
  const groups = [...by.values()].sort((a, b) => (b.notes.some(n => n.role === 'client') - a.notes.some(n => n.role === 'client')) || (b.notes.length - a.notes.length) || a.label.localeCompare(b.label));
  return { groups, counts, total: pick.length };
}

/** "Sam Rivera · Client · Northlake Golf" */
export const whoLine = n => [n.name, n.role === 'client' ? 'Client' : n.role === 'owner' ? 'Owner' : 'Team', n.brand_name || (n.act_id ? null : 'Agency')].filter(Boolean).join(' · ');

/** Minutes until 9pm Central from now (0 once it has passed today): the sheet says when the fix run reads the note. */
export function nightLine(now = Date.now()) {
  const h = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }).format(new Date(now)) % 24;
  return h < 21 ? 'Tonight at 9pm Central we read every note and fix what we can overnight.' : 'Tonight\'s notes are already with the fix run; this one goes in tomorrow at 9pm Central.';
}
