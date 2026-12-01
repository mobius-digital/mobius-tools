/* Boot: read the session, fill session.js, mount the shell, start the router.
   No token and not sample mode: a plain sign in notice pointing at v5 (v6 has no sign in page yet).
   v6 is a PREVIEW: in real mode only the owner opens it; anyone else gets a short note and a link to v5.
   Sample mode (?sample=1, &as=team, &as=client): fixtures only, no network call at all. */

import { APP_NAME, SAMPLE, SAMPLE_ROLE, LS, LS6, V5, token } from './config.js';
import { read, fixture, setUser, wipeSaved } from './data.js';
import { setSession, session, onSession } from './session.js';
import { menuFor, checkPeak } from './menu.js';
import * as router from './router.js';

const app = document.getElementById('app');
const hideLoader = () => { const l = document.getElementById('lx-load'); if (l) l.remove(); };
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
document.title = APP_NAME;

/** A centered note with one link: sign in, the preview gate, or a failed boot. */
function note(title, text, link) {
  hideLoader();
  const box = document.createElement('div');
  box.className = 'gate';
  const card = document.createElement('div');
  card.className = 'gate-card';
  const h = document.createElement('h1'); h.textContent = title;
  const p = document.createElement('p'); p.textContent = text;
  card.append(h, p);
  if (link) { const a = document.createElement('a'); a.className = 'btn primary'; a.href = link.href; a.textContent = link.label; card.append(a); }
  box.append(card);
  app.replaceChildren(box);
}

async function boot() {
  let me, brands, settings = {};
  if (SAMPLE) {
    const [m, b, s] = await Promise.all([fixture('me'), fixture('brands'), fixture('settings')]);
    me = { ...m, role: SAMPLE_ROLE };
    if (SAMPLE_ROLE === 'client') me.client = { name: me.name, brands: [{ id: b.brands[0].id, name: b.brands[0].name }] };
    brands = SAMPLE_ROLE === 'client' ? b.brands.slice(0, 1) : b.brands;
    settings = s;
  } else {
    if (!token()) return note('Sign in first', `This is a preview of the next ${APP_NAME}. Sign in on the current app, then come back to this page.`, { href: '../', label: 'Sign in' });
    setUser(get(LS.email) || 't:' + token().slice(-16));
    /* a client is known before /api/me answers: say so at once */
    if (get(LS.role) === 'client') return gate();
    try {
      me = await read('/api/me', { worker: 'ah' });
    } catch (e) {
      if (e && e.status === 401) return note('Your sign in ran out', 'Sign in again on the current app, then come back.', { href: '../', label: 'Sign in' });
      return note(`Could not reach ${APP_NAME}`, (e && e.message) || 'Check the connection and try again.', { href: location.href, label: 'Try again' });
    }
    if (me.role === 'client' || (me.role !== 'owner' && me.role !== 'team')) return gate();
    const [b, s] = await Promise.all([read('/api/brands', { worker: 'ah' }).catch(() => ({ brands: [] })), read('/api/settings', { worker: 'ah' }).catch(() => ({}))]);
    brands = (b.brands || []).filter(x => !x.status || x.status === 'active');
    settings = s || {};
  }
  let asClient = false;
  try { asClient = sessionStorage.getItem(LS6.asClient) === '1'; } catch {}
  setSession({ me, brands, asClient, counts: (me && me.counts) || {}, features: settings.features || {} });

  let shell = null;
  try { shell = await import('./shell.js'); } catch (e) { console.warn('The shell did not load; the plain frame draws instead.', e && e.message); }
  hideLoader();
  if (shell) {
    shell.mount(app, { session: session(), menuFor, onNavigate: () => {}, onSignOut: signOut });
    onSession(s => shell.update(s));
  }
  /* Sale day pins on top only on the brand's peak days: read the sale when the brand on screen changes */
  let peakFor = null;
  const peak = s => {
    const b = s.brand;
    if (!b || b.id === peakFor) return;
    peakFor = b.id;
    checkPeak(b).then(changed => { if (changed) { if (shell) shell.update(session()); router.refreshMenu(); } }).catch(() => {});
  };
  onSession(peak);
  router.start(shell);
  /* Send a note, on every page for every login (pages/notes/sheet.js) */
  import('./pages/notes/sheet.js').then(m => m.mountNoteButton()).catch(e => console.warn('The note button did not load.', e && e.message));
  /* the shared metric panel: click any number on any page, or open ?panel=<key> from a link */
  import('./pages/metric/index.js').catch(e => console.warn('The metric panel did not load.', e && e.message));
}

/** Anyone but the owner, in real mode. */
function gate() {
  note(`${APP_NAME} preview`, `This is an early preview of the next ${APP_NAME}, open to the team while it is built. Everything you use today is on the current app.`,
    { href: '../', label: `Open ${APP_NAME}` });
}

async function signOut() {
  await wipeSaved();
  try { [LS.tok, LS.shared, LS.sharedExp, LS.email, LS.role].forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem(LS6.asClient); } catch {}
  location.href = '../';
}

window.addEventListener('lx:unauthorized', () => note('Your sign in ran out', 'Sign in again on the current app, then come back.', { href: '../', label: 'Sign in' }));
window.addEventListener('storage', e => { if ((e.key === LS.tok || e.key === LS.shared) && !SAMPLE) location.reload(); });

boot().catch(e => note(`Could not open ${APP_NAME}`, (e && e.message) || 'Something went wrong while starting.', { href: location.href, label: 'Try again' }));
