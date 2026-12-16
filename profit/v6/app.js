/* Boot: read the session, fill session.js, mount the shell, start the router.
   No token and not sample mode: v6's own sign in page (pages/signin). ?signin=<token> (an emailed link) signs
   straight in; ?invite=<token> opens the sign in page with whose invite it is.
   Who opens it (Cole, Dec 7 2026: every client login moves onto the new app): the team, the owner and every client
   login, a client always in the new look with its own brands only (menu.js CLIENT_LINES decides its pages). A client
   still on setup goes to v5's Get started (signin/model.js onboardForward); a role v6 does not know goes on to v5 with
   the same params and hash before the session is set; the keys are shared, so v5 opens signed in.
   Sample mode (?sample=1, &as=team, &as=client): fixtures only, no network call at all. ?sample=1&invite=1 draws the
   invite page and ?sample=1&signin=demo the plain sign in page; nothing is sent from either. */

import { APP_NAME, SAMPLE, SAMPLE_ROLE, QS, LS, LS6, token, preview, previewEnded, latchPreviewEnded, isTestCopy } from './config.js';
import { read, fixture, setUser, wipeSaved, resetCache, purgeSaved } from './data.js';
import { setSession, session, onSession } from './session.js';
import { menuFor, checkPeak, checkPlatforms, setFeatures } from './menu.js';
import * as router from './router.js';
import { installErrorReporting } from './errors.js';
import { docOfHash, syncDoc, closeDoc, placeDoc } from './kit/docview.js';
import { backAddress, clientForward, gateFor, onboardForward, openBrands, showsRanOut, redeemLink, readInvite, readMeOnce, authCheck, keysWatcher, SAMPLE_INVITE } from './pages/signin/model.js';

const app = document.getElementById('app');
const hideLoader = () => { const l = document.getElementById('lx-load'); if (l) l.remove(); };
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
/* who is signed in, read fresh (a kept copy must never stand in for a sign in that ran out) */
const readMe = () => read('/api/me', { worker: 'ah', fresh: true });
let started = false;   // the shell and router are up (the app has drawn)
let builtOn = null;    // the token the session on screen was built on
let keysDirty = false; // the keys changed while boot ran (before started)
document.title = APP_NAME;
/* Back office: script errors anywhere in the app go to the owner's error list (errors.js). First, so boot errors count. */
installErrorReporting();

/** A centered note with one link: a failed boot or an invite that could not be read. */
function note(title, text, link) {
  hideLoader(); closeDoc();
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

const RAN_OUT = 'Your sign in ran out. Sign in again to carry on.';
/* signinUp: the sign in page is up, or a sign in is under way; a 401 then does not open the "ran out" page. */
let signinUp = false, signinShown = false;
async function showSignin(message, more) {
  if (signinShown) return;
  signinShown = signinUp = true;
  try {
    const page = (await import('./pages/signin/index.js')).default;
    document.title = 'Sign in | ' + APP_NAME;
    hideLoader(); closeDoc();
    page.render(app, { message, sample: SAMPLE, ...(more || {}), onDone: () => { history.replaceState(null, '', backAddress()); location.reload(); } });
  } catch (e) {
    /* the page did not load or draw: let a later try show it, and say so now */
    signinShown = signinUp = false;
    note('Could not open the sign in page', (e && e.message) || 'Check the connection and try again.', { href: location.href, label: 'Try again' });
  }
}

/* A link in the address. True when it took over the screen. */
async function fromLink() {
  const once = QS.get('signin'), invite = QS.get('invite');
  if (SAMPLE && invite) { await showSignin('', { invite: SAMPLE_INVITE }); return true; }
  if (SAMPLE && once) { await showSignin(''); return true; }
  if (SAMPLE || (!once && !invite)) return false;
  if (once) {
    signinUp = true;
    history.replaceState(null, '', backAddress());     // the token leaves the address bar before anything else
    try { await redeemLink(once); } catch (e) { await showSignin(e.message); return true; }
    location.reload();
    return true;
  }
  const inv = await readInvite(invite);
  if (inv.ok) { await showSignin('', { invite: inv }); return true; }
  /* could not ask: the invite may be fine, keep it in the address and offer a retry */
  if (inv.retry) { note('Could not open your invite', inv.error + ' Your invite link still works.', { href: location.href, label: 'Try again' }); return true; }
  history.replaceState(null, '', backAddress());     // the worker said this invite is dead: drop it
  if (!token()) { await showSignin(inv.error); return true; }
  return false;
}

/* See as client ran out (config.js previewEnded): both keys go, the owner's view opens and says so once. At boot the
   keys are cleared in place; in an open tab (a request, or the timer at the preview's end) the tab reloads. */
/* -> the ended login's email; its saved copies are dropped here and again after the reload (the mark keeps the email) */
const clearSeeAs = () => {
  let was = '';
  try { was = String((JSON.parse(sessionStorage.getItem(LS6.preview) || 'null') || {}).email || ''); } catch {}
  try { sessionStorage.removeItem(LS6.preview); sessionStorage.removeItem(LS6.asClient); sessionStorage.setItem(LS6.previewEnded, was || '1'); } catch {}
  return was;
};
let seeAsEnding = false;
window.addEventListener('lx:preview-ended', () => {
  if (seeAsEnding || SAMPLE) return;
  seeAsEnding = true;
  latchPreviewEnded();   // first: this page sends and keeps nothing more under the client bar
  const was = clearSeeAs();
  const go = () => location.reload();
  setTimeout(go, 1500);
  purgeSaved(was).then(go, go);
});

/* The test copy (dev host or a PR preview) says so on every screen: test database, nothing leaves it. */
function testCopyBand() {
  if (!isTestCopy() || document.getElementById('testCopyBand')) return;
  const b = document.createElement('div');
  b.id = 'testCopyBand';
  b.textContent = 'Test copy: demo data only. Nothing here reaches Meta, Slack, email or a client.';
  b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;padding:4px 12px;font:600 12px/1.4 system-ui,sans-serif;text-align:center;background:#f5c542;color:#1a1a1a;pointer-events:none';
  document.body.appendChild(b);
}

async function boot() {
  if (!SAMPLE && previewEnded()) await purgeSaved(clearSeeAs()).catch(() => {});
  if (await fromLink()) return;
  let me, brands, settings = {}, lateSettings = null;
  if (SAMPLE) {
    const [m, b, s] = await Promise.all([fixture('me'), fixture('brands'), fixture('settings')]);
    me = { ...m, role: SAMPLE_ROLE };
    if (SAMPLE_ROLE === 'client') me.client = { name: me.name, brands: [{ id: b.brands[0].id, name: b.brands[0].name }] };
    brands = SAMPLE_ROLE === 'client' ? b.brands.slice(0, 1) : b.brands;
    settings = s;
  } else {
    if (!token()) return showSignin();
    /* See as client (seeas.js): this tab reads as the chosen client login, so its saved copies are that login's */
    setUser((preview() || {}).email || get(LS.email) || 't:' + token().slice(-16));
    /* read fresh: a kept copy of /api/me must never let the shell draw over a sign in that ran out. While it is
       read, a 401 is this code's to answer (signinUp), not the listener's. */
    signinUp = true;
    try {
      /* an older own key next to a good shared session: readMeOnce drops the own key and asks once more on the
         shared one, in place (no reload, no blank) */
      me = await readMeOnce(readMe);
    } catch (e) {
      signinUp = false;
      /* a client preview the server no longer takes: drop it and boot again on the owner's own session, in place */
      if (e && e.status === 401 && preview()) { await purgeSaved(clearSeeAs()).catch(() => {}); if (!preview()) return boot(); }
      if (e && e.status === 401) return showSignin(RAN_OUT);
      return note(`Could not reach ${APP_NAME}`, (e && e.message) || 'Check the connection and try again.', { href: location.href, label: 'Try again' });
    }
    signinUp = false;
    builtOn = token();
    if (signinShown) return;
    /* the owner's See as client is a client login on purpose (seeas.js); a client login opens here too (Dec 7 2026).
       A client still on setup goes to Get started, a role v6 does not know goes on to v5 */
    if (preview() && me && me.role === 'client') { /* seen as a client by the owner, in this tab */ } else if (gateFor(me) !== 'in') return gate(me);
    const client = me && me.role === 'client';
    /* a client never reads the agency's settings (the guard refuses it): the features it needs are none */
    const readSettings = client ? {} : read('/api/settings', { worker: 'ah' }).catch(() => ({}));
    /* a link to a document (docfirst.js already has it on screen): the menu does not wait for the settings, the
       slowest read of the boot (about 4 seconds with nothing kept). Their features go in when they land. */
    if (docOfHash(location.hash) && !client) lateSettings = readSettings;
    const [b, s] = await Promise.all([read('/api/brands', { worker: 'ah' }).catch(() => ({ brands: [] })), lateSettings ? {} : readSettings]);
    brands = openBrands(me, (b.brands || []).filter(x => !x.status || x.status === 'active'));
    /* the server answers a client's own brands only; when that read failed, the brands /api/me named are the list */
    if (client && !brands.length) brands = openBrands(me, ((me.client || {}).brands || []).map(x => ({ id: x.id, name: x.name })));
    settings = s || {};
  }
  let asClient = false;
  const pv = SAMPLE ? null : preview();
  /* real mode: the client view is a live preview and nothing else (a flag left alone is cleared at boot above) */
  if (SAMPLE) { try { asClient = sessionStorage.getItem(LS6.asClient) === '1'; } catch {} } else asClient = !!pv;
  setSession({ me, brands, asClient, preview: pv ? { email: pv.email, name: pv.name || ((me && me.client) || {}).name || '' } : null, counts: (me && me.counts) || {}, features: settings.features || {} });
  setFeatures(settings.features || {});

  /* the look (v6 or v7) for this person, before the shell draws (look.js) */
  try { const L = await import('./look.js'); const ss = session(); L.setClientLook(ss.role === 'client' || !!ss.asClient); L.applyLook(); } catch {}
  let shell = null;
  try { shell = await import('./shell.js'); } catch (e) { console.warn('The shell did not load; the plain frame draws instead.', e && e.message); }
  /* a 401 on any read since /api/me put the sign in page up: never draw the app over it */
  if (signinShown) return;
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
    /* which ad platforms it runs: Ads opens on the main one, Amazon and TikTok show when they spent or sold (audit 2026-12-06) */
    checkPlatforms(b).then(changed => { if (changed) { if (shell) shell.update(session()); router.refreshMenu(); } }).catch(() => {});
  };
  onSession(peak);
  router.start(shell);
  started = true;
  /* the keys changed in another tab while boot ran: act on it now */
  if (!SAMPLE && (keysDirty || token() !== builtOn)) { keysDirty = false; keysChanged().catch(() => {}); }
  /* the address is right for this login now: an open document stays, or goes if its page was refused */
  syncDoc(); placeDoc();
  if (lateSettings) lateSettings.then(s => {
    const features = (s && s.features) || {};
    if (token() !== builtOn || !Object.keys(features).length) return;
    setSession({ features }); setFeatures(features);
    if (shell) shell.update(session());
    router.refreshMenu();
  });
  /* the preview's own end: open the owner's view then, even when nobody presses anything */
  if (pv && pv.exp) setTimeout(() => { if (previewEnded()) window.dispatchEvent(new CustomEvent('lx:preview-ended')); }, Math.min(2147483000, Math.max(0, pv.exp - 60e3 - Date.now()) + 1000));
  let endedSay = false;
  let endedWho = '';
  try { endedWho = sessionStorage.getItem(LS6.previewEnded) || ''; endedSay = !!endedWho; sessionStorage.removeItem(LS6.previewEnded); } catch {}
  /* anything the ended page kept under the client login before its reload landed goes too */
  if (endedWho && endedWho !== '1') purgeSaved(endedWho).catch(() => {});
  if (endedSay) import('./kit/overlay.js').then(O => O.toast('See as client ended. This is your own view again.')).catch(() => {});
  /* Send a note, on every page for every login (pages/notes/sheet.js) */
  import('./pages/notes/sheet.js').then(m => m.mountNoteButton()).catch(e => console.warn('The note button did not load.', e && e.message));
  /* the shared metric panel: click any number on any page, or open ?panel=<key> from a link */
  import('./pages/metric/index.js').catch(e => console.warn('The metric panel did not load.', e && e.message));
  import('./pages/ask/panel.js').then(m => m.mountAsk()).catch(e => console.warn('The Ask panel did not load.', e && e.message));
  /* the welcome tour: once per person, the new look only (tour.js decides; seen is kept per login) */
  import('./tour.js').then(m => m.maybeStartTour()).catch(e => console.warn('The tour did not load.', e && e.message));
}

/** A client still on setup: v5's Get started. A role v6 does not know: on to v5, same params and hash, no token. */
function gate(me) {
  hideLoader();
  location.replace(onboardForward(me) || clientForward());
}

async function signOut() {
  try { (await import('./pages/ask/panel.js')).dropThreads(); } catch {}
  await wipeSaved();
  try { [LS.tok, LS.shared, LS.sharedExp, LS.email, LS.role].forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem(LS6.asClient); sessionStorage.removeItem(LS6.preview); } catch {}
  location.href = './';                                // v6's own sign in page
}

/* A 401 on one data read is not "signed out": that read shows its own inline error, and the session itself is asked.
   Only a 401 on /api/me puts the sign in page up (every 401 that lands meanwhile shares the one check). */
const checkAuth = authCheck({ readMe, onSignedOut: () => { if (!signinShown) { app.replaceChildren(); showSignin(RAN_OUT); } } });
window.addEventListener('lx:unauthorized', () => { if (!SAMPLE && showsRanOut({ signinUp })) checkAuth(); });
/* a 401 while the owner sees as a client (live by this device's clock: skew, a rotated key, the login removed): the
   client session ended, so it ends the same way as a run out one, latch first, then clear, purge, reload
   (showsRanOut is false during a preview, so the check above leaves it to this) */
window.addEventListener('lx:unauthorized', () => { if (!SAMPLE && preview()) window.dispatchEvent(new CustomEvent('lx:preview-ended')); });

/* The session keys changed in another tab (a refreshed key, a sign out, another person): swap in place, no reload. */
let keysTimer = null;
window.addEventListener('storage', e => {
  /* a client preview tab keeps its own session (sessionStorage): the owner's keys moving elsewhere do not touch it */
  if (SAMPLE || preview() || !(e.key === LS.tok || e.key === LS.shared || e.key === null)) return;
  clearTimeout(keysTimer);
  keysTimer = setTimeout(() => keysChanged().catch(() => {}), 300);   // a sign in writes several keys at once
});
const watchKeys = keysWatcher({
  token, readMe, hadEmail: () => (session().me || {}).email, builtOn: () => builtOn, setBuiltOn: t => { builtOn = t; },
  readBrands: async () => { const b = await read('/api/brands', { worker: 'ah', fresh: true }); return (b.brands || []).filter(x => !x.status || x.status === 'active'); },
  readSettings: () => read('/api/settings', { worker: 'ah', fresh: true }),
  /* nothing of the person before may stay: the read cache, the Ask threads in memory, any open sheet or panel */
  forget: me => {
    resetCache();
    setUser(me.email || get(LS.email) || 't:' + token().slice(-16));   // the reads after this are the new person's
    import('./kit.js').then(K => { try { K.closeSheet(); } catch {} try { K.closePanel(); } catch {} }).catch(() => {});
    import('./pages/ask/panel.js').then(m => m.forgetThreads()).catch(() => {});
  },
  onSignin: () => { if (!signinShown) { app.replaceChildren(); showSignin(RAN_OUT); } },
  onGate: me => gate(me),
  onReload: () => location.reload(),
  onSame: me => setUser(me.email || get(LS.email) || 't:' + token().slice(-16)),
  onSwap: ({ me, brands, settings }) => {
    /* a client in, or out: the look and the menu are set at boot for a client (look.js), so the page boots again */
    if ((session().realRole === 'client') !== ((me && me.role) === 'client')) { location.reload(); return; }
    setSession({ me, brands: openBrands(me, brands), brand: null, counts: me.counts || {}, features: settings.features || {} });
    setFeatures(settings.features || {});
    /* the address made valid for the new person, the page drawn again for them */
    router.go(router.currentRoute() || {}, { replace: true });
  },
});
async function keysChanged() {
  /* the sign in page from boot (nothing drawn yet): a sign in made in the other tab opens the app here */
  if (!started) { if (signinShown && token()) location.reload(); else keysDirty = true; return; }
  return watchKeys();
}

testCopyBand();
boot().catch(e => note(`Could not open ${APP_NAME}`, (e && e.message) || 'Something went wrong while starting.', { href: location.href, label: 'Try again' }));
