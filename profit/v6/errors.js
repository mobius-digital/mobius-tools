/* Back office errors, the page side (2026-12-10). A script error or an unhandled promise anywhere in the app is posted
   to the account-health worker (write.js reportError, POST /api/backoffice/error, backoffice.js), so the owner's Back office page shows what
   broke, on which page, for whom. No sign-in header (a client's login is not allowed that route, and the report must
   work on the sign in page too); the email it names is the one this browser is signed in as.
   Limits: the same message is sent once per page load, at most MAX per page load, never in sample mode or on localhost.
   Errors from other sites' scripts (a browser extension, "Script error.") are skipped: they carry nothing to fix. */

import { SAMPLE, LS } from './config.js';
import { reportError } from './write.js';

const MAX = 8;
let sent = 0, on = false;
const seen = new Set();
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };

/** The build this page loaded from (/_v/<build>/... on mobiuslocus.com), or null. */
export const buildOf = (u = import.meta.url) => { const m = String(u).match(/\/_v\/([A-Za-z0-9]{3,40})\//); return m ? m[1] : null; };

/** Whether an error event is worth sending. Pure, for tests. */
export function worthSending(message, file, origin) {
  const msg = String(message || '');
  if (!msg || msg === 'Script error.' || msg === 'Script error') return false;
  if (/ResizeObserver loop/i.test(msg)) return false;           // a browser notice, harmless
  if (file && /^(chrome|moz|safari)-extension:/i.test(file)) return false;
  if (file && origin && /^https?:/i.test(file) && !String(file).startsWith(origin)) return false;
  return true;
}

export function report(message, stack) {
  if (SAMPLE || sent >= MAX) return;
  const key = String(message).slice(0, 200);
  if (seen.has(key)) return;
  seen.add(key);
  sent++;
  reportError({
    source: 'page',
    place: (location.hash.split('?')[0] || '#/') + (location.pathname.includes('/v6/') ? '' : ' ' + location.pathname),
    message: key, stack: stack ? String(stack).slice(0, 2000) : null, build: buildOf(), who: get(LS.email),
  });
}

export function installErrorReporting() {
  if (on || typeof window === 'undefined' || SAMPLE) return;
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) return;
  on = true;
  window.addEventListener('error', e => {
    if (!worthSending(e.message, e.filename, location.origin)) return;
    report(e.message, e.error && e.error.stack ? e.error.stack : `${e.filename || ''}:${e.lineno || 0}:${e.colno || 0}`);
  });
  window.addEventListener('unhandledrejection', e => {
    const r = e.reason;
    const msg = r && r.message ? r.message : String(r);
    /* a refused API call is already on the server's own log, or is an expected "no access" */
    if (r && typeof r.status === 'number' && 'body' in r) return;   // data.js ApiError
    if (r && r.name === 'AbortError') return;
    if (!worthSending(msg, null, location.origin)) return;
    report('Unhandled: ' + msg, r && r.stack);
  });
}
