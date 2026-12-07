/* Sign in, the parts with no DOM (pages/signin/index.js draws them; app.js uses them for a link in the address).
   The ways in are the ones the ah worker offers. There is no password route: a person signs in as themselves.
     auth.google   Google's own button answers a credential; { credential, invite? } -> a session
     auth.link     an emailed one time link, for invited clients only; { email } or { invite }
     auth.redeem   ?signin=<token> from that email; { t } -> a session
     auth.code     an invite's 6 digit code by email; { invite }
     auth.verify   { invite, code } -> a session
   Every one is a named write in write.js. Sample mode sends nothing.
   The session is stored exactly as v5 and the live app store it (keepSession), so every tool on this address sees
   the same sign in. A client signs in here and stays (Cole, Dec 7 2026: every client login is on the new app); a
   client still on setup is sent to v5's Get started (onboardForward), and a role v6 does not know goes on to v5.
   Nothing typed here is logged or kept: an email goes into the one request and nowhere else. */

import { LS, V5, preview, previewLatched } from '../../config.js';
import { write } from '../../write.js';
import { readNoStore, isSample, ApiError } from '../../data.js';

const OFFLINE = 'Could not reach the sign in service. Check the connection and try again.';
const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);
const here = () => (typeof location !== 'undefined' ? location : { pathname: '/', search: '', hash: '' });

/** Store a session the way v5 does: the app's key, the shared keys, and the client mark only for a client. */
export function keepSession(j, ls = store()) {
  if (!j || !j.token) throw new Error('The sign in did not finish. Try again.');
  try {
    ls.setItem(LS.tok, j.token);
    ls.setItem(LS.shared, j.token);
    ls.setItem(LS.email, j.email || '');
    ls.setItem(LS.sharedExp, String(j.exp || 0));
    if (j.role === 'client') ls.setItem(LS.role, 'client'); else ls.removeItem(LS.role);
  } catch { throw new Error('This browser would not save the sign in. Turn off private mode and try again.'); }
  return j;
}

/* the query without the one time tokens */
function cleanQuery(search) {
  const q = new URLSearchParams(search || '');
  q.delete('signin'); q.delete('invite');
  const qs = q.toString();
  return qs ? '?' + qs : '';
}

/** The address the person first asked for, without a one time token: path, other params and the hash kept. */
export function backAddress(loc = here()) {
  return loc.pathname + cleanQuery(loc.search) + (loc.hash || '');
}

/** Where a client goes: v5, one folder over, same params and hash, never a token. Keys are shared, so v5 opens
    signed in. */
export function clientForward(loc = here()) {
  return V5 + cleanQuery(loc.search) + (loc.hash || '');
}

/** v6 is open to the team, the owner and (Dec 7 2026) every client login. A role v6 does not know (a viewer role, an
    empty answer) is sent on to v5 before the session is set; a client still on setup goes to Get started
    (onboardForward). -> 'in' or 'forward' */
export function gateFor(me) {
  const role = me && me.role;
  if (role === 'client') return onboardForward(me) ? 'forward' : 'in';
  return role === 'owner' || role === 'team' ? 'in' : 'forward';
}

/** A client whose every brand is still on setup (or a colleague handed one setup step) has only Get started, which
    lives in v5 (profit/index.html sends them the same way). -> the v5 Get started address, or null.
    me.client.onboarding is /api/me's gate (account-health onboard.js onboardGate). */
export function onboardForward(me) {
  const o = me && me.role === 'client' && me.client && me.client.onboarding;
  if (!o || !o.gated || !o.slug) return null;
  if (!(o.all_gated || (Array.isArray(o.only) && o.only.length) || !Array.isArray(o.gated_slugs))) return null;
  return V5 + '#/brand/' + encodeURIComponent(o.slug) + '/get-started/index';
}

/** The brands a client may open here: a brand still on setup (some brands held, not all) stays in v5's Get started and
    is left out of the brand list. -> brands */
export function openBrands(me, brands) {
  const o = me && me.role === 'client' && me.client && me.client.onboarding;
  const held = o && o.gated && Array.isArray(o.gated_brands) ? new Set(o.gated_brands.map(String)) : null;
  return held && held.size ? (brands || []).filter(b => !held.has(String(b && (b.id || b.act_id)))) : brands || [];
}

/** v5's dropStale: the app's own key can hold an older session than the shared one (a sign in made on another
    tool). When the server refuses it, drop the own key once so the shared one is used. -> true when it dropped one. */
export function dropStale(ls = store()) {
  /* See as client (seeas.js): a 401 there is the client session's, never a reason to drop the owner's own key */
  if (preview()) return false;
  let own, shared;
  try { own = ls.getItem(LS.tok); shared = ls.getItem(LS.shared); } catch { return false; }
  if (!own || !shared || own === shared) return false;
  try { ls.removeItem(LS.tok); } catch { return false; }
  return true;
}

/** The "your sign in ran out" page shows only when the sign in page is not already up. */
export const showsRanOut = ({ signinUp }) => !signinUp && !preview() && !previewLatched();   // See as client ends on a 401 instead (app.js)

/** Read who is signed in, fresh. A 401 with an older own key next to a good shared session drops the own key and
    asks once more on the shared one, in place: no reload, nothing blanked. readMe() -> me; drop() -> true when a key
    was dropped. Any other failure, or a second 401, is thrown. */
export async function readMeOnce(readMe, drop = dropStale) {
  try { return await readMe(); }
  catch (e) {
    if (e && e.status === 401 && drop()) return readMe();
    throw e;
  }
}

/** One 401 on a data read is not a signed out person: ask the session itself (readMeOnce) and only a 401 there signs
    out. Every 401 that lands while a check runs shares that check (the check's own read fires lx:unauthorized too).
    -> check(): Promise<'in' | 'out' | 'unknown'> ('unknown': could not ask; the page keeps its own inline error). */
export function authCheck({ readMe, drop = dropStale, onSignedOut }) {
  let running = null;
  return () => {
    if (running) return running;
    running = (async () => {
      try { await readMeOnce(readMe, drop); return 'in'; }
      catch (e) {
        if (e && e.status === 401) { if (onSignedOut) onSignedOut(); return 'out'; }
        return 'unknown';
      }
    })().finally(() => { running = null; });
    return running;
  };
}

/** The session keys changed in another tab. What this tab does, in place (never a reload):
      'signin'  no key left, or the new key is refused: the sign in page
      'same'    the same person (a refreshed key): nothing to draw
      'swap'    another person signed in there: swap the session, the brands and the page here
      'gate'    another person who may not open v6
      'keep'    could not ask: keep what is on screen
    { hadEmail, hasToken, me, error } (me: the new /api/me answer, error: why it could not be read) */
export function sessionChange({ hadEmail, hasToken, me, error, gate = gateFor }) {
  if (!hasToken) return 'signin';
  if (error) return error.status === 401 ? 'signin' : 'keep';
  if (!me) return 'keep';
  if (gate(me) !== 'in') return 'gate';
  const was = String(hadEmail || '').toLowerCase(), now = String(me.email || '').toLowerCase();
  return was && now && was === now ? 'same' : 'swap';
}

/* One named write. A 200 answer that says { ok: false } or { error } throws with the server's words.
   A network failure says so plainly. */
async function send(name, body) {
  let j;
  try { j = await write(name, body); }
  catch (e) { throw e instanceof ApiError ? e : new ApiError(OFFLINE, 0); }
  if (j && (j.error || j.ok === false)) throw new ApiError(j.error || 'Something went wrong. Try again.', 0, j);
  return j || {};
}
const SAMPLE_ANSWER = Object.freeze({ ok: true, sample: true });

/** Google answered: sign in with its credential (and the invite when there is one). */
export async function googleSignIn(credential, invite) {
  if (!credential) throw new ApiError('Google did not finish. Try again.', 0);
  if (isSample()) return SAMPLE_ANSWER;
  return keepSession(await send('auth.google', invite ? { credential, invite } : { credential }));
}

/** Email a one time sign in link: to a typed email, or to the invite's own email. -> { ok, to } */
export async function emailLink({ email, invite } = {}) {
  if (!invite && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || '').trim())) throw new ApiError('Type your email, like you@example.com.', 0);
  if (isSample()) return SAMPLE_ANSWER;
  return send('auth.link', invite ? { invite } : { email: String(email).trim() });
}

/** Redeem ?signin=<token> from the email and store the session. */
export async function redeemLink(t) {
  if (isSample()) return SAMPLE_ANSWER;
  return keepSession(await send('auth.redeem', { t }));
}

/** An invite's 6 digit code, emailed. -> { ok, to } */
export async function sendCode(invite) {
  if (isSample()) return SAMPLE_ANSWER;
  return send('auth.code', { invite });
}

/** Check the 6 digit code and store the session. */
export async function verifyCode(invite, code) {
  const c = String(code || '').replace(/\D/g, '');
  if (c.length !== 6) throw new ApiError('Type the 6 digit code from the email.', 0);
  if (isSample()) return SAMPLE_ANSWER;
  return keepSession(await send('auth.verify', { invite, code: c }));
}

/** Whose invite is this? Always answers: { ok, name, email (masked), brands, token } or { ok: false, error }.
    When the worker could not be asked at all the answer carries retry: true: the invite may be fine, keep it. */
export async function readInvite(t) {
  if (isSample()) return SAMPLE_INVITE;
  /* never kept: the path carries the invite's 30 day token */
  try { return { ...(await readNoStore('/api/clients/invite-info?t=' + encodeURIComponent(t), { worker: 'ah' })), token: t }; }
  catch { return { ok: false, retry: true, error: 'Could not read this invite. Check the connection and try again.' }; }
}

/** ?sample=1&invite=1: the invite page with a sample client. Nothing is sent. */
export const SAMPLE_INVITE = Object.freeze({ ok: true, name: 'Pat', email: 'pa***@example.com', brands: ['Northlake Golf'], token: 'sample' });

/** The keys watcher (app.js): what to do when the session keys changed in another tab, in place.
    d: { token(), readMe(), drop(), hadEmail(), builtOn(), setBuiltOn(t), readBrands(), readSettings(),
         forget(me)          clear the person before's in-memory state (cache, Ask threads, open panels) before a swap,
         onSignin(), onGate(), onReload(), onSwap({ me, brands, settings }), onSame(me) }
    Runs that overlap finish in order: a run that an older one outlived returns 'stale' after any await.
    'keep' (could not ask) on a key the session was not built on reloads: never keep one person's data under
    another person's key. A swap whose brands cannot be read (twice) reloads too.
    -> Promise<'signin' | 'gate' | 'same' | 'keep' | 'reload' | 'swap' | 'stale'> */
export function keysWatcher(d) {
  let run = 0;
  return async function keysChanged() {
    const my = ++run;
    const tok = d.token();
    let me = null, error = null;
    if (tok) { try { me = await readMeOnce(d.readMe, d.drop || dropStale); } catch (e) { error = e; } }
    if (my !== run) return 'stale';
    const kind = sessionChange({ hadEmail: d.hadEmail(), hasToken: !!d.token(), me, error });
    if (kind === 'signin') { d.onSignin(); return kind; }
    if (kind === 'gate') { d.onGate(me); return kind; }
    if (kind === 'keep') {
      if (d.token() !== d.builtOn()) { d.onReload(); return 'reload'; }
      return kind;
    }
    /* the same person as on screen: the cache owner back to them too (A -> B -> A: an overtaken swap to B already
       set the owner to B) */
    if (kind === 'same') { if (d.onSame) d.onSame(me); d.setBuiltOn(d.token()); return kind; }
    /* swap: another person */
    d.forget(me);
    let brands = null;
    for (let i = 0; i < 2 && brands === null; i++) {
      try { brands = await d.readBrands(); } catch { brands = null; }
      if (my !== run) return 'stale';
    }
    if (brands === null) { d.onReload(); return 'reload'; }
    let settings = {};
    try { settings = (await d.readSettings()) || {}; } catch {}
    if (my !== run) return 'stale';
    d.onSwap({ me, brands, settings });
    d.setBuiltOn(d.token());
    return kind;
  };
}

/** The sign in page's one line (the card; the new look's glow panel says it beside the card on a wide screen). */
export const LEDE = 'Your store, your ads and what to do next.';

/** What is inside, said under the line in the new look (the glow panel on a wide screen, under the card on a phone). */
export const SIDE_LINES = [
  { icon: 'chart', text: 'Sales, ad spend, ROAS and MER in one place' },
  { icon: 'bolt', text: 'What to raise, cut or refresh, every morning' },
  { icon: 'report', text: 'Reports your team and clients can read' },
];
