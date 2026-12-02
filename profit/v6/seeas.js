/* See as client (2026-12-01 audit, ISO-6).
   Real mode, the owner only: pick one client login of the brand on screen. The worker (POST /api/clients/preview,
   owner only) answers that login's session; this tab keeps it (config.js preview, sessionStorage) and opens again as
   that client, so every server rule for a client applies exactly: its own brands only, sent reports only, the scrub,
   the client calendar and board. write.js sends nothing while it is on.
   Sample mode keeps the plain flag (no server to ask).
   The way back (profile menu, and the bar on top of every page) drops it and opens the owner's own view. */

import { LS6, SAMPLE } from './config.js';
import { read } from './data.js';
import { write } from './write.js';
import { h, ic, swap, button } from './kit.js';
import { sheet, toast } from './kit/overlay.js';

const ss = () => { try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch { return null; } };
const reload = () => { if (typeof location !== 'undefined') location.reload(); };

/** The client logins of one brand: [{ email, name, readOnly }]. GET /api/clients?act= (the team's read). */
export async function loginsOf(brand) {
  const j = await read('/api/clients?act=' + encodeURIComponent(brand.id), { worker: 'ah', fresh: true });
  return ((j && j.clients) || []).filter(c => c && c.email && (c.brands || []).some(b => (b && b.id) === brand.id))
    .map(c => ({ email: String(c.email), name: c.name ? String(c.name) : '', readOnly: c.read_only === true }));
}

/** Ask the worker for one client login's session and keep it in this tab. -> the stored preview. */
export async function startAs(email, brandSlug) {
  const j = await write('clients.preview', { email });
  if (!j || typeof j.token !== 'string' || !j.token) throw new Error((j && j.error) || 'The server did not answer a session.');
  const keep = { token: j.token, email: String(j.email || email), name: j.name ? String(j.name) : '', exp: +j.exp || 0 };
  const st = ss();
  if (!st) throw new Error('This browser does not keep a tab session.');
  st.setItem(LS6.preview, JSON.stringify(keep));
  st.setItem(LS6.asClient, '1');
  if (brandSlug && typeof location !== 'undefined') location.hash = '#/brand/' + encodeURIComponent(brandSlug) + '/home/index';
  return keep;
}

/** Back to the person's own view: the preview and the flag go, the app opens again. */
export function endAs() {
  const st = ss();
  try { if (st) { st.removeItem(LS6.preview); st.removeItem(LS6.asClient); } } catch {}
  reload();
}

/** The picker: the brand on screen's client logins, one button each. Sample mode: the flag, no picker. */
export async function openSeeAs(brand) {
  if (SAMPLE) { try { ss() && ss().setItem(LS6.asClient, '1'); } catch {} reload(); return; }
  if (!brand) { toast('Open a brand first. See as client opens one client login of that brand.'); return; }
  const list = h('div', { class: 'menu-list', role: 'list', 'aria-busy': 'true' }, h('p', { class: 'muted' }, 'Reading the client logins...'));
  const s = sheet({ title: 'See as client', sub: brand.name + '. Pick a login: you see exactly what it sees, and nothing can be changed.', body: list, width: 440 });
  let rows;
  try { rows = await loginsOf(brand); }
  catch (e) { list.removeAttribute('aria-busy'); swap(list, h('p', { class: 'muted' }, 'Could not read the client logins. ' + ((e && e.message) || ''))); return; }
  list.removeAttribute('aria-busy');
  if (!rows.length) { swap(list, h('p', { class: 'muted' }, 'No client login for ' + brand.name + ' yet. Invite one in Agency > Clients.')); return; }
  swap(list, ...rows.map(r => {
    const b = h('button', { type: 'button', class: 'menu-i', role: 'listitem' }, ic('users'),
      h('span', null, h('b', null, r.name || r.email), r.name ? h('small', { class: 'muted' }, ' ' + r.email) : null, r.readOnly ? h('small', { class: 'muted' }, ' · look and approve') : null));
    b.addEventListener('click', async () => {
      b.disabled = true;
      try { await startAs(r.email, brand.slug); s && s.close && s.close(); reload(); }
      catch (e) { b.disabled = false; toast('Could not open the client view: ' + ((e && e.message) || 'try again'), { tone: 'bad' }); }
    });
    return b;
  }));
}

/** The bar on top of every page while seeing as a client: who, and the way back. null when not on. */
export function asBar(session) {
  const s = session || {};
  if (!s.asClient || s.realRole === 'client' && !s.preview) return null;
  const who = s.preview ? (s.preview.name || s.preview.email) : null;
  const back = button('Back to your own view', { size: 'sm', kind: 'ghost', icon: 'users', onClick: () => endAs() });
  return h('div', { class: 'as-bar', role: 'status' }, ic('lock'),
    h('span', null, who ? `Seeing this as ${who}, a client login. Nothing can be changed here.` : 'Seeing the client view. Nothing can be changed here.'), back);
}
