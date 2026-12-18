/* The one place for names, storage keys and where the workers live.
   THE PRODUCT NAME IS TYPED ON THE NEXT LINE AND NOWHERE ELSE IN v6. Every screen, tab title and message
   imports APP_NAME, APP_WORD or AI_NAME from here. tests/public.mjs fails when the word shows up in any other file. */

export const APP_NAME = 'Locus';
export const APP_WORD = APP_NAME.toLowerCase();       // the wordmark beside the mark
export const AI_NAME = APP_NAME + ' AI';
/* The worker's id for "sent by the app" in the senders setting (account-health sender.js). An id, not a name: it
   stays the same if the product is renamed. */
export const APP_SENDER_ID = 'locus';
/* The server's name for our own attribution source (GET and PUT /api/attr-source, own tracking PR 4). */
export const OWN_ATTR_MODE = 'locus';
/* A stored data word, not the product name: the source the account-health worker writes on a look made in Studio
   (p_asset.source, and /api/assets?source=). It stays this word after any rename of the product. */
export const STUDIO_SOURCE = 'locus';
/* The agency. Typed here only. */
export const ORG_NAME = 'Mobius Digital';
export const ORG_SHORT = ORG_NAME.split(' ')[0];
/* MOBIUS ONLY (Cole 2026-12-14): some lines are built for how Mobius Digital runs its own clients (the Trybe creator
   desk first) and are never part of Locus sold to another agency or a brand. A line, route or page that is Mobius only
   carries `mobius: true` in menu.js and checks isMobius(); the worker routes behind it are team only and are never on
   brandguard CLIENT_RULES. Another org's Locus sets ORG_KEY_SELF to its own key and the lines drop out. */
export const MOBIUS_KEY = 'mobius';
export const ORG_KEY_SELF = 'mobius';
export const isMobius = () => ORG_KEY_SELF === MOBIUS_KEY;
/* The agency owner's first name, for the few client lines that name the person they talk to. */
export const OWNER_FIRST = 'Cole';
/* The build a note says it was sent from (Send a note, pages/notes/). Bump it with a release worth telling apart. */
export const APP_VERSION = 'v6 preview 2026-12-01';
const ORG_KEY = ORG_SHORT.toLowerCase();
const ORG_HOST = ORG_NAME.toLowerCase().replace(/\s+/g, '-');

/* The live app's session keys. SHARED with v5 and the live app on purpose: a person signed in there is signed in
   here. v6 only reads them (and clears them on sign out, as v5 does). Do not rename. */
export const LS = {
  tok: 'pf_token',
  shared: ORG_KEY + '_session',
  sharedExp: ORG_KEY + '_session_exp',
  email: ORG_KEY + '_session_email',
  role: ORG_KEY + '_session_role',
  url: 'pf_worker',
  ah: 'pf_ah',
};

/* v6's own keys. Every one starts with lx6_ so v5 (lx5_) and v6 never read each other's saved copies. */
export const LS6 = {
  set: 'lx6_set',              // the per person settings store, one JSON object per person (data.js settingNow / saveSetting)
  last: 'lx6_last',            // the last route
  brand: 'lx6_brand',          // the slug of the last brand page opened (the agency view's way back to it)
  agency: 'lx6_agency',        // the last agency page with its address (?act=, ?half=...): the brand view's way back to it
  engine: 'lx6_engine',        // 'new' (default) or 'old' for this browser
  asClient: 'lx6_as_client',   // "See as client" (sessionStorage)
  preview: 'lx6_preview',      // "See as client" in real mode: a chosen client login's session (sessionStorage, this tab)
  previewEnded: 'lx6_preview_ended',   // set for one boot after a preview ran out: the owner's view says so
  db: 'lx6',                   // IndexedDB name
  channel: 'lx6',              // BroadcastChannel name
};

/* Who writes changes for the app (the Change Log actor). The echo fold in metrics.changes() uses it. */
export const APP_WRITERS = [ORG_SHORT + ' Tools', APP_NAME + ' engine', 'App writer'];

export const DEFAULT_PROFIT_URL = `https://${ORG_KEY}-profit.${ORG_HOST}.workers.dev`;
export const DEFAULT_AH_URL = `https://${ORG_KEY}-account-health.${ORG_HOST}.workers.dev`;
export const ENGINE_URL = `https://${APP_WORD}-engine.${ORG_HOST}.workers.dev`;
/* 'new': ported reads go to the new engine and fall back to the old worker when it fails. 'old': old workers only. */
export const ENGINE_DEFAULT = 'new';

const hasWin = typeof window !== 'undefined' && typeof location !== 'undefined';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const isLocal = () => hasWin && /^(localhost|127\.0\.0\.1|\[::1\]|::1|[a-z0-9.-]+\.localhost)$/i.test(location.hostname);
/* A worker override (?worker=, ?ah=, ?engine= or the pf_ keys) is read ONLY on localhost, as in v5. */
function override(param, key) {
  if (!isLocal()) return '';
  let v = ''; try { v = new URLSearchParams(location.search).get(param) || ''; } catch {}
  v = v || get(key) || '';
  return /^https?:\/\/\S+$/i.test(v) ? v : '';
}

/* THE TEST COPY (Back office step 3): dev.<site> and every PR preview of the staging site worker
   (pr-<n>-<site worker>-staging.<org>.workers.dev) call the -staging workers, which read the test database and hold
   every outbound send. A preview calls the same PR's worker previews (pr-<n>-<worker>-staging...), uploaded by
   staging.yml on every PR push. */
const testHost = h => {
  h = String(h || '').toLowerCase();
  if (h === 'dev.' + APP_WORD + '.com' || h === 'dev.mobius' + APP_WORD + '.com') return { on: true, pr: '' };
  const m = h.match(/^(?:(pr-\d+)-)?[a-z0-9-]+-staging\.[a-z0-9-]+\.workers\.dev$/);
  return m ? { on: true, pr: m[1] || '' } : { on: false, pr: '' };
};
/** True on the test copy (dev host or a preview). The app shows a band saying so. */
export const isTestCopy = (host = hasWin ? location.hostname : '') => testHost(host).on;
/** The worker addresses for a test copy host, or null. Exported for tests. */
export function testWorkers(host) {
  const t = testHost(host);
  if (!t.on) return null;
  const at = (name) => `https://${t.pr ? t.pr + '-' : ''}${name}-staging.${ORG_HOST}.workers.dev`;
  return { profit: at(ORG_KEY + '-profit'), ah: at(ORG_KEY + '-account-health'), engine: at(APP_WORD + '-engine') };
}

/** Where the workers live. */
export function workers() {
  const test = hasWin ? testWorkers(location.hostname) : null;
  return {
    profit: (override('worker', LS.url) || (test && test.profit) || DEFAULT_PROFIT_URL).replace(/\/+$/, ''),
    ah: (override('ah', LS.ah) || (test && test.ah) || DEFAULT_AH_URL).replace(/\/+$/, ''),
    engine: (override('engine', 'pf_engine') || (test && test.engine) || ENGINE_URL).replace(/\/+$/, ''),
  };
}

/** "See as client" in real mode (2026-12-01 audit, ISO-6): the owner asked POST /api/clients/preview for one client
    login and this tab reads and writes as that client, so the server's client rules apply exactly. Kept in
    sessionStorage (this tab only, gone when it closes), never in the shared keys. -> { token, email, name, exp } or
    null. Never in sample mode. */
export function preview() {
  if (QS_SAMPLE()) return null;
  /* reading sessionStorage at all throws where the browser blocks site data: that is no preview, never a failed boot */
  let p = null;
  try { if (typeof sessionStorage === 'undefined') return null; p = JSON.parse(sessionStorage.getItem(LS6.preview) || 'null'); } catch { return null; }
  if (!p || typeof p.token !== 'string' || !p.token || (p.exp && +p.exp < Date.now() + 60e3)) return null;
  return { token: p.token, email: String(p.email || ''), name: p.name ? String(p.name) : '', exp: +p.exp || 0 };
}
const QS_SAMPLE = () => { try { return typeof location !== 'undefined' && new URLSearchParams(location.search).get('sample') === '1'; } catch { return false; } };

const ssGet = k => { try { return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(k); } catch { return null; } };
/** See as client is marked in this tab: a kept preview (live or not) or the flag. write.js holds every write while
    this is true, whatever the token. */
export function seeAsMarked() { return ENDED || ssGet(LS6.preview) != null || ssGet(LS6.asClient) === '1'; }
/* The page lifetime latch (2026-12-01 recheck round 3): once this page found its preview ended (or app.js began to
   end it), it stays ended until the reload lands, even after app.js cleared the keys. While set: token() is '',
   seeAsMarked() is true (write.js holds), data.js keeps no answer on the device, no "ran out" page. */
let ENDED = false;
/** Set the latch (token() does it on finding an ended preview; app.js before it clears the keys). */
export function latchPreviewEnded() { ENDED = true; }
/** True once this page found its preview ended. */
export const previewLatched = () => ENDED;
/** Real mode, See as client marked, and no live preview: the preview ran out (or only the flag is left). Nothing may
    then fall back to the owner's token under the client bar: token() answers '' and fires lx:preview-ended, and
    app.js clears both keys and opens the owner's view with a toast. */
export function previewEnded() { return !QS_SAMPLE() && (ENDED || (seeAsMarked() && !preview())); }

/** The stored session token, or '' when nobody is signed in. A client preview (above) wins in its own tab; an ended
    one gives '' (never the owner's token while the tab still says it is a client's). */
export function token() {
  if (ENDED) return '';
  const pv = preview();
  if (pv) return pv.token;
  if (previewEnded()) {
    ENDED = true;
    try { if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new CustomEvent('lx:preview-ended')); } catch {}
    return '';
  }
  const own = get(LS.tok);
  if (own) return own;
  const t = get(LS.shared);
  const exp = +get(LS.sharedExp) || 0;
  return t && (exp === 0 || exp > Date.now() + 60e3) ? t : '';
}

export const QS = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
/** Sample mode (?sample=1): every read is a fixture file and no API is called. */
export const SAMPLE = QS.get('sample') === '1';
/** The sample role: ?sample=1&as=team or &as=client. The owner otherwise. */
export const SAMPLE_ROLE = ['team', 'client'].includes(QS.get('as')) ? QS.get('as') : 'owner';

/* v5, one folder over: the live app this weekend. v6 links to it for sign in and for anyone but the owner. */
export const V5 = '../v5/';

/* ---- Sign in (pages/signin). Copied from v5 config.js. ---- */
/* Google's sign in client for this site. Public by design: the same id the live pages use. */
export const GOOGLE_CLIENT_ID = '1095210859237-eqn8nsr9p3mcui7cuq17l3jas4dgpl8a.apps.googleusercontent.com';
export const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
/* An emailed sign in link works once, for this many minutes (the worker's own rule). */
export const SIGNIN_LINK_MIN = 20;
